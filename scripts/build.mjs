import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const upstream = join(root, '../cursor-plugins')
const lock = JSON.parse(readFileSync(join(root, 'upstream.lock')))
const name = 'pstack-codex'
const target = join(root, 'dist', name)
const marker = '.pstack-codex-build'
const git = (...args) => execFileSync('git', ['-C', upstream, ...args], { maxBuffer: 32 * 1024 * 1024 })

// 从锁定的 Git 对象构建，避免把上游工作区的未提交文件装进插件。
if (!/^[a-f0-9]{40}$/.test(lock.commit)) throw Error('Invalid upstream commit')
const tree = lock.commit + ':pstack'
const source = JSON.parse(git('show', tree + '/plugin.json'))
if (source.name !== 'pstack' || source.version !== lock.version) throw Error('Upstream version mismatch')
const manifest = {
  name, version: source.version,
  description: 'Codex workflows maintained by xzh, based on pstack by ' + source.author.name + '.',
  author: { name: 'xzh' }, license: source.license, homepage: source.homepage,
  skills: './skills/'
}

// 只加入口指引。Task 的调用参数与回退规则在同一份说明里维护。
const usesDelegation = /\bTask\b|\b[Ss]pawn\b|\b[Ss]ubagents?\b|ask the user|subagent_type|generalPurpose|pstack-models\.mdc|poteto-agent|comment-sicko/
function adaptSkill(path, name) {
  let text = readFileSync(path, 'utf8')
  if (!usesDelegation.test(text)) return
  if (!/^# .+$/m.test(text)) throw Error('Missing skill title: ' + name)
  const link = '[Codex guide](../../docs/harness/codex.md)'
  let note = 'In Codex, read the ' + link + ' once before following this workflow. It overrides Cursor-specific instructions.'
  if (name === 'setup-pstack') {
    text = text.replace(/^description: .+$/m, 'description: Initialize pstack roles or guide changes to project models and reasoning effort. Use for setup-pstack, lowering effort, or changing review and worker preferences.')
    note = 'In Codex, execute only the setup-pstack section of the ' + link + ' and stop. The Cursor steps below are reference material only.'
    text = text.replace(/^# .+$/m, title => title + '\n\n````text') + '````\n'
  }
  writeFileSync(path, text.replace(/^# .+$/m, title => title + '\n\n' + note))
}

// 独立维护各项适配，安装包始终只有一份工具映射。
function buildGuide(next) {
  const source = join(root, 'adapter/docs/harness')
  const parts = join(source, 'parts')
  const files = existsSync(parts) ? readdirSync(parts).filter(f => f.endsWith('.md')).sort() : []
  const sections = [
    readFileSync(join(source, 'codex.md'), 'utf8'),
    ...files.map(file => readFileSync(join(parts, file), 'utf8'))
  ]
  const dest = join(next, 'docs/harness')
  mkdirSync(dest, { recursive: true })
  writeFileSync(join(dest, 'codex.md'), sections.map(s => s.trim()).join('\n\n') + '\n')
}

if (existsSync(target) && !existsSync(join(target, marker))) throw Error('Not a generated directory: ' + target)
const stage = mkdtempSync(join(root, '.build-'))
try {
  const next = join(stage, 'next')
  mkdirSync(join(next, '.codex-plugin'), { recursive: true })
  const archive = git('archive', '--format=tar', tree, '--', 'skills', 'docs/guide', 'LICENSE')
  execFileSync('tar', ['-xf', '-', '-C', next], { input: archive })
  const skills = readdirSync(join(next, 'skills')).filter(d => existsSync(join(next,'skills',d,'SKILL.md')))
  if (skills.length !== lock.skillCount || !skills.includes('poteto-mode')) throw Error('Unexpected skill inventory')
  buildGuide(next)
  const scripts = readdirSync(join(root, 'adapter/scripts')).filter(file => file.endsWith('.mjs'))
  for (const file of [...scripts.map(file => 'scripts/' + file),
    'templates/agents/poteto-agent.toml', 'templates/agents/comment-sicko.toml']) {
    const dest = join(next, file)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(join(root, 'adapter', file), dest)
  }
  for (const skill of skills) adaptSkill(join(next, 'skills', skill, 'SKILL.md'), skill)
  writeFileSync(join(next, '.codex-plugin/plugin.json'), JSON.stringify(manifest, null, 2) + '\n')
  writeFileSync(join(next, marker), lock.commit + '\n')
  mkdirSync(join(root, 'dist'), { recursive: true })
  const old = join(stage, 'previous')
  if (existsSync(target)) renameSync(target, old)
  try {
    renameSync(next, target)
  } catch (error) {
    if (existsSync(old)) renameSync(old, target)
    throw error
  }
  console.log(name, source.version, lock.commit.slice(0, 8), skills.length + ' skills')
} finally {
  if (!existsSync(join(stage, 'previous')) || existsSync(target)) rmSync(stage, { recursive: true })
}
