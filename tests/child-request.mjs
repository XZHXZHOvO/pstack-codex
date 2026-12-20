// 单发或拒绝。保留 CLI 真正发出的请求和对应子线程记录，避免只核对发给工具的参数。
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { call, inbox, reply } from './dispatch-fixture.mjs'

export async function childRequest(probe, task, prompt, overrides = {}, rejection) {
  const { run, rollout, pkg, projects } = probe
  const message = 'Read ' + join(pkg, 'skills/poteto-mode/worker.md') + ' before anything else.\n' +
    'Report readiness for ' + task + '. Do not edit files.'
  const args = { task_name: task, message, fork_turns: 'none', ...overrides }
  const target = '/root/' + task
  let parent, child, initial, request, spawn, received, waited, output
  const id = await run(projects[1], (headers, body) => {
    const thread = headers['thread-id']
    assert.ok(thread)
    const { input, tools } = body
    if (!parent) {
      parent = thread
      initial = body
      assert.ok(input.some(m => m.role === 'user' && m.content.some(c => c.text === prompt)))
      spawn = tools.find(t => t.name === 'collaboration')?.tools.find(t => t.name === 'spawn_agent')
      assert.ok(spawn, 'Missing collaboration.spawn_agent')
      for (const key of Object.keys(args)) assert.ok(spawn.parameters.properties[key], 'Missing ' + key)
      return call('spawn_agent', args)
    }
    if (thread !== parent) {
      assert.equal(headers['x-openai-subagent'], 'collab_spawn')
      assert.equal(child, undefined)
      assert.equal(rejection, undefined, 'Unexpected child request after invalid override')
      child = thread
      request = body
      assert.deepEqual(inbox(input, '/root', target, 'NEW_TASK'), [message])
      return reply(task + ' ready')
    }
    output = input.find(m => m.type === 'function_call_output' && m.call_id === 'spawn_agent')?.output
    if (rejection) {
      assert.match(output, rejection)
      return reply('Override rejected.')
    }
    assert.equal(JSON.parse(output).task_name, target)
    received = inbox(input, target, '/root', 'FINAL_ANSWER').includes(task + ' ready')
    if (received) return reply('Received.')
    assert.ok(!waited, 'No result from ' + task)
    waited = true
    return call('wait_agent', { timeout_ms: 10000 })
  }, prompt)
  assert.equal(id, parent)
  const calls = rollout(parent).filter(r => r.payload.type === 'function_call' && r.payload.name === 'spawn_agent')
  assert.deepEqual(calls.map(r => JSON.parse(r.payload.arguments)), [args])
  if (rejection) {
    assert.equal(child, undefined)
    assert.match(output, rejection)
    return { initial, spawn, output }
  }
  assert.ok(child && received)
  const records = rollout(child)
  assert.equal(records[0].payload.parent_thread_id, parent)
  assert.equal(records[0].payload.agent_path, target)
  const turn = records.findLast(r => r.type === 'turn_context')?.payload
  assert.ok(turn, 'Missing turn_context for ' + child)
  return { initial, spawn, request, child, turn }
}
