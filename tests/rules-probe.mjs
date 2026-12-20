// 比较两个项目实际送到本机回环端点的指令。固定响应不评估模型如何处理冲突。
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

const exe = process.argv[2]?.includes('/') ? resolve(process.argv[2]) : process.argv[2] || 'codex'
const home = realpathSync(mkdtempSync(join(tmpdir(), 'pstack-rules-')))
const codexHome = join(home, '.codex')
const env = { HOME: home, CODEX_HOME: codexHome, TMPDIR: join(home, 'tmp'), PATH: process.env.PATH, LANG: 'en_US.UTF-8' }
const options = { cwd: home, env, timeout: 30000, encoding: 'utf8' }
const project = join(home, 'project')
const moduleDir = join(project, 'module')
const nested = join(moduleDir, 'nested')
const control = join(home, 'control')
const samples = []
const server = createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/v1/responses') return res.writeHead(404).end()
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  samples.push(JSON.parse(Buffer.concat(chunks)))
  const item = { type: 'message', id: 'item', role: 'assistant', content: [{ type: 'output_text', text: 'ok' }] }
  res.writeHead(200, { 'Content-Type': 'text/event-stream' })
  for (const event of [
    { type: 'response.created', response: { id: 'probe' } },
    { type: 'response.output_item.done', item },
    { type: 'response.completed', response: { id: 'probe', status: 'completed' } }
  ]) res.write('data: ' + JSON.stringify(event) + '\n\n')
  res.end()
})

const rules = new Map()
function rule(dir, label, file = 'AGENTS.md') {
  const value = 'Test preference = ' + label + '_' + randomUUID()
  writeFileSync(join(dir, file), value + '\n')
  rules.set(label, value)
}

async function check(cwd, expected) {
  samples.length = 0
  const prompt = 'Probe ' + randomUUID()
  const command = promisify(execFile)(exe, [
    'exec', '--json', '--sandbox', 'read-only', '-c', 'model_provider="local_probe"', prompt
  ], { ...options, cwd })
  command.child.stdin.end()
  const { stdout } = await command
  assert.equal(JSON.parse(stdout.trim().split('\n').at(-1)).type, 'turn.completed')
  assert.equal(samples.length, 1)
  const input = samples[0].input.filter(m => m.role === 'user').flatMap(m => m.content.map(c => c.text)).join('\n')
  const payload = JSON.stringify(samples[0])
  for (const [label, marker] of rules) {
    assert.equal(payload.split(marker).length - 1, expected.includes(label) ? 1 : 0, label)
  }
  const present = [...rules].filter(([, marker]) => input.includes(marker))
    .sort((a, b) => input.indexOf(a[1]) - input.indexOf(b[1]))
  assert.deepEqual(present.map(([key]) => key), expected)
  assert.ok(input.indexOf(prompt) > input.indexOf(rules.get(expected.at(-1))))
  console.log(cwd.slice(home.length + 1), expected.join(' -> '), '-> user')
}

try {
  mkdirSync(env.TMPDIR)
  mkdirSync(codexHome)
  mkdirSync(nested, { recursive: true })
  mkdirSync(control)
  for (const cwd of [project, control]) execFileSync('git', ['init', '-q'], { ...options, cwd })
  rule(home, 'outside')
  rule(codexHome, 'global')
  rule(project, 'project')
  rule(moduleDir, 'module')
  rule(nested, 'shadowed')
  rule(nested, 'nested-override', 'AGENTS.override.md')
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  writeFileSync(join(codexHome, 'config.toml'), [
    'model = "gpt-5.5"', 'model_provider = "local_probe"', 'approval_policy = "never"',
    '[model_providers.local_probe]', 'name = "Local protocol probe"', 'wire_api = "responses"',
    'base_url = "http://127.0.0.1:' + server.address().port + '/v1"',
    ...[project, control].flatMap(dir => ['[projects.' + JSON.stringify(dir) + ']', 'trust_level = "trusted"']), ''
  ].join('\n'))
  console.log(execFileSync(exe, ['--version'], options).trim())
  await check(project, ['global', 'project'])
  await check(nested, ['global', 'project', 'module', 'nested-override'])
  await check(control, ['global'])
  rule(codexHome, 'global-override', 'AGENTS.override.md')
  rule(control, 'control')
  await check(control, ['global-override', 'control'])
} finally {
  server.close()
  server.closeAllConnections()
  rmSync(home, { recursive: true, force: true })
}
