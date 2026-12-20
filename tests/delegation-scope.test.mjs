import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const harness = new URL('../dist/pstack-codex/docs/harness/', import.meta.url)
const read = file => readFileSync(new URL(file, harness), 'utf8')
const index = read('codex.md')
const delegation = read('05-delegation.md')
const scope = read('14-rule-scope.md')

test('派发前的索引指令和派发模块都要求读取同一份规则范围说明', () => {
  const title = scope.match(/^## (.+)$/m)[1]
  const before = index.match(/^- Before spawning → ([^.\n]+)/m)?.[1] ?? ''
  for (const step of ['Delegation', title]) assert.ok(before.includes(step), step)
  assert.ok(index.includes(`## ${title}\n\n[Read](14-rule-scope.md)`))
  const link = delegation.match(/Before .*?`spawn_agent`.*?read \[[^\]]+\]\(([^)]+)\)/i)
  assert.equal(link?.[1], '14-rule-scope.md#' + title.toLowerCase().replaceAll(' ', '-'))
})

test('按目标目录和每条允许路径核对规则，保留兼容的父级约束', () => {
  assert.match(scope, /project root.*working directory.*each allowed path/i)
  assert.match(scope, /AGENTS\.override\.md` replaces .*?`AGENTS\.md`/)
  assert.match(scope, /closest rule.*compatible parent rules/i)
  assert.match(scope, /sibling directories.*other repositories do not apply/i)
})

test('每份独立简报交接目录、路径约束和冲突裁决，并要求子任务复核', () => {
  const brief = delegation.split('### Send a standalone brief')[1].split('###')[0]
  assert.match(brief, /absolute working directory/i)
  assert.match(brief, /applicable constraints.*path/i)
  assert.match(brief, /scope.*conflict/i)
  assert.match(brief, /child.*verify.*working directory.*rules/i)
})
