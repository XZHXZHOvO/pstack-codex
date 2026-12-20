import { buildSkills } from './adapt-skills.mjs'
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
const manifest = {
  name, version: source.version,
  interface: { displayName: 'Pstack' },
  description: 'Pstack by ' + source.author.name + ', adapted for Codex by xzh.',
  author: { name: 'xzh' }, license: source.license, homepage: 'https://github.com/XZHXZHOvO/pstack-codex',
  skills: './skills/'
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
  console.log(name, source.version, lock.commit.slice(0, 8), skills.length + ' skills')
} finally {
  if (!existsSync(join(stage, 'previous')) || existsSync(target)) rmSync(stage, { recursive: true })
}
