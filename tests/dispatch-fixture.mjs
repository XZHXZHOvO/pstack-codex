// 真实 CLI 负责加载角色、派发和记录。回环端点只编排工具调用和固定回复，不评估模型决策。
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

export const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const { commit } = JSON.parse(readFileSync(join(root, 'upstream.lock')))
const version = readFileSync(join(root, 'adapter/VERSION'), 'utf8').trim()
const market = JSON.parse(readFileSync(join(root, '.agents/plugins/marketplace.json'))).name
const exe = process.argv[2]?.includes('/') ? resolve(process.argv[2]) : process.argv[2] || 'codex'
export const call = (name, args, id = name) => ({
  type: 'function_call', namespace: 'collaboration', name, call_id: id, arguments: JSON.stringify(args)
})
export const reply = text => ({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] })

export const shell = (id, workdir, cmd) => ({
  type: 'function_call', name: 'exec_command', call_id: id,
  arguments: JSON.stringify({ workdir, cmd, login: false })
})
export const inbox = (input, from, to, type) => input.filter(m =>
  m.type === 'agent_message' && m.author === from && m.recipient === to &&
  m.content[0].text?.startsWith('Message Type: ' + type + '\n')
).map(m => m.content.map(c => c.encrypted_content ?? c.text).join('').split('Payload:\n').at(-1))

export async function startProbe() {
  const marker = 'XZH_PARENT_ONLY_' + randomUUID()
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'pstack-dispatch-')))
  const codexHome = join(home, '.codex')
  const pkg = join(codexHome, 'plugins/cache', market, 'pstack', version)
  const env = { HOME: home, CODEX_HOME: codexHome, TMPDIR: join(home, 'tmp'), PATH: process.env.PATH, LANG: 'en_US.UTF-8' }
  const options = { cwd: home, env, timeout: 30000, encoding: 'utf8' }
  const cli = (...args) => execFileSync(exe, args, options).trim()
  const server = createServer()

  async function run(cwd, respond, prompt = marker) {
    let failure
    let count = 0
    async function handle(req, res) {
      if (req.method !== 'POST' || req.url !== '/v1/responses') return res.writeHead(404).end()
      try {
        const chunks = []
        for await (const chunk of req) chunks.push(chunk)
        const id = 'resp_' + ++count
        const item = await respond(req.headers, JSON.parse(Buffer.concat(chunks)))
        res.writeHead(200, { 'Content-Type': 'text/event-stream' })
        for (const event of [
          { type: 'response.created', response: { id } },
          { type: 'response.output_item.done', item: { id: 'item_' + count, ...item } },
          { type: 'response.completed', response: { id, status: 'completed' } }
        ]) res.write('data: ' + JSON.stringify(event) + '\n\n')
        res.end()
      } catch (error) {
        failure ??= error
        res.writeHead(400).end()
      }
    }
    server.on('request', handle)
    try {
      const command = promisify(execFile)(exe, [
        'exec', '--json', '--enable', 'multi_agent_v2', '--sandbox', 'read-only', prompt
      ], { ...options, cwd })
      command.child.stdin.end()
      const { stdout } = await command
      const events = stdout.trim().split('\n').map(line => JSON.parse(line))
      assert.equal(events.at(-1).type, 'turn.completed')
      return events.find(event => event.type === 'thread.started').thread_id
    } finally {
      server.off('request', handle)
      if (failure) throw failure
    }
  }

  function rollout(id) {
    const sessions = join(codexHome, 'sessions')
    const path = readdirSync(sessions, { recursive: true }).find(file => file.endsWith(id + '.jsonl'))
    assert.ok(path, 'No session record for ' + id)
    const records = readFileSync(join(sessions, path), 'utf8').trim().split('\n').map(line => JSON.parse(line))
    assert.equal(records[0].type, 'session_meta')
    assert.equal(records[0].payload.id, id)
    assert.equal(records[0].payload.model_provider, 'local_probe')
    return records
  }

  function cleanup() {
    server.close()
    server.closeAllConnections()
    rmSync(home, { recursive: true, force: true })
  }

  try {
    mkdirSync(codexHome)
    mkdirSync(env.TMPDIR)
    const projects = [join(home, 'initialized'), join(home, 'control')]
    for (const cwd of projects) {
      mkdirSync(cwd)
      execFileSync('git', ['init', '-q'], { ...options, cwd })
    }
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    writeFileSync(join(codexHome, 'config.toml'), [
      'model = "gpt-5.5"', 'model_provider = "local_probe"', 'approval_policy = "never"',
      '[model_providers.local_probe]', 'name = "Local protocol probe"', 'wire_api = "responses"',
      'base_url = "http://127.0.0.1:' + server.address().port + '/v1"',
      ...projects.flatMap(cwd => ['[projects.' + JSON.stringify(cwd) + ']', 'trust_level = "trusted"']), ''
    ].join('\n'))
    console.log(cli('--version'), 'multi_agent_v2', 'upstream=' + commit)
    cli('plugin', 'marketplace', 'add', root)
    cli('plugin', 'add', 'pstack@' + market)
    return { run, rollout, projects, cleanup, pkg, cli, options, marker }
  } catch (error) {
    cleanup()
    throw error
  }
}
