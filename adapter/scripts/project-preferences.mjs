import { resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { enterConfig, installLocal, readLocal } from './project-files.mjs'

const file = 'pstack.json'
const roles = ['implementation', 'review', 'worker']
const fields = ['model', 'reasoning_effort', 'service_tier']
const identifier = /^[A-Za-z0-9][A-Za-z0-9._:+/-]{0,127}$/

function allowed(obj, names) {
  return obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).every(key => names.includes(key))
}

function parse(text, source) {
  const invalid = () => Error('Invalid ' + source + ': expected version 1 and role preferences with identifier values')
  let value
  try {
    value = JSON.parse(text)
  } catch {
    throw invalid()
  }
  if (!allowed(value, ['version', 'roles']) || value.version !== 1 || !allowed(value.roles, roles)) throw invalid()
  for (const role of Object.values(value.roles)) {
    if (!allowed(role, fields) ||
      Object.values(role).some(v => typeof v !== 'string' || !identifier.test(v))) throw invalid()
  }
  return value
}

function run(flag, project, ...extra) {
  if (flag !== '--project' || !project || (extra.length && (extra.length !== 2 || extra[0] !== '--init'))) {
    throw Error('Usage: node scripts/project-preferences.mjs --project <absolute-project-directory> [--init <json>]')
  }
  const desired = extra.length ? parse(extra[1], '--init') : undefined
  const bytes = enterConfig(project, { create: !!desired }) && readLocal(file)
  const current = bytes ? parse(bytes, resolve(file)) : undefined
  if (!desired) console.log(JSON.stringify(current ?? { version: 1, roles: {} }))
  else if (!current) installLocal(file, JSON.stringify(desired, null, 2) + '\n')
  else if (isDeepStrictEqual(current, desired)) console.log('Unchanged', resolve(file))
  else throw Error('Conflict: refusing to overwrite ' + resolve(file))
}

try {
  run(...process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
