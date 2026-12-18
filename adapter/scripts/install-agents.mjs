import { lstatSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'

const roles = ['poteto-agent.toml', 'comment-sicko.toml']

function inspect(path) {
  const entry = lstatSync(path, { throwIfNoEntry: false })
  if (entry?.isSymbolicLink()) throw Error('Refusing symlink ' + resolve(path))
  return entry
}

function sameDirectory(a, b) {
  return b && a.dev === b.dev && a.ino === b.ino
}

function install(flag, project, ...extra) {
  if (flag !== '--project' || !project || !isAbsolute(project) || extra.length) {
    throw Error('Usage: node scripts/install-agents.mjs --project <absolute-project-directory>')
  }
  project = resolve(project)
  const root = inspect(project)
  if (!root?.isDirectory()) throw Error('Expected an existing project directory: ' + project)
  if (sameDirectory(root, statSync(homedir(), { throwIfNoEntry: false }))) {
    throw Error('Refusing to install project roles in HOME')
  }
  const config = resolve(process.env.CODEX_HOME || join(homedir(), '.codex'))
  if (config === join(project, '.codex')) throw Error('Refusing to install project roles in CODEX_HOME')

  const templates = roles.map(name => ({
    name, bytes: readFileSync(new URL('../templates/agents/' + name, import.meta.url))
  }))

  // 每次只进入已核对的一级目录。后续相对写入不再经过上层路径。
  for (const part of [project, '.codex', 'agents']) {
    let dir = part === project ? root : inspect(part)
    if (!dir) {
      mkdirSync(part)
      dir = inspect(part)
    }
    if (!dir?.isDirectory()) throw Error('Conflict: expected a directory at ' + resolve(part))
    if (part === '.codex' && sameDirectory(dir, statSync(config, { throwIfNoEntry: false }))) {
      throw Error('Refusing to install project roles in CODEX_HOME')
    }
    process.chdir(part)
    if (!sameDirectory(dir, statSync('.'))) throw Error('Directory changed during install: ' + part)
  }

  const conflicts = []
  const pending = []
  for (const role of templates) {
    const entry = inspect(role.name)
    if (!entry) pending.push(role)
    else if (!entry.isFile() || !readFileSync(role.name).equals(role.bytes)) {
      conflicts.push('Conflict: refusing to overwrite ' + resolve(role.name))
    } else console.log('Unchanged', resolve(role.name))
  }

  if (conflicts.length) throw Error(conflicts.join('\n'))
  for (const { name, bytes } of pending) {
    writeFileSync(name, bytes, { flag: 'wx' })
    console.log('Installed', resolve(name))
  }
}

try {
  install(...process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
