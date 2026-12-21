import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const pkg = new URL('../dist/pstack-codex/', import.meta.url)
const read = path => readFileSync(new URL(path, pkg), 'utf8')
const section = (file, heading) => read('docs/harness/' + file).split(heading + '\n')[1].split('\n#')[0]

test('Cron 只处理明确指定的独立项目任务，每次从已初始化的目标项目重新进入', () => {
  const cron = section('23-cron.md', '### Standalone project runs')
  for (const term of ['kind: "cron"', 'explicitly requests', 'list_projects', 'projectId',
    'executionEnvironment', 'absolute project root', '$pstack:', '--ready', 'new chat',
    'stop condition', 'previous run', 'current chat']) assert.ok(cron.includes(term), term)
  const doc = read('docs/guide/06-verify-and-ship.md')
  assert.match(doc, /codex\.md#standalone-project-runs/)
  assert.match(doc, /\$pstack:poteto-mode maintain-verification-skill/)
  assert.doesNotMatch(doc, /Run this at least once a day/)
})

test('定时任务只由主 Agent 按明确请求安排，去重、验证和停止均限定目标', () => {
  const rules = section('23-automation.md', '## Scheduled tasks')
  for (const term of ['main agent', "user's explicit request", 'automation_update', 'time zone',
    'check existing schedules', 'Reuse an exact match', 'before retrying', 'A draft is pending',
    'without recursive scheduling', 'pause only the matching schedule', 'verify its status',
    'may still run', 'unavailable']) assert.ok(rules.includes(term), term)
  assert.doesNotMatch(read('skills/setup-pstack/SKILL.md'), /automation_update|\bheartbeat\b|\bcron\b/i)
  assert.equal(existsSync(new URL('automations/', pkg)), false)
})

test('5 个 Playbook 保留退出条件，只对明确授权的定时跟进使用当前会话', () => {
  const books = 'skills/poteto-mode/playbooks/'
  for (const file of readdirSync(new URL(books, pkg))) {
    assert.doesNotMatch(read(books + file), /\/loop\b/, file)
  }
  const body = name => read(books + name + '.md')
  assert.match(body('autonomous-run'), /current chat[\s\S]*heartbeat[\s\S]*exit condition/)
  assert.match(body('autopilot-full'), /hourly heartbeat.*no delegated work is left/)
  assert.match(body('shipping'), /queued-stack.*heartbeat.*COMPLETE/)
  assert.match(body('bug-fix'), /heartbeat.*runtime evidence/)
  assert.match(body('visual-parity'), /diff is zero.*heartbeat/)
  const heartbeat = section('23-heartbeat.md', '### Current chat')
  for (const term of ['kind: "heartbeat"', 'current thread', 'stop condition', 'already met',
    'no schedule', 'standalone']) assert.ok(heartbeat.includes(term), term)
  for (const path of ['docs/guide/07-overnight.md', 'docs/guide/10-recipes-and-pitfalls.md',
    'skills/poteto-help/references/recipes.md', 'skills/poteto-help/references/prompting.md']) {
    assert.doesNotMatch(read(path), /\/loop\b|automations\/benny/i, path)
  }
})
