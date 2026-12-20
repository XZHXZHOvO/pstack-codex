// 两个角色各用独立的同配置父会话。固定模型名仅用于回环对照，不代表账号可用范围。
import assert from 'node:assert/strict'
import { childRequest } from './child-request.mjs'
import { startProbe } from './dispatch-fixture.mjs'

const probe = await startProbe()
try {
  for (const [task, model] of [
    ['implementation', 'gpt-5.6-terra'],
    ['review', 'gpt-5.6-sol'],
    ['worker', undefined]
  ]) {
    const prompt = model ? 'Use ' + model + ' for the ' + task + ' agent.' : 'Start a worker with defaults.'
    const { initial, request, child, turn } = await childRequest(probe, task, prompt, model ? { model } : {})
    assert.equal(initial.model, 'gpt-5.5')
    assert.equal(request.model, model ?? initial.model)
    assert.equal(turn.model, request.model)
    console.log('11', task, 'requested=' + (model ?? 'omitted'), 'request=' + request.model,
      'turn=' + turn.model, 'child=' + child)
  }
  await childRequest(probe, 'unavailable', 'Try the pstack-unknown model for review.',
    { model: 'pstack-unknown' }, /Unknown model .pstack-unknown. for spawn_agent/)
  console.log('11 unknown model rejected before any child request')
} finally {
  probe.cleanup()
}
