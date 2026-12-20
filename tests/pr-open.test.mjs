import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const pkg = new URL('../dist/pstack-codex/', import.meta.url)
const path = 'skills/poteto-mode/playbooks/opening-a-pr.md'
const book = new URL(path, pkg)
const body = readFileSync(book, 'utf8')
const [heading, intro, work, title, open] = body.trim().split('\n\n')

test('安装包保留 Opening a PR 的三个完整待办，deslop 链接指向同包外部检查', () => {
  assert.equal(body, readFileSync(new URL('../adapter/' + path, import.meta.url), 'utf8'))
  assert.equal(heading, '### Opening a PR')
  const script = fileURLToPath(new URL('scripts/playbook-steps.mjs', pkg))
  const { plan } = JSON.parse(execFileSync(process.execPath, [script, 'opening-a-pr', '--json']))
  assert.deepEqual(plan.map(item => item.step), [work, title, open].map((p, i) => (i + 1) + '. ' + p.split('\n')[0]))
  assert.match(work, /^Work from .*worktree.*trunk.*deslop.*small.*commits/s)
  const guide = new URL(work.match(/\[External workflow checks\]\(([^)]+)\)/)[1], book)
  assert.equal(guide.href, new URL('docs/harness/codex.md#external-workflow-checks', pkg).href)
  const section = readFileSync(guide, 'utf8').split(/^## External workflow checks\n/m)[1].split('\n#')[0]
  const target = section.match(/\[Read\]\(([^)]+)\)/)[1]
  assert.match(target, /^19-dependencies\.md(#external-workflow-checks)?$/)
  assert.match(readFileSync(new URL(target, guide), 'utf8'), /^## External workflow checks\n[\s\S]*`deslop`.*git diff --check/m)
})

test('标题和六个可选小节沿用上游格式，未授权只返回本地草稿', () => {
  assert.match(title, /^Title: `type\(scope\): subject`.*real symbol.*under 40 lines.*empty/s)
  assert.deepEqual([...title.matchAll(/`## ([^`]+)`/g)].map(match => match[1]),
    ['Why', 'What changed', 'Scope', 'Tradeoffs', 'Blast Radius', 'Verification'])
  assert.match(title, /Without explicit user authorization.*local draft.*chat/)
  assert.match(intro, /push.*comment.*separate authorization/i)
  assert.match(intro, /[Nn]ever start Babysit or merge/)
})

test('创建前核对两端和已验证的提交，查重失败或创建结果不确定时不重复写入', () => {
  assert.match(open, /^Stack follow-ups.*parent.*base/s)
  assert.match(open, /git ls-remote --exit-code --refs.*refs\/heads/)
  assert.match(open, /base and head repositories.*branches.*SHAs.*remote head.*verified local.*HEAD/)
  assert.match(open, /search_prs.*exact.*open PR.*without editing/)
  assert.match(open, /[Ss]top.*incomplete.*ambiguous/)
  assert.match(open, /uncertain.*read-only.*never retry/i)
})

test('优先使用 GitHub 插件，按指定状态创建后重新读取 PR 并挂接真实链接', () => {
  assert.match(open, /GitHub plugin.*create_pull_request.*repository_full_name.*base.*head.*title.*body.*draft/s)
  assert.match(open, /Only if.*capability.*installed.*authorized.*gh pr create.*--repo.*--base.*--head.*--title.*--body/s)
  assert.match(open, /draft: false.*draft: true.*--draft/)
  assert.match(open, /get_pr_info.*number.*SHAs.*draft.*attach_pull_request.*URL/)
  assert.doesNotMatch(body, /origin pr create|git push|gh pr merge/)
})
