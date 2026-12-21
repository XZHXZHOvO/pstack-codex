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
const menu = ['poteto-mode', 'setup-pstack', 'poteto-help', 'sharpen', 'ketchup', 'teach']
const git = (...args) => execFileSync('git', ['-C', join(root, '../cursor-plugins'), ...args])

test('沿用上游 pstack 名称，只有 Codex 原生清单，保留许可', () => {
  assert.equal(market.name, 'pstack-xzh')
  assert.equal(market.interface.displayName, 'Pstack XZH')
  assert.ok(readFileSync(join(root, 'README.md'), 'utf8').includes(`codex plugin add ${entry.name}@${market.name}\n`))
  assert.equal(entry.name, 'pstack')
  assert.equal(entry.source.source, 'local')
  const manifest = JSON.parse(readFileSync(join(pkg, '.codex-plugin/plugin.json')))
  assert.equal(manifest.name, entry.name)
  assert.equal(manifest.interface.displayName, 'Pstack')
  assert.equal(manifest.homepage, 'https://github.com/XZHXZHOvO/pstack-codex')
  assert.equal(manifest.version, readFileSync(join(root, 'adapter/VERSION'), 'utf8').trim())
  assert.deepEqual(manifest.skills, menu.map(name => './skills/' + name + '/'))
  assert.equal(manifest.author.name, 'xzh')
  assert.equal(manifest.interface.developerName, manifest.author.name)
  assert.equal(manifest.interface.websiteUrl, manifest.homepage)
  assert.ok(manifest.interface.shortDescription)
  assert.equal(manifest.interface.longDescription, manifest.description)
  assert.match(manifest.description, /Lauren Tan/)
  for (const path of ['.cursor-plugin', '.claude-plugin', 'plugin.json', 'automations', 'agents']) {
    assert.equal(existsSync(join(pkg, path)), false, path)
  }
  assert.deepEqual(readFileSync(join(pkg, 'LICENSE')), git('show', lock.commit + ':pstack/LICENSE'))
})

const active = path => readFileSync(join(pkg, path), 'utf8')
const mapped = ['poteto-mode', 'poteto-help', 'swarm', 'arena', 'interrogate']
const changedBooks = ['feature', 'refactoring', 'bug-fix', 'perf-issue', 'hillclimb', 'eval']

test('帮助页的 36 项和主入口的 24 条原则覆盖全包，提示只使用六个公开命令', () => {
  const help = active('skills/poteto-help/workflow.md')
  const mode = active('skills/poteto-mode/workflow.md')
  assert.match(mode, /\.\.\/poteto-help\/workflow\.md#pick-a-skill/)
  const rows = help.split('|---|---|\n')[1].split('\n\n')[0].split('\n')
  const routes = rows.map(line => {
    const name = line.match(/\(\.\.\/([\w-]+)\/SKILL\.md\)/)?.[1] ?? 'poteto-help'
    const prompt = '$pstack:' + (menu.includes(name) ? name : 'poteto-mode ' + name)
    assert.ok(line.split('|')[2].includes('`' + prompt + '`'), line)
    return name
  })
  const section = mode.split('## Principles\n')[1].split('## Autonomy\n')[0]
  const principles = [...section.matchAll(/^- \*\*([^*]+)\*\*(?: \(\*\*(principle-[\w-]+)\*\*\))?/gm)]
    .map(([, title, slug]) => slug ?? 'principle-' + title.toLowerCase().replace(/[.,]/g, '').replaceAll(' ', '-'))
  assert.equal(routes.length, 36)
  assert.equal(principles.length, 24)
  assert.deepEqual([...routes, ...principles].sort(), readdirSync(join(pkg, 'skills')).sort())
  for (const path of readdirSync(pkg, { recursive: true }).filter(path => path.endsWith('.md'))) {
    for (const [, name] of active(path).matchAll(/\$pstack:([\w-]+)/g)) assert.ok(menu.includes(name), path + ' ' + name)
  }
})

test('入口在注入上限内，按入口命令读完整索引和分段还原长工作流', () => {
  const guide = 'docs/harness/codex.md'
  for (const name of readdirSync(join(pkg, 'skills'))) {
    const entry = active('skills/' + name + '/SKILL.md')
    assert.ok(Buffer.byteLength(entry) < 8000, name)
    if (name === 'setup-pstack') continue
    const workflow = 'skills/' + name + '/workflow.md'
    const commands = [...entry.matchAll(/^sed -n '(\d+),(\d+)p' "<package>\/([^"]+)"$/gm)]
    for (const path of name === 'poteto-help' ? [workflow] : [guide, workflow]) {
      const source = active(path)
      if (name !== 'poteto-help' && path === workflow && Buffer.byteLength(source) <= 7000) continue
      const lines = source.match(/[^\n]*\n|[^\n]+$/g)
      let next = 1
      for (const [, from, to, file] of commands) {
        if (file !== path) continue
        assert.equal(+from, next, name)
        assert.ok(+to >= next && +to <= lines.length, path)
        assert.ok(Buffer.byteLength(lines.slice(next - 1, +to).join('')) <= 7000, path)
        next = +to + 1
      }
      assert.equal(next, lines.length + 1, name + ' ' + path)
    }
  }
})

test('保留全部 60 个技能，除初始化和只读帮助都先检查当前项目，其他上游文件逐字节核对', () => {
  const prefix = lock.commit + ':pstack'
  const expected = git('ls-tree', '-r', prefix, '--', 'skills', 'docs/guide').toString().trim().split('\n')
  const names = expected.map(line => line.split('\t')[1]).filter(path => /^skills\/[^/]+\/SKILL\.md$/.test(path))
  assert.equal(names.length, lock.skillCount)
  assert.deepEqual(readdirSync(join(pkg, 'skills')).sort(), names.map(n => n.split('/')[1]).sort())
  for (const line of expected) {
    const [modeAndHash, path] = line.split('\t')
    const hash = modeAndHash.split(' ')[2]
    if (path === 'skills/poteto-mode/scripts/worktree-audit.sh') {
      assert.ok(!existsSync(join(pkg, path)), path)
      continue
    }
    let file = readFileSync(join(pkg, path))
    const skill = /^skills\/([^/]+)\/SKILL\.md$/.exec(path)?.[1]
    const bookOverride = /^skills\/poteto-mode\/playbooks\/(opening-a-pr|babysit|session-pickup|pause-safely|worktree-cleanup)\.md$/.test(path) &&
      existsSync(join(root, 'adapter', path))
    if (bookOverride || skill === 'setup-pstack' || path === 'docs/guide/01-setup.md') {
      assert.deepEqual(file, readFileSync(join(root, 'adapter', path)))
      continue
    }
    if (skill) {
      const body = file.toString()
      let header = body.match(/^---\n[\s\S]*?\n---\n/)[0]
      if (menu.includes(skill)) {
        assert.doesNotMatch(header, /\/(poteto-mode|poteto-help|sharpen|ketchup|teach)\b/)
        header = header.replace(/\$pstack:([\w-]+)/g, '/$1')
      }
      if (skill === 'poteto-help') {
        assert.match(body, /before project setup.*Explain only.*Do not start workflows/)
        assert.doesNotMatch(body, /--open|--setup|--apply/)
      } else {
        assert.ok(body.includes('--open ' + skill + '\n'), skill)
        assert.match(body, /On failure stop.*\$pstack:setup-pstack/)
        assert.match(body, /mappings over upstream instructions/)
      }
      const link = body.match(/\[Codex guide\]\(([^)]+)\)/)
      assert.equal(resolve(pkg, dirname(path), link[1]), join(pkg, 'docs/harness/codex.md'))
      const workflow = active('skills/' + skill + '/workflow.md')
      assert.ok(workflow.trim().length > 0)
      assert.doesNotMatch(body + workflow, /pstack-models\.mdc|claude-opus-5-5-|claude-fable-5-2-|gemini-4-neon-|inherit-parent|alwaysApply|Custom Mode/i)
      const override = join(root, 'adapter/skills', skill, 'workflow.md')
      if (['recall', 'reflect', 'automate-me'].includes(skill) && existsSync(override)) {
        assert.equal(workflow, readFileSync(override, 'utf8'))
        let expected = git('show', prefix + '/' + path).toString().match(/^---\n[\s\S]*?\n---\n/)[0]
        if (skill === 'automate-me') {
          assert.match(header, /description: Draft or update a personal Codex mode/)
          assert.doesNotMatch(header, /create-skill/)
          expected = expected.replace(/^description: .*$/m, header.match(/^description: .*$/m)[0])
        }
        assert.equal(header, expected)
        continue
      }
      if (mapped.includes(skill)) {
        assert.ok(git('show', prefix + '/' + path).toString().startsWith(header))
        continue
      }
      file = Buffer.from(header + workflow)
    }
    if (['create-verification-skill', 'maintain-verification-skill'].includes(skill) || path === 'docs/guide/06-verify-and-ship.md') {
      assert.ok(file.toString().includes('.agents/skills/verify-'), path)
      assert.ok(!file.toString().includes('.cursor/skills/'), path)
      file = Buffer.from(file.toString().replaceAll('.agents/skills/verify-', '.cursor/skills/verify-'))
    }
    if (skill === 'no-prose' || path === 'docs/guide/09-make-it-yours.md') {
      const targets = '`AGENTS.override.md`, `.agents/skills/**`'
      assert.ok(file.toString().includes(targets), path)
      file = Buffer.from(file.toString().replace(targets, '`CLAUDE.md`, `.cursor/rules/**`, `.cursor/skills/**`'))
    }
    if (skill === 'show-me-your-work' || path.endsWith('/playbooks/authoring-a-skill.md')) {
      const original = git('show', prefix + '/' + path).toString().split('\n')
      file = Buffer.from(file.toString().split('\n').map((line, i) => {
        if (original[i]?.includes('agent-transcripts/')) assert.match(line, /codex\.md#session-history/)
        else if (original[i]?.includes('**create-skill**')) assert.match(line, /codex\.md#skill-changes/)
        else return line
        return original[i]
      }).join('\n'))
    }
    if (/^docs\/guide\/(03-understand|07-overnight|09-make-it-yours)\.md$/.test(path)) {
      const original = git('show', prefix + '/' + path).toString().split('\n')
      file = Buffer.from(file.toString().split('\n').map((line, i) => {
        if (!/^(\[`\/recall`\]|The \[Session pickup playbook\]|To stop a run on purpose,|You don't describe your style,|Writing a skill matches )/.test(original[i])) return line
        assert.match(line, /#session-history|current worktree|redacted handoff|#skill-changes|skill-creator/, path)
        return original[i]
      }).join('\n'))
    }
    if (path === 'docs/guide/06-verify-and-ship.md') {
      const source = git('show', prefix + '/' + path).toString()
      const introduction = source.match(/^Apps change, and feature maps .*$/m)[0]
      file = Buffer.from(file.toString()
        .replace(/^The \[Opening a PR playbook\].*$/m, () => source.match(/^The \[Opening a PR playbook\].*$/m)[0])
        .replace(/^Babysit checks conflicts, .*$/m, () => source.match(/^Babysit watches the PR, .*$/m)[0])
        .replace(/^The Codex workflow ends at the handoff\..*\n\n/m,
          () => source.match(/^## Land the stack with Shipping\n[\s\S]*?(?=^Next: )/m)[0])
        .replace(/^Run this check once first\..*$/m, () => introduction)
        .replace(/^\$pstack:poteto-mode maintain-verification-skill$/m, '/maintain-verification-skill'))
    }
    if (['docs/guide/README.md', 'docs/guide/02-poteto-mode.md', 'docs/guide/10-recipes-and-pitfalls.md'].includes(path)) {
      assert.match(file.toString(), /01-setup\.md\)/)
      assert.doesNotMatch(file.toString(), /Custom Mode|inherit-parent|01-setup\.md#/)
      continue
    }
    if (changedBooks.some(name => path === 'skills/poteto-mode/playbooks/' + name + '.md') ||
      path === 'docs/guide/04-design.md') {
      assert.match(file.toString(), /project (implementation|worker) preference|current project preferences/)
      assert.doesNotMatch(file.toString(), /claude-opus-|pstack-models\.mdc/)
      continue
    }
    if (path.startsWith('skills/poteto-mode/playbooks/')) {
      file = Buffer.from(file.toString().replaceAll('Use the configured reasoning effort for each assignment.',
        "Pick each subagent's reasoning level for the job, per the Subagents section."))
    }
    // Restore only the mapped lines before hashing the rest of each upstream file.
    if (/^skills\/poteto-mode\/playbooks\/(autonomous-run|autopilot-full|visual-parity|shipping)\.md$/.test(path) ||
      /^skills\/poteto-help\/references\/(recipes|prompting)\.md$/.test(path) || path === 'docs/guide/07-overnight.md') {
      const original = git('show', prefix + '/' + path).toString().split('\n')
      file = Buffer.from(file.toString().split('\n').map((line, index) => {
        if (!/\/loop\b|automations\/benny/.test(original[index])) return line
        assert.match(line, /heartbeat|scheduled|[Cc]heck back|[Ss]cheduled tasks|Give the agent/, path)
        return original[index]
      }).join('\n'))
    }
    const actual = createHash('sha1').update('blob ' + file.length + '\0').update(file).digest('hex')
    assert.equal(actual, hash, path)
  }
})

test('PR 查询默认只读，创建和跟进分开授权，工作流不自动进入 Shipping', () => {
  const entry = active('skills/poteto-mode/workflow.md')
  assert.match(entry, /PR status.*single read-only check.*Opening a PR.*Babysit/)
  assert.doesNotMatch(entry, /external actions .*proceed without asking|Landing a green stack/)
  assert.match(entry, /Do not route to Shipping/)
  const guide = active('docs/harness/24-access.md')
  assert.match(guide, /## PR permissions[\s\S]+No automatic merge/)
  assert.match(guide, /Never bootstrap the upstream watcher/)
  const page = active('docs/guide/06-verify-and-ship.md')
  assert.match(page, /codex\.md#pr-permissions/)
  assert.doesNotMatch(page, /with a bundled watcher|opens the PR ready|land the stack/i)
})

test('Arena 只检查一次跨厂商裁判，跳过时保留主 Agent 的选择、合并和验证', () => {
  const workflow = active('skills/arena/workflow.md')
  const upstream = git('show', lock.commit + ':pstack/skills/arena/SKILL.md').toString()
  const phase = workflow.match(/## Phase C: Cross-judge\n([\s\S]*?)## Phase D:/)[1]
  assert.match(phase, /available models once/)
  assert.match(phase, /authorized.*different vendor.*parent/)
  assert.match(phase, /one read-only judge.*rubric.*recommend a base/)
  assert.match(phase, /unclear.*fails.*skip.*Phase D/)
  assert.match(phase, /Do not.*retry.*setup/)
  const pick = '## Phase D: Pick a base'
  assert.equal(workflow.slice(workflow.indexOf(pick)), upstream.slice(upstream.indexOf(pick)))
})

test('setup 自包含，预览、提问、确认、保存和恢复均使用 Codex 入口', () => {
  const setup = active('skills/setup-pstack/SKILL.md')
  assert.ok(setup.indexOf('--plan') > 0 && setup.indexOf('--plan') < setup.indexOf('--setup'))
  for (const term of ['request_user_input', 'ask in chat', 'cancellation', '--ready', '--apply',
    '--restore', 'initialized', 'revision', 'implementation', 'review', 'worker']) assert.ok(setup.includes(term), term)
  for (const path of ['skills/setup-pstack/SKILL.md', 'skills/poteto-help/workflow.md', 'docs/guide/01-setup.md']) {
    assert.doesNotMatch(active(path), /cursor|claude|\.mdc|AskQuestion|alwaysApply|Custom Mode|\/add-plugin|\.claude|inherit-parent|\/setup-pstack`/i)
  }
  assert.ok(Buffer.byteLength(setup) < 8000)
  assert.equal(existsSync(join(pkg, 'skills/setup-pstack/workflow.md')), false)
})

test('映射索引、独立模块、两份角色和项目安装脚本随包分发', () => {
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
  assert.match(guide, /--ready/)
  assert.match(guide, /--open/)
  assert.match(guide, /\.cursor\/.*agent-transcripts\/.*create-skill.*\/loop.*cloud agents/)
  assert.doesNotMatch(guide, /setup was skipped|pstack-models\.mdc/)
  assert.ok(Buffer.byteLength(guide) <= 4000)
  const files = readdirSync(parts).filter(f => f.endsWith('.md')).sort()
  const links = [...guide.matchAll(/^\[Read\]\((.+)\)$/gm)].map(m => m[1])
  assert.deepEqual(links, files)
  const modules = files.map(file => {
    const body = active('docs/harness/' + file)
    assert.equal(body, readFileSync(join(parts, file), 'utf8'))
    assert.ok(Buffer.byteLength(body) <= 7000, file)
    assert.ok(!guide.includes(body.trim()), file)
    assert.ok(guide.includes(body.split('\n')[0] + '\n\n[Read](' + file + ')'), file)
    for (const [, target, anchor] of body.matchAll(/\]\(([^)#]*)#([\w-]+)\)/g)) {
      const text = active('docs/harness/' + (target || file))
      const headings = [...text.matchAll(/^#+ (.+)$/gm)].map(m => m[1].toLowerCase().replaceAll(' ', '-'))
      assert.ok(headings.includes(anchor), file + ' -> ' + target + '#' + anchor)
    }
    return body
  }).join('\n')
  const entry = readFileSync(join(pkg, 'skills/poteto-mode/workflow.md'), 'utf8')
  assert.ok(modules.includes('(../../skills/poteto-mode/workflow.md#subagents)'))
  assert.match(entry, /## Subagents\n[\s\S]+\*\*Fresh subagents by default\.\*\*/)
  for (const term of ['spawn_agent', 'task_name', 'message', 'agent_type', 'fork_turns: "none"',
    'fork_turns: "all"', 'worker.md', 'project-preferences.mjs', 'comment-sicko', 'poteto-agent',
    'send_message', 'followup_task', 'list_agents']) {
    assert.ok(modules.includes(term), term)
  }
})

test('通用边界在索引中常驻，当前项目的验证技能、审计和清理不依赖 Cursor 配置或聊天目录', () => {
  const index = active('docs/harness/codex.md')
  assert.match(index, /Never target Cursor paths.*Never guess equivalent paths or scan local transcripts/)
  assert.match(index, /verify availability and authorization.*report the affected step and continue independent work/)
  assert.match(index, /Never mix plugin copies or borrow another project's settings/)
  assert.match(index, /in full using the host skill reader.*exec_command.*Run its project check/)
  assert.match(active('docs/harness/25-skills.md'), /Never install Codex skills in `\.cursor\/skills\//)
  const books = 'skills/poteto-mode/playbooks/'
  for (const path of ['skills/show-me-your-work/workflow.md', books + 'eval.md']) {
    assert.match(active(path), /codex\.md#session-history/)
    assert.doesNotMatch(active(path), /agent-transcripts|~\/\.cursor\//)
  }
  const cleanup = active(books + 'worktree-cleanup.md')
  assert.match(cleanup, /git worktree list --porcelain -z/)
  assert.match(cleanup, /Keep active worktrees and those whose use is unknown/)
  assert.doesNotMatch(cleanup, /worktree-audit\.sh|agent-transcripts|--force|rm -rf/)
})

test('所有工作流和指南中的 Codex 锚点都能在索引定位到一个独立模块', () => {
  const index = active('docs/harness/codex.md')
  const anchors = [...index.matchAll(/^#{2,3} (.+)\n\n\[Read\]\(/gm)]
    .map(m => m[1].toLowerCase().replaceAll(' ', '-'))
  assert.equal(new Set(anchors).size, anchors.length)
  for (const file of readdirSync(pkg, { recursive: true }).filter(path => path.endsWith('.md'))) {
    for (const [, target, anchor] of active(file).matchAll(/\]\(([^()\s]*codex\.md)#([^)]+)\)/g)) {
      assert.equal(resolve(pkg, dirname(file), target), join(pkg, 'docs/harness/codex.md'), file)
      assert.ok(anchors.includes(anchor), file + ' -> #' + anchor)
    }
  }
})

test('所有要求后台派发的上游入口都指向包含等待和结果复核规则的说明', () => {
  const guide = active('docs/harness/05-delegation.md')
  const mapping = guide.split('\n').find(line => line.startsWith('| `run_in_background: true` |'))
  assert.ok(mapping?.includes('spawn_agent') && mapping.includes('wait_agent'), '缺少后台派发映射')
  assert.match(active('docs/harness/09-lifecycle.md'), /`FINAL_ANSWER`/)
  for (const skill of readdirSync(join(pkg, 'skills'))) {
    const body = readFileSync(join(pkg, 'skills', skill, 'SKILL.md'), 'utf8')
    if (skill !== 'setup-pstack' && active('skills/' + skill + '/workflow.md').includes('run_in_background: true')) {
      assert.ok(body.includes('[Codex guide](../../docs/harness/codex.md)'), skill)
    }
  }
})
