// 仅用本机模拟端点。调查路径由测试指定，Codex 实际执行命令。
import assert from 'node:assert/strict'
import { appendFileSync, existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { dirname, join, relative } from 'node:path'

const harness = '../../docs/harness/'
const guide = harness + 'codex.md'

function workflow(entry, ...modules) {
  const link = entry.match(/\[[^\]\n]*\]\(([^()\n]*codex\.md)\)/)?.[1]
  assert.equal(link, guide, 'Missing or incorrect Codex guide link')
  return ['workflow.md', guide, ...modules.map(file => harness + file)]
}

function investigation(entry) {
  return [...workflow(entry, '17-progress.md', '18-readonly.md'), 'playbooks/investigation.md',
    '../why/SKILL.md', '../why/workflow.md', '../unslop/SKILL.md', '../unslop/workflow.md']
}

// 只采用已安装入口的行号。文件名由探针指定，绝不直接执行 Markdown 中的命令。
function entrySegments(entry, workdir, path) {
  const file = join(workdir, path)
  const target = relative(join(workdir, '../..'), file)
  const count = readFileSync(file, 'utf8').match(/[^\n]*\n|[^\n]+$/g).length
  const parts = []
  let next = 1
  for (const line of entry.split('\n')) {
    if (!line.includes('<package>/' + target)) continue
    const range = /^sed -n '([1-9]\d*),([1-9]\d*)p' "<package>\/([^"]+)"$/.exec(line)
    assert.equal(range?.[3], target, 'Invalid read command: ' + line)
    const first = Number(range[1]), last = Number(range[2])
    assert.equal(first, next, line)
    assert.ok(last >= first && last <= count, line)
    parts.push({ path, cmd: `sed -n '${first},${last}p' "${path}"` })
    next = last + 1
  }
  assert.equal(next, count + 1, 'Incomplete entry ranges: ' + path)
  if (path === guide) assert.equal(parts.length, 1, 'Expected one index read')
  return parts
}

// 入口没有指定行号的其他参考文件按完整行分段。
function segments(workdir, path) {
  const file = readFileSync(join(workdir, path), 'utf8')
  if (Buffer.byteLength(file) <= 7000) return [{ path, cmd: 'cat ' + path }]
  const parts = []
  const lines = file.match(/[^\n]*\n|[^\n]+$/g)
  let start = 1, size = 0
  for (let i = 0; i < lines.length; i++) {
    const bytes = Buffer.byteLength(lines[i])
    if (size && size + bytes > 7000) {
      parts.push({ path, cmd: "sed -n '" + start + ',' + i + "p' " + path })
      start = i + 1
      size = 0
    }
    size += bytes
  }
  parts.push({ path, cmd: "sed -n '" + start + ",$p' " + path })
  return parts
}

function readResult(before, after, expected, path) {
  assert.ok(before.tools.some(t => t.type === 'function' && t.name === expected.name), expected.name)
  const [call, result] = after.input.slice(-2)
  assert.equal(call.type, 'function_call')
  assert.equal(call.call_id, expected.call_id)
  assert.equal(call.name, expected.name)
  const args = JSON.parse(expected.arguments)
  assert.deepEqual(JSON.parse(call.arguments), args)
  assert.equal(result.type, 'function_call_output')
  assert.equal(result.call_id, call.call_id)
  assert.match(result.output, /\nProcess exited with code 0\n/, path)
  const marker = '\nOutput:\n'
  assert.ok(result.output.includes(marker), path)
  return result.output.slice(result.output.indexOf(marker) + marker.length)
}

function verifyRead(workdir, dir, path, body) {
  const cached = join(workdir, path)
  assert.equal(realpathSync(cached), cached)
  const file = readFileSync(cached)
  const packaged = new URL('../dist/pstack-codex/skills/' + dir + '/' + path, import.meta.url)
  assert.deepEqual(file, readFileSync(packaged), 'Cache differs from package: ' + path)
  assert.deepEqual(Buffer.from(body), file, 'Tool output differs from cache: ' + path)
  console.log('Scripted', path, file.length, 'bytes verified')
  return file.length
}

export async function openProbe(codexHome) {
  const samples = []
  let nextCall
  const server = createServer(async (req, res) => {
    if (req.method !== 'POST' || req.url !== '/v1/responses') {
      res.writeHead(404).end()
      return
    }
    try {
      const chunks = []
      for await (const piece of req) chunks.push(piece)
      const payload = JSON.parse(Buffer.concat(chunks))
      const item = nextCall?.(payload) ?? {id: 'stub', role: 'assistant', type: 'message',
        content: [{type: 'output_text', text: 'Local protocol probe only.'}]}
      samples.push(payload)
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      for (const event of [
        {type: 'response.created', response: {id: 'probe'}},
        {type: 'response.output_item.done', item},
        {type: 'response.completed', response: {id: 'probe', status: 'completed'}}
      ]) res.write('data: ' + JSON.stringify(event) + '\n\n')
      res.end()
    } catch {
      res.writeHead(400).end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  appendFileSync(join(codexHome, 'config.toml'), [
    '', '[model_providers.local_probe]', 'name = "Local protocol probe"',
    'base_url = "http://127.0.0.1:' + server.address().port + '/v1"', 'wire_api = "responses"', ''
  ].join('\n'))
  return {
    close() { server.close(); server.closeAllConnections() },
    async exercise(skills, request, nextMessage, cwd, reference, answer) {
      let callId = 10
      async function run(dir, route, project = cwd, task) {
        const skill = skills.find(s => s.name.endsWith(':' + dir))
        assert.ok(skill, dir)
        const source = readFileSync(skill.path, 'utf8')
        const paths = route ? route(source) : []
        samples.length = 0
        const workdir = dirname(skill.path)
        const reads = paths.flatMap(path => {
          if (path === guide || (dir === 'poteto-help' && path === 'workflow.md')) return entrySegments(source, workdir, path)
          if (!path.endsWith('workflow.md')) return segments(workdir, path)
          const name = path === 'workflow.md' ? dir : path.split('/')[1]
          const root = "'" + project.replaceAll("'", "'\\''") + "'"
          return [{ path, cmd: 'node ../../scripts/project-preferences.mjs --project ' + root + ' --open ' + name }]
        })
        // 强制缩小 --open 的单次回传上限，仅在实际截断时才发出后续读取。
        const clipIndex = reads.findIndex(r => r.path === '../statechart/workflow.md')
        if (clipIndex >= 0) {
          const clipped = reads[clipIndex]
          assert.match(clipped.cmd, / --open statechart$/)
          clipped.max_output_tokens = 512
          const entry = readFileSync(join(workdir, '../statechart/SKILL.md'), 'utf8')
          reads.splice(clipIndex + 1, 0, ...entrySegments(entry, workdir, clipped.path))
        }
        const calls = reads.map(({ cmd, max_output_tokens }, index) => ({
          type: 'function_call', id: 'fc_' + index, name: 'exec_command', call_id: 'read_' + (index + 1),
          arguments: JSON.stringify({ cmd, workdir, login: false, max_output_tokens })
        }))
        nextCall = payload => {
          if (clipIndex >= 0 && samples.length === clipIndex + 1) {
            const output = payload.input.at(-1)?.output ?? ''
            if (!output.includes('\nProcess exited with code 0\n') || !output.includes('\nWarning: truncated output')) return
          }
          return calls[samples.length]
        }
        const { thread, sandbox } = await request(callId++, 'thread/start', {
          cwd: project, modelProvider: 'local_probe', model: 'gpt-5.4',
          ephemeral: true, sandbox: 'read-only', approvalPolicy: 'never'
        })
        assert.equal(thread.modelProvider, 'local_probe')
        assert.equal(thread.ephemeral, true)
        assert.equal(sandbox.type, 'readOnly')
        assert.equal(sandbox.networkAccess, false)
        const prompt = '$' + skill.name + (task ? ' ' + task : dir === 'setup-pstack'
          ? ' 先介绍三类任务的默认配置和降档选项，暂不写文件。' : paths.length
          ? ' 只调查为什么当初选择重复发送通知，解释设计动机，不改文件。'
          : ' 只调查重复通知的原因，不改文件。')
        await request(callId++, 'turn/start', { threadId: thread.id, input: [
          { type: 'text', text: prompt }, { type: 'skill', name: skill.name, path: skill.path }
        ] })
        for (;;) {
          const msg = await nextMessage()
          if (msg.method === 'error') throw Error(JSON.stringify(msg.params))
          if (msg.method === 'turn/completed' && msg.params.threadId === thread.id) {
            assert.equal(msg.params.turn.status, 'completed')
            break
          }
        }
        if (clipIndex >= 0) {
          const clipped = readResult(samples[clipIndex], samples[clipIndex + 1], calls[clipIndex], reads[clipIndex].path)
          assert.match(clipped, /…[1-9]\d* (?:tokens|chars) truncated…/)
        }
        assert.equal(samples.length, 1 + reads.length, 'Expected one initial request and one per read')
        const texts = samples[0].input.flatMap(m => Array.isArray(m.content) ? m.content.map(v => v.text || '') : [])
        assert.ok(texts.includes(prompt))
        const prefix = '<skill>\n<name>' + skill.name + '</name>\n<path>' + skill.path + '</path>\n'
        const body = texts.find(t => t.startsWith(prefix))
        assert.ok(body?.endsWith('\n</skill>'), 'Missing explicit skill input: ' + skill.name)
        const actual = body.slice(prefix.length, -'\n</skill>'.length)
        assert.ok(source.startsWith(actual) && actual.length, 'Injected text does not match ' + dir)
        const complete = actual === source
        if (!route || dir === 'setup-pstack') {
          console.log(dir, Buffer.byteLength(actual) + '/' + Buffer.byteLength(source), complete ? 'complete' : 'truncated')
        }
        if (!reference) assert.ok(complete, 'Skill body truncated: ' + dir)
        const bodies = new Map()
        reads.forEach(({ path }, i) => {
          if (i === clipIndex) return
          const part = readResult(samples[i], samples[i + 1], calls[i], path)
          bodies.set(path, (bodies.get(path) ?? '') + part)
        })
        const links = (bodies.get(guide) ?? '').matchAll(/\[[^\]\n]+\]\(([\w-]+\.md)(?:#[^)\n]+)?\)/g)
        const indexed = new Set(Array.from(links, ([, file]) => harness + file))
        let adapterBytes = 0
        for (const path of paths) {
          const bytes = verifyRead(workdir, dir, path, bodies.get(path))
          if (!path.startsWith(harness)) continue
          if (path !== guide) assert.ok(indexed.has(path), 'Missing Codex index link: ' + path)
          assert.ok(bytes <= 7000, path)
          adapterBytes += bytes
        }
        if (route === investigation) console.log('Investigation Codex index and modules:', adapterBytes, 'bytes')
      }
      const entries = reference ? ['poteto-mode', 'poteto-help', 'statechart', 'setup-pstack']
        : skills.map(s => s.name.split(':')[1])
      for (const dir of entries) await run(dir)
      if (reference) return
      const project = join(cwd, 'setup project')
      assert.ok(!existsSync(join(project, '.codex')))
      await run('poteto-help', () => ['workflow.md'], project, '第一次使用，先只介绍入口。')
      assert.ok(!existsSync(join(project, '.codex')))
      // 用同一个隔离的 App Server 验证各工作流，各场景自行开启新线程。
      const checks = readdirSync(new URL('.', import.meta.url)).filter(f => /^\d+-app-check\.mjs$/.test(f))
      for (const file of checks.sort()) {
        const { probeWorkflow } = await import('./' + file)
        await probeWorkflow({ request, nextMessage, answer, cwd, samples, skills, readResult, verifyRead,
          investigate: project => run('poteto-mode', investigation, project),
          script(items) { samples.length = 0; nextCall = () => items[samples.length] }
        })
      }
      const nested = name => ['../' + name + '/SKILL.md', '../' + name + '/workflow.md']
      await run('sharpen', workflow, project, '仅改写提示词。')
      await run('ketchup', entry => [...workflow(entry), ...nested('bro')], project, '总结本轮变更。')
      await run('teach', entry => [...workflow(entry), ...nested('how'), ...nested('why'), ...nested('unslop')],
        project, '讲解本次变更的实现和原因。')
      await run('poteto-mode', entry => [...workflow(entry), ...nested('statechart')], project,
        'statechart 只验证工作流截断后的分段补读，不运行模型检查。')
      console.log('Verified statechart recovery after truncated --open.')
      // 仅读取已安装的调度规则与调用路径，不创建真实计划。
      await run('poteto-mode', entry => [...workflow(entry, '23-automation.md', '23-heartbeat.md', '23-cron.md'),
        'playbooks/autonomous-run.md',
        '../../docs/guide/06-verify-and-ship.md', '../maintain-verification-skill/SKILL.md',
        '../maintain-verification-skill/workflow.md'], join(cwd, 'setup project'),
        '只核对当前会话定时跟进与独立项目巡检的入口，不创建任务。')
      console.log('23 Verified installed scheduling guide and project entry. No schedules created.')
      await run('poteto-mode', entry => [...workflow(entry, '24-access.md', '24-pr.md'), 'playbooks/opening-a-pr.md',
        'playbooks/babysit.md', 'references/bugbot-triage.md'], join(cwd, 'setup project'),
        '只检查 PR 工作流的安装内容，不访问远端或执行 PR 操作。')
      console.log('24 Verified installed PR workflow and playbooks. Read-only, no remote writes.')
      const checkHistory = '只验证安装包内容，不调用会话接口，不写入个人偏好。'
      await run('poteto-mode', entry => [...workflow(entry, '25-history.md'),
        'playbooks/session-pickup.md', 'playbooks/pause-safely.md'], join(cwd, 'setup project'), checkHistory)
      for (const [dir, ...modules] of [
        ['recall', '25-history.md', '25-selection.md'],
        ['reflect', '25-history.md', '25-skills.md'],
        ['automate-me', '25-history.md', '25-selection.md', '25-skills.md']
      ]) {
        await run('poteto-mode', entry => [...workflow(entry, ...modules), ...nested(dir)], project, dir + ' ' + checkHistory)
      }
      console.log('25 Verified installed pickup, pause, recall, reflect and automate-me files. No user history read.')
    }
  }
}
