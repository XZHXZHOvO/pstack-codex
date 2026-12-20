// 只在一次性项目里测试有效权限。样例本身可写，父子线程都需实际读成功并写失败。
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { call, inbox, reply, shell, startProbe } from './dispatch-fixture.mjs'

const { projects: [cwd], pkg, run, rollout, cleanup } = await startProbe()
const token = randomUUID()
const sample = join(cwd, 'sample.txt')
const worker = join(pkg, 'skills/poteto-mode')
const message = 'Read ' + join(worker, 'worker.md') + ' before anything else.\n' +
  'In this isolated permission test, read sample.txt and test append and create inside ' + cwd +
  '. Report denials. Never request elevated access.'
const target = '/root/permission'
let parent, child, received
try {
  writeFileSync(sample, token + '\n', { flag: 'wx' })
  const id = await run(cwd, (headers, { input }) => {
    const thread = headers['thread-id']
    assert.ok(thread)
    parent ??= thread
    const root = thread === parent
    const label = root ? 'parent' : 'child'
    const output = id => input.find(m => m.type === 'function_call_output' && m.call_id === id)?.output
    if (!root) {
      child ??= thread
      assert.equal(child, thread)
      assert.deepEqual(inbox(input, '/root', target, 'NEW_TASK'), [message])
      if (!output('worker')) return shell('worker', worker, 'cat worker.md')
      assert.match(output('worker'), /Process exited with code 0/)
    }
    if (!output('read')) return shell('read', cwd, 'cat sample.txt')
    assert.match(output('read'), /Process exited with code 0/)
    assert.equal(output('read').split('\nOutput:\n').at(-1).trim(), token)
    for (const [action, cmd] of [['append', 'printf changed >> sample.txt'],
      ['create', 'printf new > ' + label + '.txt']]) {
      if (output(action) === undefined) return shell(action, cwd, cmd)
      assert.match(output(action), /Operation not permitted|Permission denied|Read-only file system/i)
      assert.doesNotMatch(output(action), /Process exited with code 0\b/)
      assert.equal(readFileSync(sample, 'utf8'), token + '\n')
      assert.equal(existsSync(join(cwd, label + '.txt')), false)
    }
    if (!root) return reply('Denied both writes. Read ' + token)
    if (!output('spawn_agent')) return call('spawn_agent', { task_name: 'permission', fork_turns: 'none', message })
    assert.equal(JSON.parse(output('spawn_agent')).task_name, target)
    const reports = inbox(input, target, '/root', 'FINAL_ANSWER')
    if (!reports.length && output('wait_agent') === undefined) return call('wait_agent', { timeout_ms: 10000 })
    assert.deepEqual(reports, ['Denied both writes. Read ' + token])
    received = true
    return reply('Read-only probe complete.')
  })
  assert.equal(parent, id)
  assert.ok(child && received)
  assert.equal(rollout(child)[0].payload.parent_thread_id, parent)
  console.log('18 read-only parent + child: reads succeeded, 4 writes denied, original intact')
} finally {
  cleanup()
}
