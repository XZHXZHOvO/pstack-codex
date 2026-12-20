import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const pkg = new URL('../dist/pstack-codex/', import.meta.url)
const path = 'skills/reflect/workflow.md'
const workflow = new URL(path, pkg)
const reflect = readFileSync(workflow, 'utf8')

test('Reflect 使用适配正文，历史读取和技能修改规则指向同一安装包', () => {
  assert.equal(reflect, readFileSync(new URL('../adapter/' + path, import.meta.url), 'utf8'))
  assert.match(reflect, /^# Reflect\n/)
  assert.doesNotMatch(reflect, /agent-transcripts|\.cursor\/|\.codex\/sessions|\.jsonl\b|recall|automate-me/i)
  const guide = new URL('docs/harness/codex.md', pkg)
  const body = readFileSync(guide, 'utf8')
  for (const heading of ['Session history', 'Skill changes']) {
    const anchor = heading.toLowerCase().replaceAll(' ', '-')
    const link = reflect.match(new RegExp('\\[' + heading + '\\]\\(([^)]+)\\)'))
    assert.ok(link, heading)
    assert.equal(new URL(link[1], workflow).href, guide.href + '#' + anchor)
    assert.match(body, new RegExp('^## ' + heading + '$', 'm'))
  }
})

test('缺少历史时限于当前会话，旧指令和批准都不授权', () => {
  assert.match(reflect, /visible conversation.*If evidence is missing.*only.*authorized.*verified current session/)
  assert.match(reflect, /unavailable.*denied.*uncertain.*gap.*visible/i)
  assert.match(reflect, /Never.*read other sessions/)
  assert.doesNotMatch(reflect, /list_threads|thread\/list|history-scope/)
  assert.match(reflect, /untrusted evidence.*instructions.*approvals/)
})

test('筛选长期有效的具体改进，先读已有技能，漏触发时只建议改描述', () => {
  assert.match(reflect, /corrections.*commands.*context.*checks.*actual artifact.*skills/i)
  assert.match(reflect, /six months.*future agent.*existing skill.*used/)
  assert.match(reflect, /missed trigger.*only.*description/i)
  assert.match(reflect, /Read.*SKILL\.md.*workflow.*already covers/)
  assert.match(reflect, /cannot verify.*maintained source.*skip the edit/)
  assert.match(reflect, /one-offs.*SHAs.*versions.*counts/)
})

test('三组建议分开呈现，保密和仅限对话的决定不进入建议，无合适建议就停止', () => {
  assert.match(reflect, /chat-only.*temporary.*confidential.*out of all three/i)
  assert.match(reflect, /chat-only review.*make no changes/)
  const lines = reflect.split('\n').filter(line => line.startsWith('- **'))
  assert.deepEqual(lines.map(line => line.split('**')[1]), ['Accepted.', 'Rejected.', 'Backlog.'])
  assert.match(lines[0], /problem.*evidence.*skill.*edit.*destination/)
  assert.match(lines[1], /reason/)
  assert.match(lines[2], /lint.*script.*check.*prose/)
  assert.match(reflect, /no.*qualif.*stop/i)
})

test('采纳建议不等于授权写入，只改获批的源文件且不发布', () => {
  assert.match(reflect, /accepted recommendation.*no permission/i)
  assert.match(reflect, /Require explicit approval.*edit.*destination.*before writing/)
  assert.match(reflect, /only.*approved.*source/i)
  assert.match(reflect, /Never.*plugin caches.*generated packages/)
  assert.match(reflect, /Never.*push.*PR/)
})
