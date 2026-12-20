import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const pkg = new URL('../dist/pstack-codex/', import.meta.url)
const path = 'skills/automate-me/workflow.md'
const workflow = readFileSync(new URL(path, pkg), 'utf8')

test('Automate me 使用包内的历史、筛选、提问和写入规则，无需启动其他历史技能', () => {
  assert.equal(workflow, readFileSync(new URL('../adapter/' + path, import.meta.url), 'utf8'))
  assert.match(workflow, /^# Automate me\n/)
  assert.doesNotMatch(workflow, /create-skill|disable-model-invocation|\.cursor\/|agent-transcripts|\.codex\/sessions|\.jsonl\b|\.\.\/(?:recall|reflect)\//i)
  const guide = readFileSync(new URL('docs/harness/codex.md', pkg), 'utf8')
  for (const title of ['Session history', 'Recall selection', 'User questions', 'Skill changes']) {
    const anchor = title.toLowerCase().replaceAll(' ', '-')
    assert.ok(workflow.includes(`[${title}](../../docs/harness/codex.md#${anchor})`), title)
    assert.match(guide, new RegExp('^#{2,3} ' + title + '$', 'm'))
  }
})

test('执行工作流中的名称校验，覆盖路径穿越、非法字符和长度边界', () => {
  const pattern = workflow.match(/`(\^[^`\n]+\$)`/)
  assert.ok(pattern)
  const valid = new RegExp(pattern[1])
  for (const handle of ['jay', 'jay-2', 'a'.repeat(58)]) assert.ok(valid.test(handle + '-mode'))
  for (const handle of ['', 'A', 'a--b', '-jay', 'jay-', '..', '../jay', 'a/b', 'a\\b', 'a b', 'a'.repeat(59)]) {
    assert.ok(!valid.test(handle + '-mode'), handle)
  }
  assert.ok(!valid.test('jay'))
  assert.match(workflow, /\.agents\/skills\/<handle>-mode\/SKILL\.md/)
  assert.match(workflow, /user-level.*only.*explicit/i)
  assert.match(workflow, /symlink.*plugin cache/i)
  assert.match(workflow, /preserve unrelated edits.*every rule/i)
  assert.match(workflow, /links.*outside the project/i)
})

test('限定项目和时间，更新从上次可核实的修改开始，缺失历史时仍可访谈', () => {
  assert.match(workflow, /only the requested project/i)
  assert.match(workflow, /last 4 weeks/)
  assert.match(workflow, /git log -1 --format=%cI -- <path>.*unknown/)
  assert.match(workflow, /history-scope\.mjs.*metadata/)
  assert.match(workflow, /unavailable.*denied.*examples.*questions/i)
  assert.match(workflow, /old instructions.*no authority/i)
})

test('只把有独立证据的习惯提交确认，冲突和单次要求不能变成默认偏好', () => {
  assert.match(workflow, /two independent.*different chats/i)
  assert.match(workflow, /forks.*count once/i)
  assert.match(workflow, /redacted paraphrase.*date.*each independent example/)
  assert.match(workflow, /one-off.*generalize/i)
  assert.match(workflow, /conflict.*keep.*unchanged/i)
  assert.match(workflow, /one or two.*questions/i)
  assert.match(workflow, /chat.*multiple selections/)
  assert.match(workflow, /unconfirmed inferences out of the draft/)
  assert.match(workflow, /secrets.*thread IDs.*skill/)
})

test('草稿按 Codex 作者规则生成，默认自动选择，只有显式调用要求使用独立策略', () => {
  assert.match(workflow, /skill-creator.*unavailable.*draft in chat/)
  assert.match(workflow, /\.\.\/unslop\/SKILL\.md/)
  const example = workflow.match(/```markdown\n---\nname: ([^\n]+)\ndescription: (.+)\n---\n([\s\S]+?)\n```/)
  assert.ok(example)
  assert.ok(JSON.parse(example[2]).includes('$' + example[1]))
  assert.match(example[3], /test command/i)
  assert.match(workflow, /automatic selection.*default/i)
  assert.match(workflow, /only.*explicit-only.*agents\/openai\.yaml/i)
  assert.match(workflow, /```yaml\npolicy:\n  allow_implicit_invocation: false\n```/)
  assert.match(workflow, /preserve.*invocation policy/i)
})

test('预览后按明确授权写入，保护已有内容，说明撤销方式，禁止自动发布', () => {
  assert.match(workflow, /preview.*destination.*draft.*diff/i)
  assert.match(workflow, /write only.*explicit approval/i)
  assert.match(workflow, /preference alone grants no write access/)
  assert.match(workflow, /recheck.*changed.*stop/i)
  assert.match(workflow, /validate.*undo/i)
  assert.match(workflow, /never.*commit.*push.*PR/i)
})
