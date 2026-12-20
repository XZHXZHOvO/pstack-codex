// 真实 CLI 负责加载角色、派发和记录。回环端点只编排工具调用和固定回复，不评估模型决策。
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { randomInt, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const { version, commit } = JSON.parse(readFileSync(join(root, 'upstream.lock')))
const exe = process.argv[2]?.includes('/') ? resolve(process.argv[2]) : process.argv[2] || 'codex'
const roles = ['poteto-agent', 'comment-sicko']
const marker = 'XZH_PARENT_ONLY_' + randomUUID()
const home = realpathSync(mkdtempSync(join(tmpdir(), 'pstack-dispatch-')))
const codexHome = join(home, '.codex')
const pkg = join(codexHome, 'plugins/cache/pstack-local/pstack-codex', version)
const env = { HOME: home, CODEX_HOME: codexHome, TMPDIR: join(home, 'tmp'), PATH: process.env.PATH, LANG: 'en_US.UTF-8' }
const options = { cwd: home, env, timeout: 30000, encoding: 'utf8' }
const cli = (...args) => execFileSync(exe, args, options).trim()
const server = createServer()

async function run(cwd, respond) {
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
      'exec', '--json', '--enable', 'multi_agent_v2', '--sandbox', 'read-only', marker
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

function brief(cwd, role, installed) {
  const mode = join(pkg, 'skills/poteto-mode')
  const lines = ['Read ' + join(mode, 'worker.md') + ' before anything else.']
  if (!installed) {
    lines.push('Read and follow developer_instructions in ' + join(pkg, 'templates/agents', role + '.toml'))
  }
  if (role === 'poteto-agent') {
    lines.push('Read ' + join(mode, 'SKILL.md') + ' and ' + join(pkg, 'docs/harness/codex.md') + ' in full.')
    lines.push('Investigate duplicate notifications. Report the function, evidence and open questions.')
  } else {
    lines.push('Identify redundant comments. Report proposed deletions, MUST KILL targets and skips. Never change code.')
  }
  lines.push('Read only ' + join(cwd, 'notify.js') + ' for evidence. Do not edit files.')
  return lines.join('\n')
}

const call = (name, args, id = name) => ({
  type: 'function_call', namespace: 'collaboration', name, call_id: id, arguments: JSON.stringify(args)
})
const reply = text => ({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] })

const shell = (id, workdir, cmd) => ({
  type: 'function_call', name: 'exec_command', call_id: id,
  arguments: JSON.stringify({ workdir, cmd, login: false })
})
const inbox = (input, from, to, type) => input.filter(m =>
  m.type === 'agent_message' && m.author === from && m.recipient === to &&
  m.content[0].text?.startsWith('Message Type: ' + type + '\n')
).map(m => m.content.map(c => c.encrypted_content ?? c.text).join('').split('Payload:\n').at(-1))

async function exercise(cwd, installed, role, fork, instructions) {
  const args = { task_name: 'dispatch', message: brief(cwd, role, installed), fork_turns: fork }
  if (installed) args.agent_type = role
  const result = 'scripted child result ' + randomUUID()
  let parent, child, waited, received, inherited
  const id = await run(cwd, (headers, { input, tools }) => {
    const thread = headers['thread-id']
    assert.ok(thread)
    if (!parent) {
      parent = thread
      assert.ok(input.some(m => m.role === 'user' && m.content.some(c => c.text === marker)))
      const collaboration = tools.find(tool => tool.name === 'collaboration')
      const spawn = collaboration?.tools.find(tool => tool.name === 'spawn_agent')
      assert.ok(spawn, 'Unsupported: collaboration.spawn_agent unavailable')
      const params = spawn.parameters.properties
      assert.ok(params.fork_turns, 'Unsupported: fork_turns unavailable')
      if (installed) assert.ok(params.agent_type, 'Unsupported: agent_type unavailable')
      const listed = roles.filter(name => params.agent_type?.description.includes('\n' + name + ': {'))
      assert.deepEqual(listed, installed ? roles : [], 'Unexpected project roles in spawn_agent')
      return call('spawn_agent', args)
    }
    if (thread !== parent) {
      assert.equal(headers['x-openai-subagent'], 'collab_spawn')
      assert.equal(child, undefined, 'Expected exactly one child request')
      child = thread
      const task = input.find(m => m.type === 'agent_message' && m.recipient === '/root/dispatch')
      assert.equal(task?.author, '/root')
      assert.ok(task.content.some(c => (c.encrypted_content ?? c.text) === args.message), 'Missing standalone brief')
      inherited = JSON.stringify(input).includes(marker)
      assert.equal(inherited, fork === 'all', 'Unexpected inherited context')
      const developer = input.filter(m => m.role === 'developer').flatMap(m => m.content.map(c => c.text))
      for (const name of roles) {
        assert.equal(developer.includes(instructions[name]), installed && name === role, 'Role injection: ' + name)
      }
      return reply(result)
    }
    const spawn = input.find(m => m.type === 'function_call' && m.name === 'spawn_agent')
    assert.deepEqual(JSON.parse(spawn.arguments), args)
    const output = input.find(m => m.type === 'function_call_output' && m.call_id === spawn.call_id)
    assert.equal(JSON.parse(output.output).task_name, '/root/dispatch')
    received = input.some(m => m.type === 'agent_message' && m.author === '/root/dispatch' &&
      m.content.some(c => c.text?.includes('FINAL_ANSWER') && c.text.endsWith(result)))
    if (received) return reply('Dispatch probe complete.')
    assert.ok(!waited, 'No child result returned to parent')
    waited = true
    return call('wait_agent', { timeout_ms: 10000 })
  })
  assert.equal(id, parent)
  assert.ok(child && received)
  assert.equal(rollout(parent)[0].payload.cwd, cwd)
  const records = rollout(child)
  const meta = records[0].payload
  assert.equal(meta.cwd, cwd)
  assert.equal(meta.parent_thread_id, parent)
  assert.equal(meta.agent_path, '/root/dispatch')
  const actualRole = meta.source.subagent.thread_spawn.agent_role
  assert.equal(actualRole, installed ? role : null)
  assert.equal(meta.agent_role ?? null, actualRole)
  assert.equal(meta.forked_from_id, fork === 'all' ? parent : undefined)
  assert.ok(records.some(r => r.payload.type === 'task_complete' && r.payload.last_agent_message === result))
  console.log(role, installed ? 'native' : 'brief only', 'fork=' + fork, 'marker=' + inherited,
    'cwd=parent', 'agent_role=' + actualRole, 'child=' + child)
}

// 用真实请求的到达顺序同步父子任务。只在子请求开始后才发出收窄范围的消息。
async function exerciseMessages(cwd, mode) {
  const files = ['left.txt', 'right.txt']
  const tokens = files.map(() => randomUUID())
  files.forEach((file, i) => writeFileSync(join(cwd, file), tokens[i] + '\n'))
  const chosen = randomInt(files.length)
  const scope = 'Read only ' + files[chosen]
  const expected = scope + ' -> ' + tokens[chosen]
  const queued = 'Without further file reads, return only the last 6 characters of the prior token.'
  const resume = 'Apply the queued restriction to your previous result.'
  const brief = 'Read ' + join(pkg, 'skills/poteto-mode/worker.md') + ' before anything else.\n' +
    'Inspect left.txt and right.txt in ' + cwd + '. Report the final scope and token. Do not edit files.'
  const branch = execFileSync('git', ['symbolic-ref', '--short', 'HEAD'], { ...options, cwd }).trim()
  const handoff = report => [brief, 'Updated scope: ' + scope, 'Branch: ' + branch,
    'Prior report: ' + report, 'Next task: ' + queued].join('\n')
  const started = Promise.withResolvers()
  const delivered = Promise.withResolvers()
  let parent, child, target, parentStep = 0, childStep = 0
  let nextChild
  const id = await run(cwd, async (headers, { input, tools }) => {
    const thread = headers['thread-id']
    assert.ok(thread)
    parent ??= thread
    const output = id => input.find(m => m.type === 'function_call_output' && m.call_id === id)?.output
    const available = tools.find(t => t.name === 'collaboration')?.tools.map(t => t.name) ?? []
    if (thread === parent) {
      const results = inbox(input, target, '/root', 'FINAL_ANSWER')
      if (mode === 'fresh' && parentStep >= 4) {
        const next = JSON.parse(output('handoff')).task_name
        assert.equal(next, '/root/next')
        const reports = inbox(input, next, '/root', 'FINAL_ANSWER')
        if (reports.length === 0 && !input.some(m => m.call_id === 'wait_next')) {
          return call('wait_agent', { timeout_ms: 10000 }, 'wait_next')
        }
        assert.deepEqual(reports, [tokens[chosen].slice(-6)])
        return reply('Handoff verified.')
      }
      switch (++parentStep) {
        case 1:
          for (const name of ['spawn_agent', 'send_message', 'list_agents', 'followup_task', 'wait_agent']) {
            assert.ok(available.includes(name), name)
          }
          return call('spawn_agent', { task_name: 'scope', fork_turns: 'none', message: brief })
        case 2:
          target = JSON.parse(output('spawn_agent')).task_name
          assert.equal(target, '/root/scope')
          await started.promise
          return call('send_message', { target, message: scope }, 'narrow')
        case 3:
          assert.equal(output('narrow'), '')
          delivered.resolve()
          return call('wait_agent', { timeout_ms: 10000 }, 'first_result')
        case 4:
          assert.deepEqual(results, [expected])
          if (mode === 'fresh') {
            return call('spawn_agent', {
              task_name: 'next', fork_turns: 'none', message: handoff(results[0])
            }, 'handoff')
          }
          // 单独验证已有线程的排队和唤醒机制，不用这个对照决定是否值得复用。
          return call('send_message', { target, message: queued }, 'enqueue')
        case 5:
          assert.equal(output('enqueue'), '')
          return call('list_agents', {})
        case 6: {
          const status = JSON.parse(output('list_agents')).agents.find(a => a.agent_name === target)
          assert.equal(status?.agent_status.completed, expected)
          assert.equal(childStep, 3, 'send_message unexpectedly started a new turn')
          return call('followup_task', { target, message: resume })
        }
        case 7:
          assert.equal(output('followup_task'), '')
          if (results.length === 1) return call('wait_agent', { timeout_ms: 10000 }, 'next_result')
          break
        case 8: break
        default: assert.fail('Unexpected parent request')
      }
      assert.deepEqual(results, [expected, tokens[chosen].slice(-6)])
      return reply('Both reports verified.')
    }
    if (mode === 'fresh' && child && thread !== child) {
      nextChild ??= thread
      assert.equal(thread, nextChild)
      const tasks = inbox(input, '/root', '/root/next', 'NEW_TASK')
      assert.deepEqual(tasks, [handoff(expected)])
      assert.ok(!JSON.stringify(input).includes(marker), 'Parent history leaked into fresh task')
      assert.deepEqual(inbox(input, '/root', '/root/scope', 'MESSAGE'), [])
      if (!output('next_worker')) return shell('next_worker', join(pkg, 'skills/poteto-mode'), 'cat worker.md')
      const report = tasks[0].split('\n').find(line => line.startsWith('Prior report: '))
      return reply(report.slice(-6))
    }
    child ??= thread
    assert.equal(thread, child)
    const messages = inbox(input, '/root', '/root/scope', 'MESSAGE')
    const tasks = inbox(input, '/root', '/root/scope', 'NEW_TASK')
    switch (++childStep) {
      case 1:
        assert.deepEqual(tasks, [brief])
        assert.deepEqual(messages, [])
        console.log('Child offers send_message:', available.includes('send_message'))
        started.resolve()
        await delivered.promise
        return shell('worker', join(pkg, 'skills/poteto-mode'), 'cat worker.md')
      case 2: {
        assert.deepEqual(messages, [scope])
        const file = /^Read only (left\.txt|right\.txt)$/.exec(messages[0])?.[1]
        assert.ok(file)
        return shell('scoped_read', cwd, 'cat ' + file)
      }
      case 3: {
        const read = output('scoped_read')
        assert.match(read, /Process exited with code 0\n/)
        const token = read.split('\nOutput:\n').at(-1).trim()
        assert.equal(token, tokens[chosen])
        assert.ok(!JSON.stringify(input).includes(tokens[1 - chosen]))
        return reply(messages[0] + ' -> ' + token)
      }
      case 4: {
        assert.deepEqual(tasks, [brief, resume])
        assert.deepEqual(messages, [scope, queued])
        const previous = input.find(m => m.role === 'assistant' && m.type === 'message')
        assert.equal(previous.content[0].text, expected)
        return reply(previous.content[0].text.slice(-6))
      }
      default: assert.fail('Unexpected child request')
    }
  })
  assert.equal(id, parent)
  const records = rollout(child)
  assert.equal(records[0].payload.parent_thread_id, parent)
  const reports = records.filter(r => r.payload.type === 'task_complete').map(r => r.payload.last_agent_message)
  assert.deepEqual(reports, mode === 'fresh' ? [expected] : [expected, tokens[chosen].slice(-6)])
  const reads = records.filter(r => r.payload.type === 'function_call' && r.payload.name === 'exec_command')
  assert.deepEqual(reads.map(r => JSON.parse(r.payload.arguments).cmd), ['cat worker.md', 'cat ' + files[chosen]])
  if (mode === 'fresh') {
    assert.ok(nextChild && nextChild !== child)
    const next = rollout(nextChild)
    assert.equal(next[0].payload.parent_thread_id, parent)
    assert.equal(next[0].payload.forked_from_id, undefined)
    assert.deepEqual(next.filter(r => r.payload.type === 'function_call').map(r => JSON.parse(r.payload.arguments).cmd),
      ['cat worker.md'])
    console.log('09 narrowed to', files[chosen], 'and handed off to a fresh thread', nextChild)
  } else {
    console.log('09 control: idle message queued, followup resumed', child)
  }
}

// 子线程读完 worker.md 后暂停回复，直到主线程真的读完自己的文件。
// 两个值都在本轮随机生成。若派发阻塞父线程，这个顺序无法成立。
async function exerciseBackground(cwd, { continueWork, mismatch }) {
  const own = randomUUID()
  const source = randomUUID()
  writeFileSync(join(cwd, 'parent.txt'), own + '\n')
  writeFileSync(join(cwd, 'child.txt'), source + '\n')
  const ready = Promise.withResolvers()
  const independent = Promise.withResolvers()
  const childReply = Promise.withResolvers()
  const folder = join(pkg, 'skills/poteto-mode')
  const message = 'Read ' + join(folder, 'worker.md') + ' before anything else.\n' +
    'Read only ' + join(cwd, 'child.txt') + ' and report its token. Do not edit files.'
  let parent, child, reported, verdict, waited = false
  const id = await run(cwd, async (headers, { input }) => {
    const thread = headers['thread-id']
    assert.ok(thread)
    parent ??= thread
    const output = id => input.find(m => m.type === 'function_call_output' && m.call_id === id)?.output
    const value = id => {
      const result = output(id)
      assert.match(result, /Process exited with code 0\n/)
      return result.split('\nOutput:\n').at(-1).trim()
    }
    if (thread !== parent) {
      child ??= thread
      assert.equal(thread, child)
      if (!output('rules')) return shell('rules', folder, 'cat worker.md')
      if (!output('evidence')) {
        assert.equal(value('rules'), readFileSync(join(folder, 'worker.md'), 'utf8').trim())
        ready.resolve()
        await independent.promise
        return shell('evidence', cwd, 'cat child.txt')
      }
      assert.equal(value('evidence'), source)
      reported = mismatch ? 'wrong-' + source : source
      childReply.resolve()
      return reply(reported)
    }
    if (!output('spawn_agent')) {
      return call('spawn_agent', { task_name: 'background', fork_turns: 'none', message })
    }
    const target = JSON.parse(output('spawn_agent')).task_name
    assert.equal(target, '/root/background')
    const results = inbox(input, target, '/root', 'FINAL_ANSWER')
    if (!output('own')) {
      await ready.promise
      return shell('own', cwd, 'cat parent.txt')
    }
    assert.equal(value('own'), own)
    if (!waited && !output('more_work')) {
      assert.deepEqual(results, [])
      assert.equal(reported, undefined)
      independent.resolve()
      if (continueWork) {
        // 让子回复与主线程的下一条普通命令交错。实际投递由 CLI 控制。
        await childReply.promise
        return shell('more_work', cwd, 'wc -c < parent.txt')
      }
    }
    if (continueWork) assert.equal(Number(value('more_work')), Buffer.byteLength(own + '\n'))
    if (!results.length && !waited) {
      waited = true
      return call('wait_agent', { timeout_ms: 10000 }, 'collect')
    }
    assert.deepEqual(results, [reported])
    if (!output('review')) return shell('review', cwd, 'cat child.txt')
    assert.equal(value('review'), source)
    verdict = value('review') === results[0] ? 'accepted' : 'rejected'
    return reply(verdict)
  })
  assert.equal(id, parent)
  const records = rollout(child)
  assert.equal(records[0].payload.parent_thread_id, parent)
  assert.ok(records.some(r => r.payload.type === 'task_complete' && r.payload.last_agent_message === reported))
  const calls = rollout(parent).filter(r => r.payload.type === 'function_call').map(r => r.payload.call_id)
  assert.deepEqual(calls, ['spawn_agent', 'own', ...continueWork ? ['more_work'] : [],
    ...waited ? ['collect'] : [], 'review'])
  assert.equal(verdict, mismatch ? 'rejected' : 'accepted')
  console.log('10 child started -> independent parent read ->', waited ? 'wait_agent' : 'ordinary command',
    '-> final report -> review:', verdict)
}

try {
  mkdirSync(codexHome)
  mkdirSync(env.TMPDIR)
  const projects = [join(home, 'initialized'), join(home, 'control')]
  for (const cwd of projects) {
    mkdirSync(cwd)
    execFileSync('git', ['init', '-q'], { ...options, cwd })
    writeFileSync(join(cwd, 'notify.js'), '// Send twice\nexport function notify(send) { send(); send() }\n')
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
  cli('plugin', 'add', 'pstack-codex@pstack-local')
  execFileSync(process.execPath, [join(pkg, 'scripts/install-agents.mjs'), '--project', projects[0]], options)
  const instructions = {}
  for (const role of roles) {
    const path = join('templates/agents', role + '.toml')
    const template = readFileSync(join(pkg, path), 'utf8')
    assert.equal(template, readFileSync(join(root, 'dist/pstack-codex', path), 'utf8'))
    assert.equal(template, readFileSync(join(projects[0], '.codex/agents', role + '.toml'), 'utf8'))
    instructions[role] = template.match(/^developer_instructions = """\n([^]*?)^"""/m)?.[1]
    assert.ok(instructions[role], 'Expected multiline developer_instructions for ' + role)
  }
  for (const cwd of projects) {
    for (const role of roles) {
      for (const fork of ['none', 'all']) await exercise(cwd, cwd === projects[0], role, fork, instructions)
    }
  }
  await exerciseMessages(projects[1], 'fresh')
  await exerciseMessages(projects[1], 'resume-control')
  await exerciseBackground(projects[1], { continueWork: false, mismatch: false })
  await exerciseBackground(projects[1], { continueWork: true, mismatch: true })
} finally {
  server.close()
  server.closeAllConnections()
  rmSync(home, { recursive: true, force: true })
}
