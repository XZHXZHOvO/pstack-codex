import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync,
  statSync, symlinkSync, utimesSync, writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const scripts = fileURLToPath(new URL('../adapter/scripts/', import.meta.url))
const defaults = { version: 1, roles: {} }
const prefs = { version: 1, roles: {
  implementation: { model: 'family/test-x', reasoning_effort: 'high' },
  worker: { model: 'test.1' }, review: {}
} }
const input = JSON.stringify(prefs)

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'pstack settings-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const project = join(root, 'project A')
  const other = join(root, 'project B')
  const home = join(root, 'home')
  const config = join(project, '.codex')
  const file = join(config, 'pstack.json')
  for (const path of [home, project, other]) mkdirSync(path)
  const env = { HOME: home, CODEX_HOME: join(home, '.codex') }
  const run = (script, ...args) => spawnSync(process.execPath, [join(scripts, script), ...args],
    { cwd: other, encoding: 'utf8', env, timeout: 5000 })
  const read = (path = project, ...args) => run('project-preferences.mjs', '--project', path, ...args)
  const init = (path = project, json = input) => read(path, '--init', json)
  const install = (path = project) => run('install-agents.mjs', '--project', path)
  return { root, env, project, other, home, config, file, run, read, init, install }
}

function ok(result) {
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}
function fails(result, reason) {
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stderr, reason)
  assert.equal(result.stdout, '')
}

test('安装包中 59 个工作流只向完成 setup 的项目返回完整正文', t => {
  const { env, project, other, home } = fixture(t)
  const pkg = fileURLToPath(new URL('../dist/pstack-codex/', import.meta.url))
  const helper = join(pkg, 'scripts/project-preferences.mjs')
  const run = (target, ...args) => spawnSync(process.execPath, [helper, '--project', target, ...args],
    { cwd: other, encoding: 'utf8', env, timeout: 5000 })
  const names = readdirSync(join(pkg, 'skills')).filter(name => name !== 'setup-pstack')
  assert.equal(names.length, 59)
  for (const name of names) fails(run(project, '--open', name), /setup-pstack/)
  assert.deepEqual(readdirSync(project), [])
  ok(run(project, '--setup', 'missing', JSON.stringify(defaults)))
  for (const name of names) {
    const expected = readFileSync(join(pkg, 'skills', name, 'workflow.md'), 'utf8')
    assert.equal(ok(run(project, '--open', name)), expected, name)
  }
  fails(run(project, '--open', '../setup-pstack'), /Usage/)
  fails(run(other, '--open', 'poteto-mode'), /setup-pstack/)
  assert.deepEqual(readdirSync(other), [])
  assert.deepEqual(readdirSync(home), [])
})

test('无偏好时读取不创建文件，两个项目各自读取，安装角色不写偏好', t => {
  const { project, other, home, config, file, read, init, install } = fixture(t)
  assert.deepEqual(JSON.parse(ok(read())), defaults)
  assert.deepEqual(readdirSync(project), [])
  ok(install())
  assert.equal(existsSync(file), false)
  writeFileSync(join(project, 'AGENTS.md'), 'keep')
  writeFileSync(join(config, 'config.toml'), 'keep')
  mkdirSync(join(home, '.codex'))
  writeFileSync(join(home, '.codex/pstack.json'), 'ignore')
  assert.deepEqual(JSON.parse(ok(read())), defaults)
  const output = ok(init())
  assert.match(output, /Installed .*pstack\.json/)
  assert.ok(output.includes(createHash('sha256').update(readFileSync(file)).digest('hex')))
  assert.deepEqual(JSON.parse(ok(read())), prefs)
  assert.deepEqual(JSON.parse(ok(read(other))), defaults)
  const custom = { version: 1, roles: { review: { reasoning_effort: 'low' } } }
  ok(init(other, JSON.stringify(custom)))
  assert.deepEqual(JSON.parse(ok(read(other))), custom)
  assert.deepEqual(JSON.parse(ok(read())), prefs)
  assert.deepEqual(readdirSync(join(other, '.codex')), ['pstack.json'])
  assert.equal(readFileSync(join(project, 'AGENTS.md'), 'utf8'), 'keep')
  assert.equal(readFileSync(join(config, 'config.toml'), 'utf8'), 'keep')
  assert.equal(readFileSync(join(home, '.codex/pstack.json'), 'utf8'), 'ignore')
})

test('语义相同的偏好不改写，冲突和无效配置保留原文件', t => {
  const { config, file, project, read, init } = fixture(t)
  mkdirSync(config)
  const local = JSON.stringify({ roles: prefs.roles, version: 1 })
  writeFileSync(file, local)
  utimesSync(file, 100, 100)
  assert.match(ok(init()), /Unchanged .*pstack\.json/)
  fails(init(project, JSON.stringify(defaults)), /conflict/i)
  assert.equal(statSync(file).mtimeMs, 100000)
  assert.equal(readFileSync(file, 'utf8'), local)
  for (const invalid of ['<private>', '{}', ' '.repeat(70000)]) {
    writeFileSync(file, invalid)
    fails(read(), /pstack\.json/)
    fails(init(), /pstack\.json/)
    assert.equal(readFileSync(file, 'utf8'), invalid)
  }
})

const full = { model: 'gpt-6.3-astra', reasoning_effort: 'xhigh' }
const lowerReview = JSON.stringify({ version: 1, roles: {
  review: { model: 'gpt-6.1-sol', reasoning_effort: 'high' }
} })

test('服务等级跟随 Codex，旧偏好可保留和撤销但不参与派发', t => {
  const { project, config, file, read, init } = fixture(t)
  const legacy = JSON.stringify({ version: 1, roles: {
    worker: { model: 'gpt-5.6-luna', service_tier: 'priority' }
  } })
  fails(init(project, legacy), /service_tier/)
  fails(read(project, '--plan', legacy), /service_tier/)
  fails(read(project, '--apply', 'missing', legacy), /service_tier/)
  assert.equal(existsSync(config), false)
  mkdirSync(config)
  writeFileSync(file, legacy)
  const { revision, roles } = JSON.parse(ok(read(project, '--plan')))
  assert.deepEqual(roles.worker, { ...full, model: 'gpt-5.6-luna' })
  const receipt = ok(read(project, '--apply', revision, lowerReview))
  assert.deepEqual(JSON.parse(ok(read())).roles.worker, JSON.parse(legacy).roles.worker)
  ok(read(project, '--restore', receipt.match(/sha256=(\w+)/)[1], receipt.match(/^Previous (.+)$/m)[1]))
  assert.deepEqual(JSON.parse(ok(read())), JSON.parse(legacy))
})

test('首次引导可预览、改选和取消，未保存时三类都用 Astra xhigh', t => {
  const { project, config, read } = fixture(t)
  const plan = (...args) => JSON.parse(ok(read(project, '--plan', ...args)))
  const initial = { initialized: false, revision: 'missing', update_plan: { enabled: null, revision: 'missing' },
    roles: { implementation: full, review: full, worker: full } }
  assert.deepEqual(plan(), initial)
  const preview = plan(lowerReview)
  assert.deepEqual(preview.roles, { ...initial.roles, review: JSON.parse(lowerReview).roles.review })
  assert.deepEqual(plan(), initial)
  assert.equal(existsSync(config), false)
  ok(read(project, '--apply', 'missing', lowerReview))
  assert.deepEqual(plan().roles, preview.roles)
  assert.deepEqual(JSON.parse(ok(read())), JSON.parse(lowerReview))
  fails(read(project, '--apply', 'missing', input), /conflict/i)
})

test('项目必须完成 setup，预览、仅安装角色、历史偏好和另一仓库均不放行', t => {
  const { project, other, read, install, init, config, file } = fixture(t)
  const ready = (p = project) => read(p, '--ready')
  const plan = () => JSON.parse(ok(read(project, '--plan')))
  const empty = JSON.stringify(defaults)
  fails(ready(), /setup-pstack/)
  fails(read(project, '--open', 'bro'), /setup-pstack/)
  assert.equal(plan().initialized, false)
  assert.equal(existsSync(config), false)
  fails(init(project, '{"version":1,"roles":{},"initialized":true}'), /invalid/i)
  ok(install())
  fails(ready(), /setup-pstack/)
  ok(init(project, lowerReview))
  fails(ready(), /setup-pstack/)
  const before = plan()
  fails(read(project, '--setup', 'missing', empty), /conflict/i)
  ok(read(project, '--setup', before.revision, empty))
  const active = JSON.parse(ok(ready()))
  assert.equal(active.initialized, true)
  assert.deepEqual(active.roles, before.roles)
  fails(ready(other), /setup-pstack/)
  assert.equal(existsSync(join(other, '.codex')), false)
  fails(read(project, '--apply', active.revision, '{"version":1,"roles":{},"initialized":true}'), /invalid/i)
  fails(read(project, '--open', '../bro'), /usage/i)
  assert.equal(JSON.parse(readFileSync(file)).initialized, true)
})

test('选择全默认值仍完成初始化，角色冲突不写完成标记，重跑不覆盖', t => {
  const { project, read, config, file } = fixture(t)
  const setup = rev => read(project, '--setup', rev, JSON.stringify(defaults))
  const role = join(config, 'agents', 'poteto-agent.toml')
  mkdirSync(join(config, 'agents'), { recursive: true })
  writeFileSync(role, 'local')
  const failed = setup('missing')
  assert.equal(failed.status, 1)
  assert.match(failed.stderr, /conflict/i)
  assert.equal(readFileSync(role, 'utf8'), 'local')
  assert.equal(existsSync(file), false)
  fails(read(project, '--ready'), /setup-pstack/)
  rmSync(role)
  assert.equal(ok(setup('missing')).match(/Installed /g).length, 4)
  const saved = JSON.parse(ok(read(project, '--ready')))
  assert.deepEqual(saved.roles, { implementation: full, review: full, worker: full })
  assert.equal(ok(setup(saved.revision)).match(/Unchanged /g).length, 4)
  const out = ok(read(project, '--apply', saved.revision, lowerReview))
  const updated = JSON.parse(ok(read(project, '--ready')))
  assert.deepEqual(updated.roles.review, JSON.parse(lowerReview).roles.review)
  ok(read(project, '--restore', updated.revision, out.match(/^Previous (.+)$/m)[1]))
  assert.deepEqual(JSON.parse(ok(read(project, '--ready'))), saved)
})

test('项目清单只改目标布尔值，保留注释、其他键和换行，回执可逐字节还原', t => {
  const { project, config, read, home } = fixture(t)
  mkdirSync(config)
  const path = join(config, 'config.toml')
  const run = (...args) => read(project, ...args)
  const preview = () => JSON.parse(ok(run('--plan')))
  for (const [source, expected] of [
    ['# keep\nmodel = "x"', '# keep\nmodel = "x"\n[tools.update_plan]\nenabled = true\n'],
    ['[tools.update_plan] # a\r\nenabled = false # b\r\n', '[tools.update_plan] # a\r\nenabled = true # b\r\n'],
    ['tools.update_plan.enabled=false', 'tools.update_plan.enabled=true'],
    ['[tools]\nupdate_plan = { enabled = false }', '[tools]\nupdate_plan = { enabled = true }'],
    ['[tools.update_plan]\n# comment', '[tools.update_plan]\nenabled = true\n# comment'],
    ['tools = { update_plan = {} }', 'tools = { update_plan = {enabled = true} }'],
    ['note = """\nenabled = false\n"""\n[other]\nenabled=false\n[tools.update_plan]\nenabled=false',
      'note = """\nenabled = false\n"""\n[other]\nenabled=false\n[tools.update_plan]\nenabled=true']
  ]) {
    writeFileSync(path, source)
    const before = preview()
    assert.equal(readFileSync(path, 'utf8'), source)
    const out = ok(run('--setup', before.revision, JSON.stringify(defaults), before.update_plan.revision))
    assert.equal(readFileSync(path, 'utf8'), expected)
    assert.equal(preview().update_plan.enabled, true)
    const receipt = out.match(/^PlanUndo (.+)$/m)[1]
    ok(run('--restore-plan', receipt))
    assert.equal(readFileSync(path, 'utf8'), source)
    fails(run('--restore-plan', receipt), /Conflict/)
  }
  assert.deepEqual(readdirSync(home), [])
})

test('清单可选择保持关闭，普通偏好修改不动原设置，拒绝过期的预览和撤销', t => {
  const { project, config, read } = fixture(t)
  mkdirSync(config)
  const path = join(config, 'config.toml')
  const run = (...args) => read(project, ...args)
  const preview = () => JSON.parse(ok(run('--plan')))
  const original = '[tools.update_plan]\nenabled = false\n'
  writeFileSync(path, original)
  const before = preview()
  assert.equal(before.update_plan.enabled, false)
  const setup = (rev, choice) => run('--setup', rev, JSON.stringify(defaults), choice)
  writeFileSync(path, original + '# new\n')
  fails(setup('missing', before.update_plan.revision), /Conflict/)
  assert.deepEqual(readdirSync(config), ['config.toml'])
  ok(setup('missing', 'keep'))
  ok(run('--apply', preview().revision, lowerReview))
  assert.equal(preview().update_plan.enabled, false)
  const ready = preview()
  const receipt = ok(setup(ready.revision, ready.update_plan.revision)).match(/^PlanUndo (.+)$/m)[1]
  assert.equal(preview().update_plan.enabled, true)
  const later = readFileSync(path, 'utf8') + '# later\n'
  writeFileSync(path, later)
  fails(run('--restore-plan', receipt), /Conflict/)
  assert.equal(readFileSync(path, 'utf8'), later)
})

test('不从项目链接读写工具配置，拒绝损坏的 TOML 且不回显内容', t => {
  const { project, config, read, other } = fixture(t)
  mkdirSync(config)
  const path = join(config, 'config.toml')
  const target = join(other, 'config.toml')
  writeFileSync(target, 'model = "untouched"')
  symlinkSync(target, path)
  fails(read(project, '--plan'), /symlink/)
  fails(read(project, '--setup', 'missing', JSON.stringify(defaults)), /symlink/)
  assert.equal(readFileSync(target, 'utf8'), 'model = "untouched"')
  rmSync(path)
  writeFileSync(path, 'invalid = fake-secret')
  const failed = read(project, '--plan')
  fails(failed, /Invalid project config/)
  assert.doesNotMatch(failed.stderr, /fake-secret/)
  assert.deepEqual(readdirSync(config), ['config.toml'])
})

test('再次引导只改选中字段，避免覆盖并发修改，可还原原配置', t => {
  const { project, config, file, read, init } = fixture(t)
  const plan = () => JSON.parse(ok(read(project, '--plan')))
  ok(init())
  const before = plan()
  assert.deepEqual(before.roles.review, full)
  assert.deepEqual(before.roles.worker, { ...full, model: 'test.1' })
  const patch = JSON.stringify({ version: 1, roles: { implementation: { reasoning_effort: 'medium' } } })
  const out = ok(read(project, '--apply', before.revision, patch))
  const after = plan()
  assert.deepEqual(after.roles, { ...before.roles,
    implementation: { ...prefs.roles.implementation, reasoning_effort: 'medium' } })
  assert.match(out, /Updated .*sha256=/)
  assert.ok(out.includes(after.revision))
  const previous = out.match(/^Previous (.+)$/m)[1]
  assert.deepEqual(JSON.parse(previous), prefs)
  assert.match(ok(read(project, '--apply', after.revision, patch)), /Unchanged/)
  fails(read(project, '--apply', before.revision, lowerReview), /conflict/i)
  fails(read(project, '--restore', before.revision, previous), /conflict/i)
  assert.deepEqual(plan(), after)
  ok(read(project, '--restore', after.revision, previous))
  assert.deepEqual(plan(), before)
  assert.deepEqual(readdirSync(config), ['pstack.json'])
  writeFileSync(file, 'broken')
  fails(read(project, '--plan'), /invalid/i)
  fails(read(project, '--apply', before.revision, patch), /invalid/i)
  assert.equal(readFileSync(file, 'utf8'), 'broken')
})

test('只接受显式的版本、已知角色和字段，格式错误不创建配置目录', t => {
  const { project, config, run, read, init } = fixture(t)
  fails(run('project-preferences.mjs'), /usage/i)
  for (const args of [['--init'], ['--force', input], ['--init', input, '--force']]) {
    fails(read(project, ...args), /usage/i)
  }
  fails(read(project, '--restore', 'missing', input), /usage/i)
  fails(read(project, '--apply', 'bad-revision', input), /usage/i)
  fails(read(project, '--apply', 'missing', '{}'), /invalid/i)
  fails(read(project, '--apply', '0'.repeat(64), input), /conflict/i)
  for (const invalid of ['', '{', 'null', '[]', '{}', '{"version":1,"roles":{"__proto__":{}}}',
    ...[{ ...prefs, version: 2 }, { ...prefs, allow: true }, { version: 1 }, { ...prefs, roles: [] },
      { ...prefs, roles: { other: {} } }, ...[null, [], { effort: 'low' }, { model: 1 },
        { model: '' }, { reasoning_effort: 'two words' }, { service_tier: '\n' }, { model: '$(cmd)' }
      ].map(review => ({ version: 1, roles: { review } }))
    ].map(value => JSON.stringify(value))
  ]) fails(init(project, invalid), /invalid/i)
  assert.equal(existsSync(config), false)
})

test('更新遇到已有的临时文件时保留两份原件', t => {
  const { project, config, file, init, read } = fixture(t)
  ok(init())
  const { revision } = JSON.parse(ok(read(project, '--plan')))
  const busy = join(config, '.pstack.json.tmp')
  writeFileSync(busy, 'in progress')
  const original = readFileSync(file)
  fails(read(project, '--apply', revision, lowerReview), /EEXIST/)
  assert.deepEqual(readFileSync(file), original)
  assert.equal(readFileSync(busy, 'utf8'), 'in progress')
})

test('角色和偏好均拒绝不安全路径、HOME 和 CODEX_HOME', t => {
  const { root, env, project, home, config, read, init, install } = fixture(t)
  const global = join(home, '.codex')
  mkdirSync(global)
  const alias = join(root, 'alias')
  symlinkSync(root, alias, 'dir')
  for (const path of ['.', '/', join(root, 'missing'), project + '/../project A',
    home, global, join(alias, 'project A')]) {
    for (const cmd of [read, init, install]) fails(cmd(path), /project|symlink|home/i)
  }
  for (const unsafe of [config, join(alias, 'project A/.codex'), join(config, 'agents')]) {
    env.CODEX_HOME = unsafe
    for (const cmd of [read, init, install]) fails(cmd(), /CODEX_HOME/)
  }
  assert.deepEqual(readdirSync(global), [])
  assert.deepEqual(readdirSync(project), [])
})

for (const kind of ['project', 'config', 'symlink', 'hardlink', 'directory']) {
  test('不读取或覆盖链接和异常文件 ' + kind, t => {
    const { root, home, config, project, file, read, init } = fixture(t)
    const target = join(home, 'pstack.json')
    writeFileSync(target, input)
    const path = kind === 'project' ? join(root, 'alias') : project
    if (kind === 'project') symlinkSync(project, path, 'dir')
    else if (kind === 'config') symlinkSync(home, config, 'dir')
    else {
      mkdirSync(config)
      if (kind === 'symlink') symlinkSync(target, file)
      if (kind === 'hardlink') linkSync(target, file)
      if (kind === 'directory') mkdirSync(file)
    }
    for (const cmd of [read, init, p => read(p, '--plan'),
      p => read(p, '--apply', 'missing', lowerReview)]) fails(cmd(path), /link|conflict/i)
    assert.equal(readFileSync(target, 'utf8'), input)
    assert.deepEqual(readdirSync(home), ['pstack.json'])
  })
}
