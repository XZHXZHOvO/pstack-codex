import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const pkg = new URL('../dist/pstack-codex/', import.meta.url)
const read = path => readFileSync(new URL(path, pkg), 'utf8')
const guide = read('docs/harness/codex.md')

test('定时任务只由主 Agent 按明确请求安排，去重、验证和停止均限定目标', () => {
  const rules = guide.split('## Scheduled tasks\n')[1].split('\n## ')[0]
  for (const term of ['main agent', "user's explicit request", 'automation_update', 'time zone',
    'check existing schedules', 'Reuse an exact match', 'before retrying', 'A draft is pending',
    'without recursive scheduling', 'pause only the matching schedule', 'verify its status',
    'may still run', 'unavailable']) assert.ok(rules.includes(term), term)
  assert.doesNotMatch(read('skills/setup-pstack/SKILL.md'), /automation_update|\bheartbeat\b|\bcron\b/i)
  assert.equal(existsSync(new URL('automations/', pkg)), false)
})
