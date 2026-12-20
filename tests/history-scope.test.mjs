import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const pkg = new URL('../dist/pstack-codex/', import.meta.url)
const guide = readFileSync(new URL('docs/harness/25-selection.md', pkg), 'utf8')
const helper = fileURLToPath(new URL('scripts/history-scope.mjs', pkg))
const example = JSON.parse(guide.split('### Recall selection')[1].split('```json\n')[1].split('\n```')[0])
const { since, until, threads: [candidate] } = example
const run = input => spawnSync(process.execPath, [helper], { input, encoding: 'utf8', timeout: 5000 })
function select(...threads) {
  const result = run(JSON.stringify({ ...example, threads }))
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
  return JSON.parse(result.stdout)
}

test('运行插件中实际示例，按主机和完整项目隔离，不输出预览或其他会话', () => {
  assert.deepEqual(select(candidate), { ids: ['prior'], unverified: 0 })
  const other = (id, patch) => ({ ...candidate, id, preview: 'PRIVATE', ...patch })
  assert.deepEqual(select(other('ok', {}), other('now', {}), other('sibling', { root: '/work/demo-copy' }),
    other('child', { root: '/work/demo/child' }), other('server', { hostId: 'elsewhere' }),
    ...['test', 'eval', 'subagent'].map(kind => other(kind, { kind }))), { ids: ['ok'], unverified: 0 })
})

test('分页去重取最新活动，时间区间左闭右开，结果降序排列', () => {
  const row = (id, updatedAt) => ({ ...candidate, id, updatedAt })
  assert.deepEqual(select(row('a', since), row('b', since + 1), row('c', since - 1),
    row('d', until), row('b', until - 1), row('a', since - 1), row('d', since + 3)),
    { ids: ['b', 'a'], unverified: 0 })
})

test('缺少证据的候选和同一主机下身份冲突的线程均不可读', () => {
  const missing = Object.keys(candidate).map((field, i) => ({ ...candidate, id: 'id-' + i, [field]: undefined }))
  assert.deepEqual(select(...missing, candidate, { ...candidate, root: '/unrelated' }),
    { ids: [], unverified: missing.length + 1 })
  assert.deepEqual(select({ ...candidate, root: '/other/../work/demo' }), { ids: [], unverified: 1 })
})

test('身份或范围无效时拒绝执行，错误消息不回显私密内容', () => {
  for (const raw of ['PRIVATE', 'null', ...[{ hostId: '' }, { currentId: undefined }, { until: since },
    { root: './demo' }, { since: 'yesterday' }, { threads: null }].map(p => JSON.stringify({ ...example, ...p }))]) {
    const result = run(raw)
    assert.notEqual(result.status, 0)
    assert.equal(result.stdout, '')
    assert.doesNotMatch(result.stderr, /PRIVATE|\/work\/demo/)
  }
})
