import { createHash } from 'node:crypto'
import {
  closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync,
  readFileSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

function inspect(path) {
  const entry = lstatSync(path, { throwIfNoEntry: false })
  if (entry?.isSymbolicLink()) throw Error('Refusing symlink ' + resolve(path))
  return entry
}

function sameEntry(a, b) {
  return b && a.dev === b.dev && a.ino === b.ino
}

// CODEX_HOME 尚不存在时也要识别经过符号链接的父目录。
function physicalPath(path) {
  let parent = path
  while (!lstatSync(parent, { throwIfNoEntry: false })) parent = dirname(parent)
  return join(realpathSync(parent), relative(parent, path))
}

export function enterConfig(project, { create = false, agents = false } = {}) {
  if (!project || !isAbsolute(project) || project.split(sep).includes('..')) {
    throw Error('Expected an absolute project directory without parent traversal')
  }
  project = resolve(project)
  const root = inspect(project)
  if (!root?.isDirectory() || dirname(project) === project) throw Error('Invalid project directory: ' + project)
  if (sameEntry(root, statSync(homedir(), { throwIfNoEntry: false }))) throw Error('Refusing project in HOME itself')

  // macOS 的 /var 和 /tmp 是系统别名，项目自带的链接一律拒绝。
  const physical = realpathSync(project)
  const expected = process.platform === 'darwin' ? project.replace(/^\/(var|tmp)\//, '/private/$1/') : project
  if (physical !== expected) throw Error('Refusing symlink in project path: ' + project)
  const target = join(physical, '.codex')
  const userConfig = join(homedir(), '.codex')
  const protectedDirs = []
  for (const path of new Set([userConfig, resolve(process.env.CODEX_HOME || userConfig)])) {
    const config = physicalPath(path)
    protectedDirs.push(statSync(config, { throwIfNoEntry: false }))
    if (target === config || target.startsWith(config + sep) || config.startsWith(target + sep)) {
      throw Error('Refusing project config overlapping CODEX_HOME')
    }
  }

  // 每次只进入已核对的一级目录。后续相对写入不再经过上层路径。
  for (const part of agents ? [project, '.codex', 'agents'] : [project, '.codex']) {
    let dir = part === project ? root : inspect(part)
    if (!dir) {
      if (!create) return false
      mkdirSync(part)
      dir = inspect(part)
    }
    if (!dir?.isDirectory()) throw Error('Conflict: expected a directory at ' + resolve(part))
    if (protectedDirs.some(config => sameEntry(dir, config))) {
      throw Error('Refusing project config overlapping CODEX_HOME')
    }
    process.chdir(part)
    if (!sameEntry(dir, statSync('.'))) throw Error('Directory changed during setup: ' + part)
  }
  return true
}

export function readLocal(name) {
  const entry = inspect(name)
  if (!entry) return
  const conflict = () => Error('Conflict: unsafe or oversized file at ' + resolve(name))
  if (!entry.isFile() || entry.nlink !== 1) throw conflict()
  const fd = openSync(name, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const file = fstatSync(fd)
    if (!sameEntry(entry, file) || file.nlink !== 1 || file.size > 65536) throw conflict()
    return readFileSync(fd)
  } finally {
    closeSync(fd)
  }
}

export function installLocal(name, bytes) {
  writeFileSync(name, bytes, { flag: 'wx', mode: 0o600 })
  console.log('Installed', resolve(name), 'sha256=' + createHash('sha256').update(bytes).digest('hex'))
}

// 独占同目录的临时文件，让两个 setup 进程不能同时替换同一份偏好。
export function updateLocal(name, original, bytes) {
  const temp = '.' + name + '.tmp'
  const fd = openSync(temp, 'wx', 0o600)
  let renamed = false
  try {
    writeFileSync(fd, bytes)
    if (!readLocal(name)?.equals(original)) throw Error('Conflict: changed ' + resolve(name))
    renameSync(temp, name)
    renamed = true
  } finally {
    closeSync(fd)
    if (!renamed) unlinkSync(temp)
  }
  console.log('Updated', resolve(name), 'sha256=' + createHash('sha256').update(bytes).digest('hex'))
}
