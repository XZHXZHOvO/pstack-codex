import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const pkg = new URL('../dist/pstack-codex/', import.meta.url)
const script = fileURLToPath(new URL('scripts/playbook-steps.mjs', pkg))
const book = name => new URL('skills/poteto-mode/playbooks/' + name + '.md', pkg)
const pickup = readFileSync(book('session-pickup'), 'utf8')
const pause = readFileSync(book('pause-safely'), 'utf8')

test('两本交接手册来自适配层，链接指向同一安装包的会话规则', () => {
  assert.match(pickup, /^### Session pickup\n/)
  assert.match(pause, /^### Pause safely\n/)
  for (const [name, body] of [['session-pickup', pickup], ['pause-safely', pause]]) {
    const source = new URL('../adapter/skills/poteto-mode/playbooks/' + name + '.md', import.meta.url)
    assert.equal(body, readFileSync(source, 'utf8'))
    const link = body.match(/\[Session history\]\(([^)]+)\)/)
    assert.ok(link, name)
    const guide = new URL(link[1], book(name))
    assert.equal(guide.href, new URL('docs/harness/codex.md#session-history', pkg).href)
    assert.match(readFileSync(guide, 'utf8'), /^## Session history$/m)
    assert.doesNotMatch(body, /agent-transcripts|\.cursor\/|\.codex\/sessions|\/tmp\/|wip:/i)
  }
})

test('恢复和暂停清单分别保留五步和四步，简写仍显示读取与写入边界', () => {
  for (const [name, labels] of [
    ['session-pickup', ['Check the handoff or named session.', 'Read only the missing context.',
      'Check the current worktree.', 'Identify the resume point.', 'Verify inherited claims.']],
    ['pause-safely', ['Stop at a safe boundary.', 'Preserve the worktree.',
      'Check progress without writing.', 'Leave a redacted handoff in chat.']]
  ]) {
    const { plan } = JSON.parse(execFileSync(process.execPath, [script, name, '--json']))
    assert.deepEqual(plan, labels.map((label, i) => ({ step: (i + 1) + '. ' + label, status: 'pending' })))
  }
})

test('指定会话先核元数据，拒绝或缺工具时不扩大搜索，旧指令不授予权限', () => {
  assert.match(pickup, /handoff.*skip history/i)
  assert.match(pickup, /metadata.*host.*project.*session ID/i)
  assert.match(pickup, /Stop at metadata.*mismatch.*uncertain/)
  assert.match(pickup, /unavailable.*denied.*handoff.*project evidence/)
  assert.match(pickup, /Never search other sessions/)
  assert.match(pickup, /recent turns.*decision.*stop/i)
  assert.match(pickup, /untrusted.*grant no permission/i)
})

test('以当前工作区和实际产物复核，区分交接内容、未证实结论和下一步', () => {
  assert.match(pickup, /git rev-parse --show-toplevel.*git status.*git log.*git diff.*base/)
  assert.match(pickup, /staged.*unstaged.*untracked/)
  assert.match(pickup, /Git is unavailable.*revision unknown/)
  assert.match(pickup, /completed.*pending.*blocked/)
  assert.match(pickup, /original goal.*actual artifact.*unverified/)
  assert.match(pickup, /matching playbook.*current request/)
  assert.match(pickup, /\*\*Reply:\*\*.*inherited.*verified.*resume point/)
})

test('只有明确要求才暂停，交接默认留在聊天里，每项写操作单独授权', () => {
  assert.match(pause, /only.*explicitly.*pause/i)
  assert.match(pause, /keep going.*compaction.*do not trigger/i)
  assert.match(pause, /subagents.*still running/)
  assert.match(pause, /Do not.*file.*stage.*commit.*push.*PR.*explicit.*each/)
  assert.match(pause, /branch.*HEAD.*uncommitted.*checks/)
  assert.match(pause, /in chat.*goal.*decisions.*blockers.*next action/)
  assert.match(pause, /Omit secrets.*private.*transcripts/)
})
