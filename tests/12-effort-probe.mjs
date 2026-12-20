// 读取子请求和 turn_context 的生效值。模型及档位是隔离环境中的测试输入。
import assert from 'node:assert/strict'
import { childRequest } from './child-request.mjs'
import { startProbe } from './dispatch-fixture.mjs'

const probe = await startProbe()
try {
  for (const [fields, expected] of [
    [{}, 'medium'],
    [{ reasoning_effort: 'low' }, 'low'],
    [{ reasoning_effort: 'high' }, 'high'],
    [{ model: 'gpt-5.6-sol' }, 'low']
  ]) {
    const prompt = 'Start a worker with these explicit overrides only: ' + JSON.stringify(fields)
    const { initial, request, child, turn } = await childRequest(probe, 'worker', prompt, fields)
    assert.equal(initial.model, 'gpt-5.5')
    assert.equal(initial.reasoning.effort, 'medium')
    assert.equal(request.model, fields.model ?? initial.model)
    assert.equal(request.reasoning.effort, expected)
    assert.equal(turn.effort, request.reasoning.effort)
    console.log('12', request.model, 'requested=' + (fields.reasoning_effort ?? 'omitted'),
      'request=' + request.reasoning.effort, 'turn=' + turn.effort, 'child=' + child)
  }
  await childRequest(probe, 'unsupported', 'Try max reasoning effort for a worker on the parent model.',
    { reasoning_effort: 'max' }, /Reasoning effort .max. is not supported for model .gpt-5\.5./)
  console.log('12 max on gpt-5.5 rejected before any child request')
} finally {
  probe.cleanup()
}
