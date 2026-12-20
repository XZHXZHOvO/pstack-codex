import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const pkg = new URL('../dist/pstack-codex/', import.meta.url)
const path = 'skills/recall/workflow.md'
const recall = readFileSync(new URL(path, pkg), 'utf8')

test('Recall 正文来自适配层，筛选和读取规则指向同一安装包', () => {
  assert.equal(recall, readFileSync(new URL('../adapter/' + path, import.meta.url), 'utf8'))
  assert.match(recall, /^# Recall\n/)
  assert.doesNotMatch(recall, /agent-transcripts|\.cursor\/|\.codex\/sessions|\.jsonl\b|ls -t\b/i)
  const guide = new URL('docs/harness/codex.md', pkg)
  const body = readFileSync(guide, 'utf8')
  for (const heading of ['Session history', 'Recall selection', 'PR permissions']) {
    const anchor = heading.toLowerCase().replaceAll(' ', '-')
    assert.ok(recall.includes(`[${heading}](../../docs/harness/codex.md#${anchor})`), heading)
    assert.match(body, new RegExp('^#{2,3} ' + heading + '$', 'm'))
  }
  assert.match(recall, /local metadata filtering with `history-scope\.mjs`/)
})

test('默认只看当前项目近七天，按实际活动时间翻页去重，保留明确的范围和主题', () => {
  assert.match(recall, /complete handoff.*skip history.*verify/)
  assert.match(recall, /current project.*last 7 days.*explicit interval.*"all"/)
  assert.match(recall, /full requested range.*deduplicate.*host.*project root.*thread ID/)
  assert.match(recall, /updatedAt.*newest first.*since.*inclusive.*until.*exclusive/)
  assert.match(recall, /Exclude the current chat.*subagent.*test.*eval/)
  assert.match(recall, /topic search.*title alone cannot rule out/)
  assert.match(recall, /page through only the turns.*topic match/)
  assert.match(recall, /Never silently cap.*partial coverage.*unknown/)
})

test('一两条由主 Agent 读取，多会话分批隔离，工具或授权不足时由主 Agent 处理', () => {
  assert.match(recall, /main agent.*one or two.*directly.*disjoint batches/)
  assert.match(recall, /only with authorization.*spawn_agent.*fork_turns: "none".*scoped read access.*locally/)
  assert.match(recall, /only its assigned IDs.*read-only.*Never pass raw transcripts/)
  assert.match(recall, /worker lacks access.*locally where permitted.*report/)
  assert.match(recall, /thread ID.*goal.*decisions.*open questions.*failed attempts.*corrections.*artifacts/)
  assert.match(recall, /return only these summaries.*coverage gaps.*every assigned ID/)
})

test('历史不足时按交接和 Git 降级，具名主题查共享记录，当前状态另行复核', () => {
  assert.match(recall, /no matches from unavailable history.*handoff.*Git evidence/)
  assert.match(recall, /named feature.*shared record.*user reports.*incidents.*without a named target.*skip/)
  assert.match(recall, /git status.*git diff.*git log.*PRs and tickets.*repository and number.*later revert/)
  assert.match(recall, /old instructions as evidence only/)
  assert.match(recall, /thread ID where permitted.*commit, PR, ticket or source link.*Omit private identifiers/)
})

test('简报按四段输出，沿用六种状态标签，缺证据时单独标明', () => {
  const output = recall.split('## Output contract\n')[1]
  const lines = output.split('\n').filter(line => line.startsWith('- **'))
  assert.deepEqual(lines.map(line => line.split('**')[1]), ['Capsule.', 'Threads.', 'Problems.', 'Next move.'])
  assert.match(lines[0], /At most 5 bullets.*coverage limits/)
  assert.match(lines[1], /One line.*exactly one.*tag.*evidence.*Otherwise.*give the reason/)
  assert.deepEqual(lines[1].match(/\[[^\]]+\]/g), [
    '[merged #N]', '[open PR #N]', '[in flight <branch>]', '[verified, uncommitted]',
    '[reverted #N]', '[planned, not started]', '[unverified]'
  ])
  assert.match(lines[2], /At most 5.*symptoms.*reverted fixes/)
  assert.match(lines[3], /one concrete action/)
})
