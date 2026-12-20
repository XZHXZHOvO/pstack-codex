import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { enterConfig, installLocal, readLocal } from './project-files.mjs'

const roles = ['poteto-agent.toml', 'comment-sicko.toml']

function install(flag, project, ...extra) {
  if (flag !== '--project' || !project || extra.length) {
    throw Error('Usage: node scripts/install-agents.mjs --project <absolute-project-directory>')
  }
  const templates = roles.map(name => ({
    name, bytes: readFileSync(new URL('../templates/agents/' + name, import.meta.url))
  }))
  enterConfig(project, { create: true, agents: true })
  const conflicts = []
  const pending = []
  for (const role of templates) {
    const current = readLocal(role.name)
    if (!current) pending.push(role)
    else if (!current.equals(role.bytes)) conflicts.push('Conflict: refusing to overwrite ' + resolve(role.name))
    else console.log('Unchanged', resolve(role.name))
  }

  if (conflicts.length) throw Error(conflicts.join('\n'))
  for (const { name, bytes } of pending) installLocal(name, bytes)
}

try {
  install(...process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
