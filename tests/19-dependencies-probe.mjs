// 只验证可发现性。临时清单包装锁定提交中的三份 Skill，不执行套件内代码。
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { reply, root, startProbe } from './dispatch-fixture.mjs'

const { commit } = JSON.parse(readFileSync(join(root, 'upstream.lock')))
const names = ['deslop', 'control-ui', 'control-cli']
const kit = 'cursor-team-kit'
const { projects: [cwd], options, cli, run, cleanup } = await startProbe()

async function check(expected) {
  await run(cwd, (_, { input }) => {
    const lines = input.flatMap(m => m.content?.flatMap(c => c.text?.split('\n') ?? []) ?? [])
    const present = name => lines.some(line => line.startsWith('- ' + name + ':'))
    assert.ok(present('pstack:poteto-mode'))
    assert.ok(present('pstack:teach'))
    assert.equal(present('pstack:unslop'), false)
    for (const name of names) {
      assert.equal(present('pstack:' + name), false)
      assert.equal(present(kit + ':' + name), expected, name)
    }
    return reply('Catalog checked.')
  })
  console.log('19', names.join(', '), expected ? 'visible via temporary test manifest' : 'absent in clean install')
}

try {
  await check(false)
  const market = join(options.cwd, 'kit-market')
  const put = (path, body) => {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, body)
  }
  put(join(market, '.agents/plugins/marketplace.json'), JSON.stringify({
    name: 'kit-test', plugins: [{ name: kit, source: { source: 'local', path: './kit' },
      policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' }, category: 'Developer Tools' }]
  }))
  put(join(market, 'kit/.codex-plugin/plugin.json'), JSON.stringify({
    name: kit, version: '0.0.1', description: 'Discovery test only', skills: './skills/'
  }))
  for (const name of names) {
    const path = 'skills/' + name + '/SKILL.md'
    const bytes = execFileSync('git', ['-C', join(root, '../cursor-plugins'), 'show', commit + ':' + kit + '/' + path])
    put(join(market, 'kit', path), bytes)
  }
  cli('plugin', 'marketplace', 'add', market)
  cli('plugin', 'add', kit + '@kit-test')
  await check(true)
} finally {
  cleanup()
}
