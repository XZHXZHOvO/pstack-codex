import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { enterConfig, installLocal, readLocal, updateLocal } from './project-files.mjs'

const file = 'pstack.json'
const roles = ['implementation', 'review', 'worker']
const defaults = { model: 'gpt-6.3-astra', reasoning_effort: 'xhigh' }
const storedFields = [...Object.keys(defaults), 'service_tier']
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
    if (!allowed(role, storedFields) ||
      Object.values(role).some(v => typeof v !== 'string' || !identifier.test(v))) throw invalid()
  }
  return value
}

function merge(current, patch) {
  const next = structuredClone(current)
  for (const [key, values] of Object.entries(patch.roles)) {
    next.roles[key] = { ...current.roles[key], ...values }
  }
  return next
}

function run(flag, project, mode, ...args) {
  const write = mode === '--apply' || mode === '--restore'
  const valid = mode === undefined || (mode === '--plan' && args.length <= 1) ||
    (mode === '--init' && args.length === 1) || (write && args.length === 2 &&
      (/^[a-f0-9]{64}$/.test(args[0]) || (mode === '--apply' && args[0] === 'missing')))
  if (flag !== '--project' || !project || !valid) {
    throw Error('Usage: node scripts/project-preferences.mjs --project <absolute-project-directory> ' +
      '[--plan [<patch>] | --apply <revision> <patch> | --restore <revision> <json> | --init <json>]')
  }
  const input = args.length ? parse(args.at(-1), mode) : { version: 1, roles: {} }
  if (mode !== '--restore' && Object.values(input.roles).some(role => 'service_tier' in role)) {
    throw Error('Invalid service_tier preference: Codex controls the service tier.')
  }
  const create = mode === '--init' || (mode === '--apply' && args[0] === 'missing')
  const bytes = enterConfig(project, { create }) && readLocal(file)
  const current = bytes ? parse(bytes, resolve(file)) : { version: 1, roles: {} }
  if (!mode) return console.log(JSON.stringify(current))

  const revision = bytes ? createHash('sha256').update(bytes).digest('hex') : 'missing'
  if (write && args[0] !== revision) throw Error('Conflict: preferences changed. Run --plan again.')
  const next = mode === '--init' || mode === '--restore' ? input : merge(current, input)
  if (mode === '--plan') {
    // 保留旧文件里的 service_tier，派发只取模型与推理强度。
    const effective = {}
    for (const key of roles) {
      const { model, reasoning_effort } = { ...defaults, ...next.roles[key] }
      effective[key] = { model, reasoning_effort }
    }
    return console.log(JSON.stringify({ revision, roles: effective }))
  }

  const content = JSON.stringify(next, null, 2) + '\n'
  if (!bytes) return installLocal(file, content)
  if (isDeepStrictEqual(current, next)) return console.log('Unchanged', resolve(file))
  if (mode === '--init') throw Error('Conflict: refusing to overwrite ' + resolve(file))
  updateLocal(file, bytes, content)
  console.log('Previous', JSON.stringify(current))
}

try {
  run(...process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
