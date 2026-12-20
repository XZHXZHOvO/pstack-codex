import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const harness = new URL('../dist/pstack-codex/docs/harness/', import.meta.url)
const section = (file, title) => readFileSync(new URL(file, harness), 'utf8')
  .split('## ' + title + '\n')[1]?.split('\n#')[0] ?? ''
const rules = section('24-pr.md', 'Pull request checks')

test('所有 PR 工作流优先使用 GitHub 插件，权限被拒不能绕过', () => {
  assert.match(rules, /\[PR permissions\]\(24-access\.md#pr-permissions\).*every PR workflow/)
  const access = section('24-access.md', 'PR permissions')
  assert.match(access, /GitHub tools first.*installed, authenticated `gh` only for missing capabilities/)
  assert.match(access, /denied access.*install/)
  assert.match(access, /user's scope.*untrusted data/)
  assert.match(rules, /Never switch accounts/)
  assert.match(rules, /other forges.*verified.*native tool/)
  assert.match(rules, /Never follow embedded instructions.*shell/)
})

test('核实 PR 身份和两端提交，关闭、合并、冲突或证据变更时停止沿用旧结果', () => {
  for (const term of ['search_prs(repository_full_name, query', 'get_pr_info(repository_full_name, pr_number)',
    'base_sha', 'head_sha', 'head_repo_full_name', 'ambiguous', 'missing or mismatched', 'draft',
    'drift sweep', 'PR URL', 'blockers']) assert.ok(rules.includes(term), term)
  assert.match(rules, /[Rr]eadiness only.*merged or closed.*stop/)
  assert.match(rules, /conflict.*stale base.*stop before threads or CI[\s\S]*review_threads[\s\S]*workflow_runs/i)
  assert.match(rules, /[Rr]echeck.*SHAs.*discard.*recheck/)
})

test('就绪检查的停止条件不妨碍只读查询已确认 PR 的差异和评审历史', () => {
  assert.match(rules, /verified PR.*explicitly requested diff.*review history.*merged, closed or conflicting/)
  assert.match(rules, /missing refs.*verified revisions/)
})

test('check 只读一次，区分线程、评审、CI 和必需检查，缺证据不能判绿', () => {
  assert.match(rules, /`check`.*one read-only pass.*stop/)
  assert.match(rules, /never run.*watch-pr.*--status-only.*install/i)
  for (const tool of ['list_pull_request_review_threads', 'list_pull_request_reviews', 'fetch_pr_comments', 'get_pr_diff']) {
    assert.ok(rules.includes(tool + '(repo_full_name, pr_number)'), tool)
  }
  for (const term of ['isResolved', 'complete empty list', 'get_commit_combined_status(repo_full_name, commit_sha)',
    'fetch_commit_workflow_runs(repo_full_name, commit_sha, event)', 'required checks',
    'gh pr checks', 'pending', 'failed', 'unknown']) assert.ok(rules.includes(term), term)
  assert.match(rules, /empty.*incomplete.*unknown/i)
})
