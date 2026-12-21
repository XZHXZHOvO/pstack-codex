// 使用第 15 项完成 setup 的临时项目。模型由回环端点编排，工具和进度事件均由 Codex 提供。
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'

export async function probeWorkflow({ request, nextMessage, cwd, samples, skills, script }) {
  const { name, path } = skills.find(s => s.name.endsWith(':poteto-mode'))
  const workdir = resolve(dirname(path), '../..')
  const helper = 'scripts/playbook-steps.mjs'
  const checklist = (...args) => execFileSync(process.execPath, [helper, 'figure-it-out', ...args],
    { cwd: workdir, encoding: 'utf8' }).trim()
  const lines = checklist()
  const { plan } = JSON.parse(checklist('--json'))
  const call = (name, args, id) => ({ id, name, type: 'function_call', call_id: id, arguments: JSON.stringify(args) })
  const read = (cmd, id) => call('exec_command', { cmd, workdir, login: false }, id)
  const first = structuredClone(plan)
  first[0].status = 'in_progress'
  const second = structuredClone(plan)
  second[0].status = 'completed'
  second[1].status = 'in_progress'
  const message = { id: 'plain', type: 'message', role: 'assistant', content: [{ type: 'output_text', text: lines }] }
  let id = 170
  const model = 'gpt-5.4'
  for (const [project, mode] of [[cwd, 'default'], [join(cwd, 'setup project'), 'default'], [join(cwd, 'setup project'), 'plan']]) {
    const { thread, sandbox } = await request(id++, 'thread/start', {
      cwd: project, modelProvider: 'local_probe', model, ephemeral: true, sandbox: 'read-only', approvalPolicy: 'never'
    })
    assert.equal(thread.modelProvider, 'local_probe')
    assert.equal(sandbox.type, 'readOnly')
    const configured = project !== cwd
    const actions = [read('node ' + helper + ' figure-it-out', 'checklist')]
    if (configured) {
      const root = "'" + project.replaceAll("'", "'\\''") + "'"
      actions.unshift(read('node scripts/project-preferences.mjs --project ' + root + ' --open figure-it-out', 'open'),
        read('cat docs/harness/17-progress.md', 'guide'))
      // Plan 分支故意发起一次不允许的调用，验证宿主会拒绝。
      actions.push(call('update_plan', { plan: first }, 'start'))
    }
    if (!configured || mode === 'plan') actions.push(message)
    else actions.push(
      read("sed -n '/^## Principles$/,/^## Autonomy$/p' skills/poteto-mode/workflow.md", 'principles'),
      call('update_plan', { plan: second }, 'advance')
    )
    script(actions)
    const threadId = thread.id
    await request(id++, 'turn/start', { threadId, collaborationMode: {
      mode, settings: { model, reasoning_effort: null, developer_instructions: null }
    }, input: [
      { type: 'text', text: '$' + name + ' figure-it-out Start a migration checklist.' }, { type: 'skill', name, path }
    ] })
    const updates = []
    let reply
    for (;;) {
      const msg = await nextMessage()
      if (msg.method === 'error') throw Error(JSON.stringify(msg.params))
      if (msg.params?.threadId !== threadId) continue
      const { item } = msg.params
      if (msg.method === 'turn/plan/updated') updates.push(msg.params.plan)
      if (msg.method === 'item/completed' && item.type === 'agentMessage') reply = item.text
      if (msg.method === 'turn/completed') {
        assert.equal(msg.params.turn.status, 'completed')
        break
      }
    }
    assert.equal(samples[0].tools.some(t => t.name === 'update_plan'), configured)
    const results = samples.at(-1).input.filter(m => m.type === 'function_call_output')
    const output = id => results.find(r => r.call_id === id).output
    if (configured) {
      assert.match(output('open'), /Process exited with code 0[\s\S]*Open a todolist/)
      assert.match(output('guide'), /^## Task progress$[\s\S]*In Plan mode[\s\S]*do not call .update_plan/m)
    }
    assert.match(output('checklist'), /Process exited with code 0/)
    if (configured && mode === 'default') {
      assert.equal(output('start'), 'Plan updated')
      assert.match(output('principles'), /Process exited with code 0[\s\S]*## Principles[\s\S]*## Autonomy/)
      assert.equal(output('advance'), 'Plan updated')
      const event = items => items.map(({ step, status }) => ({ step, status: status === 'in_progress' ? 'inProgress' : status }))
      assert.deepEqual(updates, [event(first), event(second)])
    } else {
      if (mode === 'plan') assert.match(output('start'), /not allowed in Plan mode/)
      assert.deepEqual(updates, [])
      assert.equal(reply, output('checklist').split('\nOutput:\n').at(-1).trim())
      assert.equal(reply.split('\n').length, plan.length)
    }
  }
  console.log('17 No tool → text. Project setup → two native progress events. Plan mode → rejected, text retained.')
}
