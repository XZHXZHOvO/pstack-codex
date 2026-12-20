// 两版默认 CLI 未提供 update_plan。第二个会话用 App Server 动态工具模拟提供它的客户端。
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'

export async function probeWorkflow({ request, nextMessage, answer, cwd, samples, skills, script }) {
  const { name, path } = skills.find(s => s.name.endsWith(':figure-it-out'))
  const workdir = resolve(dirname(path), '../..')
  const helper = 'scripts/playbook-steps.mjs'
  const checklist = (...args) => execFileSync(process.execPath, [helper, 'figure-it-out', ...args],
    { cwd: workdir, encoding: 'utf8' }).trim()
  const lines = checklist()
  const { plan } = JSON.parse(checklist('--json'))
  const tracker = { type: 'function', name: 'update_plan', description: 'Track the current steps.',
    inputSchema: { type: 'object', properties: { plan: { type: 'array', items: { type: 'object',
      properties: { step: { type: 'string' }, status: { type: 'string' } }, required: ['step', 'status']
    } } }, required: ['plan'] } }
  const call = (name, args, id) => ({ id, name, type: 'function_call', call_id: id, arguments: JSON.stringify(args) })
  const read = (cmd, id) => call('exec_command', { cmd, workdir, login: false }, id)
  let id = 170
  for (const simulated of [false, true]) {
    const { thread, sandbox } = await request(id++, 'thread/start', {
      cwd, modelProvider: 'local_probe', model: 'gpt-5.4', ephemeral: true, sandbox: 'read-only', approvalPolicy: 'never',
      dynamicTools: simulated ? [tracker] : []
    })
    assert.equal(thread.modelProvider, 'local_probe')
    assert.equal(sandbox.type, 'readOnly')
    const first = structuredClone(plan)
    first[0].status = 'in_progress'
    const second = structuredClone(plan)
    second[0].status = 'completed'
    second[1].status = 'in_progress'
    script(simulated ? [
      call(tracker.name, { plan: first }, 'start'),
      read("sed -n '/^## Principles$/,/^## Autonomy$/p' skills/poteto-mode/workflow.md", 'principles'),
      call(tracker.name, { plan: second }, 'advance')
    ] : [
      read('node ' + helper + ' figure-it-out', 'checklist'),
      { id: 'plain', type: 'message', role: 'assistant', content: [{ type: 'output_text', text: lines }] }
    ])
    const threadId = thread.id
    await request(id++, 'turn/start', { threadId, input: [
      { type: 'text', text: '$' + name + ' Start a migration checklist.' }, { type: 'skill', name, path }
    ] })
    const updates = []
    let reply
    for (;;) {
      const msg = await nextMessage()
      if (msg.method === 'error') throw Error(JSON.stringify(msg.params))
      if (msg.params?.threadId !== threadId) continue
      const { item, tool, arguments: args } = msg.params
      if (msg.method === 'item/tool/call') {
        assert.equal(tool, tracker.name)
        updates.push(args.plan)
        answer(msg.id, { success: true, contentItems: [{ type: 'inputText', text: 'Recorded' }] })
      }
      if (msg.method === 'item/completed' && item.type === 'agentMessage') reply = item.text
      if (msg.method === 'turn/completed') {
        assert.equal(msg.params.turn.status, 'completed')
        break
      }
    }
    assert.equal(samples[0].tools.some(t => t.name === tracker.name), simulated)
    const results = samples.at(-1).input.filter(m => m.type === 'function_call_output')
    if (simulated) {
      assert.deepEqual(results.map(r => r.call_id), ['start', 'principles', 'advance'])
      assert.match(results[1].output, /Process exited with code 0[\s\S]*## Principles[\s\S]*## Autonomy/)
      assert.deepEqual(updates, [first, second])
    } else {
      assert.deepEqual(updates, [])
      assert.match(results[0].output, /Process exited with code 0/)
      assert.equal(reply, results[0].output.split('\nOutput:\n').at(-1).trim())
      assert.equal(reply.split('\n').length, plan.length)
    }
  }
  console.log('17 Default text checklist verified. Simulated host received two plan updates around a real read.')
}
