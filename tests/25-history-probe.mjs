// 仅验证原生 App Server 协议。回环端点写入合成对话，不加载插件，也不评估模型决策。
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'

const exe = process.argv[2]?.includes('/') ? resolve(process.argv[2]) : process.argv[2] || 'codex'
const home = realpathSync(mkdtempSync(join(tmpdir(), 'pstack-history-')))
const codexHome = join(home, '.codex')
const env = {
  HOME: home, CODEX_HOME: codexHome, TMPDIR: join(home, 'tmp'), PATH: process.env.PATH, LANG: 'en_US.UTF-8',
  HTTP_PROXY: 'http://127.0.0.1:1', HTTPS_PROXY: 'http://127.0.0.1:1', NO_PROXY: '127.0.0.1,localhost'
}
const project = join(home, 'project')
const other = join(home, 'project-other')
const options = { cwd: project, env }

let response, count = 0
const model = createServer((req, res) => {
  req.resume()
  if (req.method !== 'POST' || req.url !== '/v1/responses') return res.writeHead(404).end()
  const id = 'probe_' + ++count
  const item = { id, type: 'message', role: 'assistant', content: [{ type: 'output_text', text: response }] }
  res.writeHead(200, { 'Content-Type': 'text/event-stream' })
  for (const event of [
    { type: 'response.created', response: { id } },
    { type: 'response.output_item.done', item },
    { type: 'response.completed', response: { id, status: 'completed' } }
  ]) res.write('data: ' + JSON.stringify(event) + '\n\n')
  res.end()
})

async function appServer(check, selectedPath) {
  const args = [exe, 'app-server', '--stdio']
  if (process.platform === 'darwin') {
    // 建样本时仅放行回环模型。重启查询时断网，并禁止读取未选会话正文。
    const policy = selectedPath
      ? '(deny file-read-data (subpath ' + JSON.stringify(join(codexHome, 'sessions')) + '))' +
        '(allow file-read-data (literal ' + JSON.stringify(selectedPath) + '))'
      : '(allow network-outbound (remote ip "localhost:' + model.address().port + '"))'
    args.unshift('/usr/bin/sandbox-exec', '-p', '(version 1)(allow default)(deny network*)' + policy)
  }
  const server = spawn(args[0], args.slice(1), { ...options, stdio: ['pipe', 'pipe', 'ignore'] })
  const closed = once(server, 'close')
  const lines = createInterface({ input: server.stdout })[Symbol.asyncIterator]()
  const timer = setTimeout(() => server.kill('SIGKILL'), 30000)
  let serial = 0
  async function receive(matches) {
    for (;;) {
      const line = await lines.next()
      assert.ok(!line.done, 'App Server stopped unexpectedly')
      const msg = JSON.parse(line.value)
      if (msg.error || msg.method === 'error') throw Error(JSON.stringify(msg.error ?? msg.params.error))
      if (matches(msg)) return msg
    }
  }
  async function request(method, params) {
    const id = ++serial
    server.stdin.write(JSON.stringify({ id, method, params }) + '\n')
    return (await receive(msg => msg.id === id)).result
  }
  try {
    const init = await request('initialize', { clientInfo: { name: 'pstack_history', version: '1.0' } })
    assert.equal(realpathSync(init.codexHome), codexHome)
    server.stdin.write('{"method":"initialized","params":{}}\n')
    return await check(request, receive)
  } finally {
    server.stdin.end()
    server.kill()
    await closed
    clearTimeout(timer)
  }
}

const keyword = 'probe-retry'
const evidence = 'Reuse the original request ID.'
async function seed(request, receive) {
  async function create(cwd, replies) {
    const { thread } = await request('thread/start', {
      cwd, modelProvider: 'local_probe', model: 'gpt-5.5', ephemeral: false, sandbox: 'read-only', approvalPolicy: 'never'
    })
    assert.equal(thread.modelProvider, 'local_probe')
    assert.equal(thread.cwd, cwd)
    const threadId = thread.id
    for (const text of replies) {
      response = text
      const input = [{ type: 'text', text: keyword + ' private question' }]
      const { turn } = await request('turn/start', { threadId, input })
      const done = await receive(m => m.method === 'turn/completed' && m.params.threadId === threadId)
      assert.equal(done.params.turn.id, turn.id)
      assert.equal(done.params.turn.status, 'completed')
    }
    await request('thread/name/set', { threadId, name: keyword })
    return thread
  }
  const { id: target, path } = await create(project, ['Earlier unrelated note', evidence, 'Later unrelated note'])
  const { id: skipped } = await create(project, ['Same project, unrelated thread'])
  const { id: foreign } = await create(other, ['Another project, same title'])
  assert.ok(path)
  assert.equal(count, 5)
  return { target, skipped, foreign, path }
}

async function checkHistory(request, { target, skipped, foreign }) {
  const ids = []
  let listCursor
  do {
    const page = await request('thread/list', {
      cwd: project, searchTerm: keyword, useStateDbOnly: true, limit: 1, cursor: listCursor
    })
    assert.equal(page.data.length, 1)
    const [thread] = page.data
    assert.equal(thread.cwd, project)
    assert.equal(thread.turns.length, 0)
    assert.notEqual(thread.id, foreign)
    assert.ok(!ids.includes(thread.id))
    ids.push(thread.id)
    listCursor = page.nextCursor
  } while (listCursor)
  assert.deepEqual(ids.sort(), [target, skipped].sort())
  const { thread } = await request('thread/read', { threadId: target, includeTurns: false })
  assert.equal(thread.id, target)
  assert.equal(thread.cwd, project)
  assert.equal(thread.turns.length, 0)

  // 最新一轮无关，第二页命中后停止，较早的第三页保持未取。
  const notes = []
  let cursor
  for (let i = 0; i < 2; i++) {
    const page = await request('thread/turns/list', {
      threadId: target, itemsView: 'summary', sortDirection: 'desc', limit: 1, cursor
    })
    assert.equal(page.data.length, 1)
    const [turn] = page.data
    assert.equal(turn.itemsView, 'summary')
    notes.push(turn.items.find(item => item.type === 'agentMessage')?.text)
    assert.ok(page.nextCursor && page.nextCursor !== cursor)
    cursor = page.nextCursor
  }
  assert.ok(notes[0] === 'Later unrelated note' && notes[1] === evidence, 'Unexpected turn order or content')
  return notes.filter(note => note.includes('request ID')).join('\n')
}

try {
  for (const dir of [codexHome, env.TMPDIR, project, other]) mkdirSync(dir)
  model.listen(0, '127.0.0.1')
  await once(model, 'listening')
  writeFileSync(join(codexHome, 'config.toml'), [
    'model_provider = "local_probe"', 'check_for_update_on_startup = false',
    '[features]', 'plugins = false', '[analytics]', 'enabled = false',
    '[model_providers.local_probe]', 'name = "Local protocol probe"', 'wire_api = "responses"',
    'base_url = "http://127.0.0.1:' + model.address().port + '/v1"', ''
  ].join('\n'))
  console.log(execFileSync(exe, ['--version'], { ...options, timeout: 30000, encoding: 'utf8' }).trim())
  const sample = await appServer(seed)
  const output = await appServer(request => checkHistory(request, sample), sample.path)
  assert.ok(output === evidence, 'Evidence missing or unrelated content included')
  assert.equal(count, 5)
  console.log('25 App Server only. Two cwd-filtered pages, one metadata read, two turn pages. Evidence:', output)
} finally {
  model.close()
  model.closeAllConnections()
  rmSync(home, { recursive: true, force: true })
}
