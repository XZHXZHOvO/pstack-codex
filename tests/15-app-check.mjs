// 本机回环服务模拟模型选择和用户回复。实际安装包、工具回传、线程历史及项目文件由 Codex 驱动。
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

export async function probeWorkflow({ request, nextMessage, answer, cwd, samples, skills, script, investigate }) {
  const project = join(cwd, 'setup project')
  assert.equal(existsSync(join(project, '.codex')), false)
  const file = join(project, '.codex/pstack.json')
  const skill = id => skills.find(s => s.name.endsWith(':' + id))
  const setup = skill('setup-pstack')
  const entry = skill('poteto-mode')
  const pkg = resolve(dirname(setup.path), '../..')
  const helper = join(pkg, 'scripts/project-preferences.mjs')
  const quote = value => "'" + value.replaceAll("'", "'\\''") + "'"
  const cmd = (...args) => ['node', helper, '--project', project, ...args].map(quote).join(' ')
  const shell = (id, ...args) => ({ type: 'function_call', name: 'exec_command', id: 'fc_' + id, call_id: id,
    arguments: JSON.stringify({ cmd: cmd(...args), workdir: project, login: false }) })
  const reply = text => ({ type: 'message', role: 'assistant', id: 'response',
    content: [{ type: 'output_text', text }] })
  const { thread } = await request(150, 'thread/start', {
    cwd: project, modelProvider: 'local_probe', model: 'gpt-5.4', ephemeral: true,
    sandbox: 'workspace-write', approvalPolicy: 'on-request'
  })
  const question = { id: 'initialize', header: '项目设置', question: '三类任务均为 Astra xhigh，是否初始化？',
    options: [{ label: '初始化', description: '确认当前设置' }, { label: '取消', description: '保留项目现状' }] }
  let cancelled = false
  let id = 151
  async function turn(selected, text, items, { authorize = null, decision = 'decline', mode = 'default' } = {}) {
    script(items)
    const input = [{ type: 'text', text }]
    if (selected) input.push({ type: 'skill', name: selected.name, path: selected.path })
    const { turn } = await request(id++, 'turn/start', { threadId: thread.id, input,
      collaborationMode: { mode, settings: { model: 'gpt-5.4', reasoning_effort: null, developer_instructions: null } }
    })
    for (;;) {
      const msg = await nextMessage()
      if (msg.method === 'error') throw Error(JSON.stringify(msg.params))
      if (msg.method === 'item/tool/requestUserInput') {
        assert.equal(mode, 'plan')
        assert.equal(msg.params.turnId, turn.id)
        assert.deepEqual(msg.params.questions.map(({ id, header, question, options }) =>
          ({ id, header, question, options })), [question])
        answer(msg.id, { answers: { initialize: { answers: ['取消'] } } })
        cancelled = true
      }
      if (msg.method === 'item/commandExecution/requestApproval') {
        const approval = msg.params
        assert.ok(authorize && approval.turnId === turn.id)
        assert.equal(approval.cwd, project)
        assert.equal(approval.command.replace(/^\/(?:usr\/)?bin\/(?:zsh|bash|sh) -c /, ''), JSON.stringify(authorize))
        answer(msg.id, { decision })
        authorize = null
      }
      if (msg.method === 'turn/completed' && msg.params.turn.id === turn.id) {
        assert.equal(msg.params.turn.status, 'completed')
        break
      }
    }
    assert.equal(authorize, null, 'Missing approval for the project write')
    if (selected) {
      const body = readFileSync(selected.path, 'utf8')
      assert.ok(samples[0].input.some(m => m.content?.some(c => c.text?.includes(body))))
      assert.doesNotMatch(body, /pstack-models\.mdc|AskQuestion|\.cursor\/|alwaysApply/)
    }
    const history = samples.at(-1).input
    return (call, code = 0) => {
      const output = history.find(m => m.type === 'function_call_output' && m.call_id === call)?.output
      assert.ok(output?.includes('Process exited with code ' + code), output ?? call)
      return output.split('\nOutput:\n').at(-1)
    }
  }
  const blocked = await turn(entry, '$' + entry.name + ' 调查这个项目。', [
    shell('before', '--open', 'poteto-mode'), reply('请先运行 $' + setup.name + '。')
  ])
  assert.match(blocked('before', 1), /\$pstack:setup-pstack\b/)
  assert.doesNotMatch(blocked('before', 1), /## Principles/)
  const ask = { type: 'function_call', name: 'request_user_input', id: 'fc_choose', call_id: 'choose',
    arguments: JSON.stringify({ questions: [question] }) }
  if (samples[0].tools.some(t => t.name === 'message_user')) ask.namespace = 'message_user'
  const preview = await turn(setup, '$' + setup.name + ' 先预览。', [
    shell('preview', '--plan'), ask, reply('已取消。')
  ], { mode: 'plan' })
  const first = JSON.parse(preview('preview'))
  assert.equal(first.initialized, false)
  assert.equal(first.revision, 'missing')
  assert.ok(cancelled)
  const choice = samples.at(-1).input.find(m => m.type === 'function_call_output' && m.call_id === 'choose')
  assert.deepEqual(JSON.parse(choice.output).answers.initialize.answers, ['取消'])
  assert.equal(existsSync(join(project, '.codex')), false)
  const patch = JSON.stringify({ version: 1, roles: { review: { reasoning_effort: 'high' } } })
  const edit = await turn(setup, '$' + setup.name + ' 只把评审改为 high。', [
    shell('change', '--plan', patch), reply('评审改为 high，启用项目任务清单。确认初始化这个项目吗？')
  ])
  const proposed = JSON.parse(edit('change'))
  assert.equal(proposed.roles.review.reasoning_effort, 'high')
  assert.equal(existsSync(file), false)
  assert.deepEqual(proposed.update_plan, { enabled: null, revision: 'missing' })
  const install = shell('install', '--setup', proposed.revision, patch, proposed.update_plan.revision)
  const args = JSON.parse(install.arguments)
  install.arguments = JSON.stringify({ ...args, sandbox_permissions: 'require_escalated',
    justification: 'Allow writing the two roles and preferences in the temporary test project?' })
  console.log('15 Intentionally declining a project write. Expect a rejected command in the CLI log.')
  await turn(null, '确认设置。', [
    { ...install, id: 'fc_denied', call_id: 'denied' }, reply('未获写入许可，初始化未完成。')
  ], { authorize: args.cmd })
  assert.equal(existsSync(join(project, '.codex')), false)
  const saved = await turn(null, '请重新尝试初始化，我会批准写入。', [
    install, shell('verify', '--ready'), reply('已核对设置。')
  ], { authorize: args.cmd, decision: 'accept' })
  assert.equal(saved('install').match(/Installed /g)?.length, 4)
  const actual = JSON.parse(saved('verify'))
  assert.equal(actual.initialized, true)
  assert.equal(actual.update_plan.enabled, true)
  assert.deepEqual(actual.roles, proposed.roles)
  assert.deepEqual(JSON.parse(readFileSync(file)).roles, JSON.parse(patch).roles)
  assert.equal(existsSync(join(project, '.cursor')), false)
  assert.equal(existsSync(join(cwd, '.cursor')), false)
  await investigate(project)
  console.log('15 Codex entry blocked → preview → Plan cancellation → Default edit → write denied → reauthorized → ready → workflow loaded')
}
