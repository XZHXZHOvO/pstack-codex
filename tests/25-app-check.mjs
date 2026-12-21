// 只把工作流里的虚构示例放入第 15 项创建的临时项目，再验证撤销。
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export async function probeWorkflow({ request, cwd, skills }) {
  const project = join(cwd, 'setup project')
  const entry = skills.find(s => s.name.endsWith(':poteto-mode'))
  const body = readFileSync(join(dirname(entry.path), '../automate-me/workflow.md'), 'utf8')
  const example = body.match(/```markdown\n(---\nname: jay-mode\n[\s\S]+?\n)```/)[1]
  const folder = join(project, '.agents/skills/jay-mode')
  const path = join(folder, 'SKILL.md')
  async function lookup(id, dir) {
    const { data: [list] } = await request(id, 'skills/list', { cwds: [dir], forceReload: true })
    assert.deepEqual(list.errors, [])
    return list.skills.filter(s => s.name === 'jay-mode')
  }
  assert.deepEqual(await lookup(250, project), [])
  mkdirSync(folder, { recursive: true })
  writeFileSync(path, example, { flag: 'wx' })
  try {
    const matches = await lookup(251, project)
    assert.equal(matches.length, 1)
    assert.equal(matches[0].path, path)
    assert.equal(matches[0].enabled, true)
    assert.equal(matches[0].description, JSON.parse(example.match(/^description: (.*)$/m)[1]))
    assert.deepEqual(await lookup(252, cwd), [])
  } finally {
    assert.equal(readFileSync(path, 'utf8'), example)
    unlinkSync(path)
    rmdirSync(folder)
  }
  assert.deepEqual(await lookup(253, project), [])
  console.log('25 Verified project-only discovery and removal of the synthetic mode skill.')
}
