import { createHash } from 'node:crypto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const json = path => JSON.parse(readFileSync(join(root, path), 'utf8'))
const lock = json('upstream.lock')
const market = json('.agents/plugins/marketplace.json')
const [entry] = market.plugins
const pkg = resolve(root, entry.source.path)
const git = (...args) => execFileSync('git', ['-C', join(root, '../cursor-plugins'), ...args])

test('独立命名，只有 Codex 原生清单，保留许可', () => {
  assert.equal(market.name, 'pstack-local')
  assert.equal(entry.name, 'pstack-codex')
  assert.equal(entry.source.source, 'local')
  const manifest = JSON.parse(readFileSync(join(pkg, '.codex-plugin/plugin.json')))
  assert.equal(manifest.name, entry.name)
  assert.equal(manifest.version, lock.version)
  assert.equal(manifest.skills, './skills/')
  assert.equal(manifest.author.name, 'xzh')
  assert.match(manifest.description, /Lauren Tan/)
  for (const path of ['.cursor-plugin', '.claude-plugin', 'plugin.json', 'automations', 'agents']) {
    assert.equal(existsSync(join(pkg, path)), false, path)
  }
  assert.deepEqual(readFileSync(join(pkg, 'LICENSE')), git('show', lock.commit + ':pstack/LICENSE'))
})

const guided = [
  'arena', 'automate-me', 'create-formal-verification-skill', 'create-verification-skill',
  'figure-it-out', 'how', 'interrogate', 'ketchup',
  'maintain-verification-skill', 'no-comments', 'poteto-help', 'poteto-mode',
  'principle-build-the-lever', 'principle-guard-the-context-window',
  'recall', 'setup-pstack', 'show-me-your-work', 'swarm'
]

test('60 个 Skill 与固定提交同名，去掉适配提示和 setup 描述后逐文件核对上游 Git 对象', () => {
  const prefix = lock.commit + ':pstack'
  const expected = git('ls-tree', '-r', prefix, '--', 'skills', 'docs/guide').toString().trim().split('\n')
  const names = expected.map(line => line.split('\t')[1]).filter(path => /^skills\/[^/]+\/SKILL\.md$/.test(path))
  assert.equal(names.length, lock.skillCount)
  assert.ok(names.includes('skills/poteto-mode/SKILL.md'))
  assert.deepEqual(readdirSync(join(pkg, 'skills')).sort(), names.map(n => n.split('/')[1]).sort())
  for (const line of expected) {
    const [modeAndHash, path] = line.split('\t')
    const hash = modeAndHash.split(' ')[2]
    let file = readFileSync(join(pkg, path))
    const skill = /^skills\/([^/]+)\/SKILL\.md$/.exec(path)?.[1]
    if (guided.includes(skill)) {
      let body = file.toString()
      const notes = body.match(/^In Codex, .+$/gm)
      assert.equal(notes?.length, 1, path)
      const link = notes[0].match(/\[Codex guide\]\(([^)]+)\)/)
      assert.ok(link, path)
      assert.equal(resolve(pkg, dirname(path), link[1]), join(pkg, 'docs/harness/codex.md'))
      body = body.replace('\n\n' + notes[0], '')
      if (skill === 'setup-pstack') {
        assert.match(notes[0], /only the setup-pstack section/)
        assert.match(body, /^description: Initialize pstack roles/m)
        assert.match(body, /^description: .*guide changes to project models and reasoning effort/m)
        assert.match(body, /# Setup pstack\n\n````text\n[\s\S]+\n````\n$/)
        body = body.replace('\n\n````text', '').replace(/````\n$/, '')
        const original = git('show', prefix + '/' + path).toString()
        body = body.replace(/^description: .+$/m, original.match(/^description: .+$/m)[0])
      }
      file = Buffer.from(body)
    }
    const actual = createHash('sha1').update('blob ' + file.length + '\0').update(file).digest('hex')
    assert.equal(actual, hash, path)
  }
})

test('单一映射、两份角色和项目安装脚本随包分发', () => {
  const scripts = readdirSync(join(root, 'adapter/scripts')).filter(f => f.endsWith('.mjs'))
  assert.ok(scripts.includes('install-agents.mjs'))
  for (const path of [...scripts.map(f => 'scripts/' + f),
    'templates/agents/poteto-agent.toml', 'templates/agents/comment-sicko.toml']) {
    assert.deepEqual(readFileSync(join(pkg, path)), readFileSync(join(root, 'adapter', path)))
  }
  const guide = readFileSync(join(pkg, 'docs/harness/codex.md'), 'utf8')
  const src = join(root, 'adapter/docs/harness')
  const parts = join(src, 'parts')
  const base = readFileSync(join(src, 'codex.md'), 'utf8').trim()
  assert.ok(guide.includes(base), 'Missing base guide')
  const wizard = guide.split('## setup-pstack\n')[1].split('\n## ')[0]
  assert.ok(wizard.indexOf('--plan') >= 0 && wizard.indexOf('--plan') < wizard.indexOf('install-agents.mjs'))
  assert.match(wizard, /User questions.*#user-questions/)
  assert.match(wizard, /cancellation or unanswered question writes nothing/)
  assert.match(guide, /--apply "<revision>"/)
  assert.match(guide, /--restore "<new-sha256>"/)
  for (const file of existsSync(parts) ? readdirSync(parts).filter(f => f.endsWith('.md')) : []) {
    const body = readFileSync(join(parts, file), 'utf8').trim()
    assert.equal(guide.split(body).length, 2, file)
  }
  const entry = readFileSync(join(pkg, 'skills/poteto-mode/SKILL.md'), 'utf8')
  assert.ok(guide.includes('(../../skills/poteto-mode/SKILL.md#subagents)'))
  assert.match(entry, /## Subagents\n[\s\S]+\*\*Fresh subagents by default\.\*\*/)
  for (const term of ['spawn_agent', 'task_name', 'message', 'agent_type', 'fork_turns: "none"',
    'fork_turns: "all"', 'worker.md', 'scripts/install-agents.mjs', 'comment-sicko', 'poteto-agent',
    'send_message', 'followup_task', 'list_agents']) {
    assert.ok(guide.includes(term), term)
  }
})

test('所有要求后台派发的上游入口都指向包含等待和结果复核规则的说明', () => {
  const guide = readFileSync(join(pkg, 'docs/harness/codex.md'), 'utf8')
  const mapping = guide.split('\n').find(line => line.startsWith('| `run_in_background: true` |'))
  assert.ok(mapping?.includes('spawn_agent') && mapping.includes('wait_agent'), '缺少后台派发映射')
  assert.match(guide, /`FINAL_ANSWER`/)
  for (const skill of readdirSync(join(pkg, 'skills'))) {
    const body = readFileSync(join(pkg, 'skills', skill, 'SKILL.md'), 'utf8')
    if (body.includes('run_in_background: true')) {
      assert.ok(body.includes('[Codex guide](../../docs/harness/codex.md)'), skill)
    }
  }
})
