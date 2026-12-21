// 只向临时 CODEX_HOME 安装。使用真实 CLI 和 App Server 检查发现结果，无模型调用。
import { openProbe } from '../tests/skill-probe.mjs'
import { publicSkills } from './adapt-skills.mjs'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const reference = process.argv.includes('--reference')
const exe = process.argv.slice(2).find(arg => arg !== '--reference') || 'codex'
const sourceRoot = reference ? realpathSync(join(root, '../cursor-plugins')) : root
const market = reference ? 'cursor-plugins' : JSON.parse(readFileSync(join(root, '.agents/plugins/marketplace.json'))).name
const name = 'pstack'
const id = name + '@' + market
const pkg = reference ? join(sourceRoot, 'harness/pstack/claude-code') : join(root, 'dist/pstack-codex')
const lock = JSON.parse(readFileSync(join(root, 'upstream.lock')))
const version = reference ? lock.version : readFileSync(join(root, 'adapter/VERSION'), 'utf8').trim()
const names = readdirSync(join(pkg, 'skills')).sort()
assert.equal(names.length, lock.skillCount)
const home = realpathSync(mkdtempSync(join(tmpdir(), 'pstack-check-')))
const codexHome = join(home, '.codex')
const env = { HOME: home, CODEX_HOME: codexHome, TMPDIR: join(home, 'tmp'), PATH: process.env.PATH, LANG: 'en_US.UTF-8' }
const options = { cwd: home, env }
const cli = (...args) => execFileSync(exe, args, { ...options, encoding: 'utf8', timeout: 30000 }).trim()
const list = () => JSON.parse(cli('plugin', 'list', '--marketplace', market, '--available', '--json'))

async function discover(probe) {
  const server = spawn(exe, ['app-server', '--stdio'], { ...options, stdio: ['pipe', 'pipe', 'inherit'] })
  const closed = once(server, 'close')
  const lines = createInterface({ input: server.stdout })[Symbol.asyncIterator]()
  const timer = setTimeout(() => server.kill('SIGKILL'), 90000)
  async function nextMessage() {
    const line = await lines.next()
    if (line.done) throw Error('App Server stopped unexpectedly')
    return JSON.parse(line.value)
  }
  async function request(id, method, params) {
    server.stdin.write(JSON.stringify({ id, method, params }) + '\n')
    if (id === undefined) return
    for (;;) {
      const msg = await nextMessage()
      if (msg.id !== id) continue
      if (msg.error) throw Error(JSON.stringify(msg.error))
      return msg.result
    }
  }
  try {
    const init = await request(1, 'initialize', { capabilities: { experimentalApi: true }, clientInfo: {name: 'pstack_check', version: '1.0'} })
    assert.equal(realpathSync(init.codexHome), codexHome)
    await request(undefined, 'initialized', {})
    const { data } = await request(2, 'skills/list', {cwds: [home], forceReload: true})
    assert.equal(data.length, 1)
    assert.deepEqual(data[0].errors, [])
    const discovered = data[0].skills.filter(s => s.pluginId === id)
    const expected = reference ? names : publicSkills
    assert.deepEqual(discovered.map(s => s.name).sort(), expected.map(n => name + ':' + n).sort())
    const answer = (id, result) => server.stdin.write(JSON.stringify({ id, result }) + '\n')
    await probe.exercise(discovered, request, nextMessage, home, reference, answer)
    return discovered
  } finally {
    server.stdin.end()
    server.kill()
    await closed
    clearTimeout(timer)
  }
}

let probe
try {
  mkdirSync(codexHome)
  mkdirSync(env.TMPDIR)
  console.log(cli('--version'), id)
  cli('plugin', 'marketplace', 'add', sourceRoot)
  const before = list()
  assert.equal(before.installed.length, 0)
  assert.ok(before.available.some(p => p.pluginId === id && realpathSync(p.source.path) === pkg))
  cli('plugin', 'add', id)
  const plugin = list().installed.find(p => p.pluginId === id)
  assert.ok(plugin?.installed && plugin.enabled, 'Plugin must be installed and enabled')
  assert.equal(plugin.version, version)
  assert.equal(realpathSync(plugin.source.path), pkg)
  const cache = join(codexHome, 'plugins/cache', market, name, version, 'skills')
  if (!reference) {
    // 只信任本次隔离实验新建的 Git 项目，让下一会话可以加载项目配置。
    const project = join(home, 'setup project')
    mkdirSync(project)
    execFileSync('git', ['init', '-q'], { ...options, cwd: project })
    appendFileSync(join(codexHome, 'config.toml'), '\n[projects.' + JSON.stringify(project) + ']\ntrust_level = "trusted"\n')
  }
  probe = await openProbe(codexHome)
  const skills = await discover(probe)
  for (const skill of skills) {
    const dir = skill.name.slice(name.length + 1)
    assert.ok(skill.enabled, skill.name)
    assert.equal(realpathSync(skill.path), join(cache, dir, 'SKILL.md'))
  }
  for (const dir of names) {
    for (const file of ['SKILL.md', ...(!reference && dir !== 'setup-pstack' ? ['workflow.md'] : [])]) {
      assert.deepEqual(readFileSync(join(cache, dir, file)), readFileSync(join(pkg, 'skills', dir, file)), dir + '/' + file)
    }
  }
  console.log('Installed and enabled. skills/list:', skills.length, 'verified. Entry:', skills.find(s => s.name.endsWith(':poteto-mode')).name)
} finally {
  probe?.close()
  rmSync(home, {recursive: true, force: true})
}
