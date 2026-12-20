// 需要识别 GPT-6.3 Astra 的 CLI。由测试脚本模拟用户的设置选择与派发请求。
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { childRequest } from './child-request.mjs'
import { startProbe } from './dispatch-fixture.mjs'

const probe = await startProbe()
try {
  const { pkg, projects: [, cwd], options } = probe
  const run = (...args) => execFileSync(process.execPath, [
    join(pkg, 'scripts/project-preferences.mjs'), '--project', cwd, ...args
  ], options).trim()
  const plan = (...args) => JSON.parse(run('--plan', ...args))
  const full = { model: 'gpt-6.3-astra', reasoning_effort: 'xhigh' }
  const first = plan()
  assert.deepEqual(first.roles, { implementation: full, review: full, worker: full })
  assert.equal(first.revision, 'missing')
  async function verify(task, fields) {
    const prompt = 'Start ' + task + ' with ' + fields.model + ' at ' + fields.reasoning_effort + '.'
    const { request, turn } = await childRequest(probe, task, prompt, fields)
    assert.equal(request.model, fields.model)
    assert.equal(turn.model, fields.model)
    assert.equal(request.reasoning.effort, fields.reasoning_effort)
    assert.equal(turn.effort, fields.reasoning_effort)
    console.log(task, turn.model, turn.effort, 'request and turn agree')
  }
  const lower = JSON.stringify({ version: 1, roles: { review: { reasoning_effort: 'high' } } })
  assert.equal(first.initialized, false)
  assert.equal(plan(lower).initialized, false)
  assert.equal(existsSync(join(cwd, '.codex')), false)
  run('--setup', first.revision, '{"version":1,"roles":{}}')
  const ready = () => JSON.parse(run('--ready'))
  assert.equal(ready().initialized, true)
  assert.deepEqual(ready().roles, first.roles)
  for (const [task, fields] of Object.entries(ready().roles)) await verify(task, fields)

  const preview = plan(lower)
  assert.deepEqual(ready().roles, first.roles)
  assert.deepEqual(preview.roles, { ...first.roles, review: { ...full, reasoning_effort: 'high' } })
  assert.match(run('--apply', preview.revision, lower), /^Updated /)
  const saved = ready()
  assert.deepEqual(saved.roles, preview.roles)
  await verify('review', saved.roles.review)
  const lighter = JSON.stringify({ version: 1, roles: { review: { model: 'gpt-6.1-sol' } } })
  const edit = plan(lighter)
  const receipt = run('--apply', edit.revision, lighter)
  assert.deepEqual(plan().roles, { ...first.roles, review: { model: 'gpt-6.1-sol', reasoning_effort: 'high' } })
  await verify('review', ready().roles.review)
  run('--restore', receipt.match(/sha256=([a-f0-9]{64})/)[1], receipt.match(/^Previous (.+)$/m)[1])
  assert.deepEqual(plan(), saved)
  console.log('Setup preview, selective edits and restore verified')
} finally {
  probe.cleanup()
}
