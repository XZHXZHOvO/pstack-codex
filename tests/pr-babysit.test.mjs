import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const pkg = new URL('../dist/pstack-codex/', import.meta.url)
const script = fileURLToPath(new URL('scripts/pr-babysit.mjs', pkg))
const head = 'a'.repeat(40)
const stale = 'b'.repeat(40)
const clean = {
  state: 'open', gate: 'clear', base: 'current', head, evidenceHead: head,
  threadsComplete: true, unresolved: 0, checksComplete: true, checks: [{ head, result: 'passed' }]
}
function run(input, ...args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', input, timeout: 5000 })
}
function expect(snapshot, status, next = 'report', mode = 'drive') {
  const result = run(JSON.stringify(snapshot), ...(mode ? [mode] : []))
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout), { mode: mode || 'check', status, next })
}

test('默认 check 只报告一次，显式 check 也不触发处置、重跑或等待', () => {
  expect(clean, 'ready', 'report', '')
  expect({ ...clean, unresolved: 1 }, 'threads', 'report', '')
  for (const result of ['pending', 'failed', 'flake']) {
    expect({ ...clean, checks: [{ head, result, reruns: 0 }] }, result, 'report', 'check')
  }
})

test('drive 先停在冲突或落后分支，再看线程，然后看 CI。threads-only 不进入 CI', () => {
  const blocked = { ...clean, unresolved: 1, checks: [{ head, result: 'failed' }] }
  for (const base of ['conflict', 'behind']) expect({ ...blocked, base }, base)
  expect(blocked, 'threads', 'triage')
  expect({ ...blocked, unresolved: 0 }, 'failed', 'diagnose')
  expect(blocked, 'threads', 'triage', 'threads-only')
  expect({ ...blocked, unresolved: 0 }, 'threads-clear', 'report', 'threads-only')
  expect({ ...clean, checksComplete: false, checks: undefined }, 'threads-clear', 'report', 'threads-only')
})

test('只有完整且同一提交的证据可以判绿，未完成、空、截断或格式异常时保留缺口', () => {
  expect(clean, 'ready')
  expect({ ...clean, evidenceHead: stale }, 'stale-head')
  expect({ ...clean, checks: [...clean.checks, { head: stale, result: 'passed' }] }, 'stale-head')
  expect({ ...clean, checks: [...clean.checks, { head, result: 'pending' }] }, 'pending', 'wait')
  for (const key of Object.keys(clean)) expect({ ...clean, [key]: undefined }, 'unknown')
  for (const patch of [
    { head: 'x', evidenceHead: 'x', checks: [{ head: 'x', result: 'passed' }] },
    { threadsComplete: false }, { unresolved: -1 }, { unresolved: '0' }, { base: 'unknown' },
    { checksComplete: false }, { checks: [] }, { checks: [null] }, { checks: [{ result: 'passed' }] },
    { checks: [{ head, result: 'action_required' }] },
    { checks: [{ head, result: 'skipped' }] }, { checks: [{ head, result: 'cancelled' }] }
  ]) expect({ ...clean, ...patch }, 'unknown')
})

test('仅已证实的偶发故障可核对一次重跑授权，次数未知或耗尽时停下', () => {
  const flake = reruns => ({ ...clean, checks: [{ head, result: 'flake', reruns }] })
  expect(flake(0), 'flake', 'check-authorization')
  expect(flake(1), 'retry-exhausted')
  for (const count of [undefined, '0', -1]) expect(flake(count), 'unknown')
  expect({ ...clean, checks: [...flake(0).checks, { head, result: 'failed' }] }, 'failed', 'diagnose')
})

test('合并、关闭、人工处理、权限和时间边界均停止，非法命令不输出操作建议', () => {
  for (const state of ['closed', 'merged']) expect({ state }, state)
  for (const gate of ['denied', 'human', 'draft', 'approval', 'changes-requested', 'deadline', 'cancelled']) {
    expect({ ...clean, gate, unresolved: 1 }, gate)
  }
  for (const result of [run('{'), run(JSON.stringify(clean), 'merge'), run('{}', 'drive', 'extra')]) {
    assert.notEqual(result.status, 0)
    assert.equal(result.stdout, '')
  }
})

test('Babysit 的离线示例可运行，操作与计划都需要授权', () => {
  const body = readFileSync(new URL('skills/poteto-mode/playbooks/babysit.md', pkg), 'utf8')
  const example = body.match(/pr-babysit\.mjs" drive <<'JSON'\n([\s\S]*?)\nJSON/)[1]
  expect(JSON.parse(example), 'pending', 'wait')
  for (const term of ['GitHub plugin first', 'Never merge', 'watch-pr', 'explicit user authorization',
    'reply_to_review_comment', 'resolve_review_thread', 'rerun_workflow_job', 'drift sweep',
    'bugbot-triage.md', 'heartbeat', '#current-chat']) assert.ok(body.includes(term), term)
})
