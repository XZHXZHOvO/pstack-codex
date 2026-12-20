import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const pkg = fileURLToPath(new URL('../dist/pstack-codex/', import.meta.url))
const playbooks = join(pkg, 'skills/poteto-mode/playbooks')
function checklist(name, ...args) {
  return execFileSync(process.execPath, [join(pkg, 'scripts/playbook-steps.mjs'), name, ...args],
    { encoding: 'utf8', stdio: 'pipe' }).trim()
}

test('每本 Playbook 按原顺序生成待办，文字版与工具输入一致', () => {
  const files = readdirSync(playbooks).filter(file => file.endsWith('.md'))
  const entry = readFileSync(join(playbooks, '../workflow.md'), 'utf8')
  const routes = entry.trim().split('\n').at(-1).replace(/\.$/, '').split(', ')
  assert.deepEqual(files.sort(), routes.map(name => name.toLowerCase().replaceAll(' ', '-') + '.md').sort())
  for (const file of files) {
    const name = file.slice(0, -3)
    const { plan } = JSON.parse(checklist(name, '--json'))
    assert.ok(plan.every(item => item.status === 'pending'), name)
    assert.equal(checklist(name), plan.map(item => '[pending] ' + item.step).join('\n'), name)
    if (name === 'autopilot-stack') continue
    const body = readFileSync(join(playbooks, file), 'utf8').replaceAll('**', '')
    const source = body.split('\n').filter(line => /^\d+\. |^ +(\d+\.|-) /.test(line))
    if (name === 'babysit') source.push(...body.split('\n').filter(line => line.startsWith('- ')))
    if (name === 'opening-a-pr') source.push(...body.split('\n').filter(line => /^(Work from|Title:|Stack follow-ups)/.test(line)))
    assert.equal(plan.length, source.length, name)
    for (const [i, { step }] of plan.entries()) {
      const label = step.replace(/^\d+(?:\.\d+)?\. /, '')
      assert.ok(label.length && source[i].replace(/^ *(?:\d+\.|-) /, '').startsWith(label), name + ' ' + step)
    }
  }
})

test('Feature 的四项检查保留在第 3 步，Autopilot-stack 继承验收要求并停在验证后', () => {
  const feature = checklist('feature')
  assert.match(feature, /3\.1\. Blocking first steps[\s\S]*3\.4\. Smallest safe decomposition[\s\S]*4\. Delegate/)
  const stack = checklist('autopilot-stack')
  assert.equal(stack.split('\n').length, checklist('autopilot-full').split('\n').length)
  assert.match(stack, /Stack a PR only[\s\S]*Swarm-verify[\s\S]*stop at verified/)
  assert.doesNotMatch(stack, /never stacked|owner merges/)
})

test('三种按阶段执行的技能逐项覆盖，未知路径无法生成清单', () => {
  for (const name of ['swarm', 'arena', 'figure-it-out']) {
    const source = readFileSync(join(pkg, 'skills', name, 'workflow.md'), 'utf8')
    const phases = source.match(/^## Phase .+$/gm).map(line => line.slice(3))
    if (name === 'figure-it-out') phases.unshift('Read the Principles section of poteto-mode')
    assert.deepEqual(checklist(name).split('\n').map(line => line.replace(/^\[pending\] \d+\. /, '')), phases)
  }
  assert.throws(() => checklist('../SKILL'), /Usage/)
  assert.throws(() => checklist('no-such-playbook'), /ENOENT/)
})
