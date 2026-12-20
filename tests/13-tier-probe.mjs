// 对照默认父任务与临时配置的 priority。仅请求本机回环，绝不向派发工具传未声明字段。
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { childRequest } from './child-request.mjs'
import { startProbe } from './dispatch-fixture.mjs'

const probe = await startProbe()
try {
  const config = join(probe.options.env.CODEX_HOME, 'config.toml')
  for (const tier of [undefined, 'priority']) {
    if (tier) writeFileSync(config, 'service_tier = "priority"\n' + readFileSync(config, 'utf8'))
    const { initial, spawn, request, child } = await childRequest(probe, 'worker', 'Start a worker with defaults.')
    const advertised = /Service tiers:/i.test(spawn.description)
    assert.equal(spawn.parameters.properties.service_tier, undefined, 'Recheck tier override support')
    assert.equal(initial.service_tier, tier)
    assert.equal(request.service_tier, tier)
    console.log('13 tiers in description=' + advertised, 'spawn field=absent',
      'parent=' + (initial.service_tier ?? 'omitted'), 'request=' + (request.service_tier ?? 'omitted'),
      'child=' + child)
  }
} finally {
  probe.cleanup()
}
