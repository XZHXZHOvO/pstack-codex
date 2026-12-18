import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync,
  symlinkSync, utimesSync, writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const pkg = fileURLToPath(new URL('../adapter/', import.meta.url))
const installer = join(pkg, 'scripts/install-agents.mjs')
const roles = ['comment-sicko.toml', 'poteto-agent.toml']

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'pstack roles-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const project = join(root, 'project')
  const home = join(root, 'home')
  const agents = join(project, '.codex/agents')
  mkdirSync(home)
  mkdirSync(project)
  const run = (...args) => spawnSync(process.execPath, [installer, ...args], {
    cwd: root, encoding: 'utf8', env: { HOME: home, CODEX_HOME: join(home, '.codex') }
  })
  return { root, project, home, agents, run }
}

test('从其他工作目录安装两个项目角色，重新运行不改文件', t => {
  const { project, home, agents, run } = fixture(t)
  const first = run('--project', project)
  assert.equal(first.status, 0, first.stderr)
  assert.deepEqual(readdirSync(agents).sort(), roles)
  for (const role of roles) {
    const target = join(agents, role)
    assert.deepEqual(readFileSync(target), readFileSync(join(pkg, 'templates/agents', role)))
    utimesSync(target, 100, 100)
  }
  const again = run('--project', project)
  assert.equal(again.status, 0, again.stderr)
  for (const role of roles) assert.equal(statSync(join(agents, role)).mtimeMs, 100000)
  assert.deepEqual(readdirSync(home), [])
})

test('同名文件内容不同，指出冲突，保留本地文件且不安装另一个角色', t => {
  const { project, agents, run } = fixture(t)
  mkdirSync(agents, { recursive: true })
  const local = join(agents, 'comment-sicko.toml')
  writeFileSync(local, 'name = "local"\n')
  const result = run('--project', project)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /conflict/i)
  assert.ok(result.stderr.includes(local))
  assert.equal(readFileSync(local, 'utf8'), 'name = "local"\n')
  assert.deepEqual(readdirSync(agents), ['comment-sicko.toml'])
})

test('补装缺失角色，逐文件报告结果，保留其他文件', t => {
  const { project, agents, run } = fixture(t)
  mkdirSync(agents, { recursive: true })
  writeFileSync(join(agents, roles[0]), readFileSync(join(pkg, 'templates/agents', roles[0])))
  writeFileSync(join(agents, 'other.toml'), 'name = "other"\n')
  const result = run('--project', project)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /unchanged .*comment-sicko\.toml/i)
  assert.match(result.stdout, /installed .*poteto-agent\.toml/i)
  assert.deepEqual(readFileSync(join(agents, roles[1])), readFileSync(join(pkg, 'templates/agents', roles[1])))
  assert.equal(readFileSync(join(agents, 'other.toml'), 'utf8'), 'name = "other"\n')
})

test('项目配置目录正好是用户的 CODEX_HOME 时拒绝写入', t => {
  const { home, project, run } = fixture(t)
  const config = join(project, '.codex')
  mkdirSync(config)
  symlinkSync(config, join(home, '.codex'), 'dir')
  const result = run('--project', project)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /CODEX_HOME/)
  assert.deepEqual(readdirSync(config), [])
})

test('只接受已有项目的绝对路径，拒绝 HOME 和多余参数', t => {
  const { root, project, home, run } = fixture(t)
  const missing = join(root, 'missing')
  for (const args of [[], ['--project', 'project'], ['--project', missing],
    ['--project', home], ['--project', project, '--force']]) {
    const result = run(...args)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /project/i)
  }
  assert.equal(existsSync(missing), false)
  assert.deepEqual(readdirSync(project), [])
  assert.deepEqual(readdirSync(home), [])
})

for (const part of ['project', '.codex', '.codex/agents', '.codex/agents/comment-sicko.toml']) {
  test('拒绝符号链接 ' + part, t => {
    const { root, project, home, agents, run } = fixture(t)
    const alias = join(root, 'alias')
    if (part === 'project') symlinkSync(project, alias, 'dir')
    else if (part.endsWith('.toml')) {
      mkdirSync(agents, { recursive: true })
      symlinkSync(join(home, 'missing'), join(project, part), 'file')
    } else {
      if (part.endsWith('agents')) mkdirSync(join(project, '.codex'))
      symlinkSync(home, join(project, part), 'dir')
    }
    const result = run('--project', part === 'project' ? alias : project)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /symlink|symbolic link/i)
    assert.equal(existsSync(join(agents, 'poteto-agent.toml')), false)
    assert.deepEqual(readdirSync(home), [])
  })
}
