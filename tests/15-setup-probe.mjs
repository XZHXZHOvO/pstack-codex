// 由脚本扮演已获明确授权的调用方。回滚演练仅限该测试创建的临时项目。
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, realpathSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { childRequest } from './child-request.mjs'
import { startProbe } from './dispatch-fixture.mjs'

const probe = await startProbe()
try {
  const { pkg, projects: [, cwd], options } = probe
  const review = { model: 'gpt-5.6-sol', reasoning_effort: 'high' }
  const config = { version: 1, roles: { review } }
  const invoke = (file, ...args) => execFileSync(process.execPath,
    [join(pkg, 'scripts', file + '.mjs'), '--project', cwd, ...args], options)
  const plan = () => JSON.parse(invoke('project-preferences', '--plan'))
  const setup = () => {
    const preview = plan()
    return invoke('project-preferences', '--setup', preview.revision, JSON.stringify(config), preview.update_plan.revision)
  }
  assert.equal(plan().initialized, false)
  const receipts = setup().trim().split('\n')
  assert.equal(receipts.length, 4)
  assert.equal(setup().match(/Unchanged/g).length, 4)
  const actual = JSON.parse(invoke('project-preferences', '--ready'))
  assert.equal(actual.initialized, true)
  assert.equal(actual.update_plan.enabled, true)
  assert.deepEqual(actual.roles.review, review)
  const { request, turn } = await childRequest(probe, 'review',
    'Use gpt-5.6-sol with high effort for this review.', actual.roles.review)
  assert.equal(request.model, review.model)
  assert.equal(turn.effort, review.reasoning_effort)
  assert.equal(request.reasoning.effort, review.reasoning_effort)
  console.log('15 saved + reloaded preference → explicitly requested child', request.model, turn.effort)

  const edited = join(cwd, '.codex/agents/poteto-agent.toml')
  writeFileSync(edited, 'changed\n')
  let removed = 0
  for (const line of receipts) {
    const [, file, hash] = line.match(/^Installed (.+) sha256=([a-f0-9]{64})$/)
    assert.ok(file.startsWith(join(cwd, '.codex') + sep))
    assert.equal(realpathSync(file), file)
    const stat = lstatSync(file)
    if (stat.isFile() && stat.nlink === 1 && createHash('sha256').update(readFileSync(file)).digest('hex') === hash) {
      unlinkSync(file)
      removed++
    }
  }
  assert.equal(removed, 3)
  assert.equal(existsSync(join(cwd, '.codex/config.toml')), false)
  assert.equal(readFileSync(edited, 'utf8'), 'changed\n')
  assert.equal(existsSync(join(cwd, '.codex/pstack.json')), false)
  console.log('15 four files created, four unchanged, three reverted, edited role preserved')
} finally {
  probe.cleanup()
}
