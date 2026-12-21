import { buildSkills, publicSkills, readBudget } from './adapt-skills.mjs'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const upstream = join(root, '../cursor-plugins')
const lock = JSON.parse(readFileSync(join(root, 'upstream.lock')))
const name = 'pstack'
const target = join(root, 'dist', 'pstack-codex')
const marker = '.pstack-codex-build'
const git = (...args) => execFileSync('git', ['-C', upstream, ...args], { maxBuffer: 32 * 1024 * 1024 })

// 从锁定的 Git 对象构建，避免把上游工作区的未提交文件装进插件。
if (!/^[a-f0-9]{40}$/.test(lock.commit)) throw Error('Invalid upstream commit')
const tree = lock.commit + ':pstack'
const source = JSON.parse(git('show', tree + '/plugin.json'))
if (source.name !== name || source.version !== lock.version) throw Error('Upstream version mismatch')
const version = readFileSync(join(root, 'adapter/VERSION'), 'utf8').trim()
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('Invalid Codex adapter version')
const homepage = 'https://github.com/XZHXZHOvO/pstack-codex'
const description = 'Pstack for Codex, maintained by xzh. Based on pstack by ' + source.author.name + '.'
const manifest = {
  name, version,
  interface: {
    displayName: 'Pstack', developerName: 'xzh', websiteUrl: homepage,
    shortDescription: 'Plan, delegate and verify coding tasks in Codex.',
    longDescription: description
  },
  description, author: { name: 'xzh' }, license: source.license, homepage,
  skills: publicSkills.map(skill => './skills/' + skill + '/')
}

// 保留工作流引用的标题锚点，正文只在选中对应步骤时读取。
function buildGuide(next) {
  const source = join(root, 'adapter/docs/harness')
  const parts = join(source, 'parts')
  const dest = join(next, 'docs/harness')
  mkdirSync(dest, { recursive: true })
  const sections = [readFileSync(join(source, 'codex.md'), 'utf8').trim()]
  const files = readdirSync(parts).filter(f => f.endsWith('.md')).sort()
  if (!files.length) throw Error('Missing Codex modules')
  for (const file of files) {
    const body = readFileSync(join(parts, file), 'utf8')
    const heading = body.match(/^#{2,3} [^\n]+(?=\n\n\S)/)?.[0]
    if (!heading || Buffer.byteLength(body) > readBudget) throw Error('Invalid or oversized Codex module: ' + file)
    sections.push(heading + '\n\n[Read](' + file + ')')
    writeFileSync(join(dest, file), body)
  }
  const index = sections.join('\n\n') + '\n'
  if (Buffer.byteLength(index) > readBudget) throw Error('Oversized Codex index')
  writeFileSync(join(dest, 'codex.md'), index)
}

if (existsSync(target) && !existsSync(join(target, marker))) throw Error('Not a generated directory: ' + target)
const stage = mkdtempSync(join(root, '.build-'))
try {
  const next = join(stage, 'next')
  mkdirSync(join(next, '.codex-plugin'), { recursive: true })
  // The upstream worktree helper scans private Cursor transcripts.
  const archive = git('archive', '--format=tar', tree, '--', 'skills', 'docs/guide', 'LICENSE',
    ':(exclude)skills/poteto-mode/scripts/worktree-audit.sh')
  execFileSync('tar', ['-xf', '-', '-C', next], { input: archive })
  const skills = readdirSync(join(next, 'skills')).filter(d => existsSync(join(next,'skills',d,'SKILL.md')))
  if (skills.length !== lock.skillCount || !publicSkills.every(s => skills.includes(s))) throw Error('Unexpected skill inventory')
  buildGuide(next)
  const scripts = readdirSync(join(root, 'adapter/scripts')).filter(file => file.endsWith('.mjs'))
  for (const file of [...scripts.map(file => 'scripts/' + file), 'vendor/smol-toml.cjs',
    'templates/agents/poteto-agent.toml', 'templates/agents/comment-sicko.toml']) {
    const dest = join(next, file)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(join(root, 'adapter', file), dest)
  }
  buildSkills(root, next, skills)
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
  console.log(name, version, lock.commit.slice(0, 8), publicSkills.length + ' public entries, ' + skills.length + ' skills')
} finally {
  if (!existsSync(join(stage, 'previous')) || existsSync(target)) rmSync(stage, { recursive: true })
}
