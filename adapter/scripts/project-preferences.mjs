import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { enterConfig, installLocal, readLocal, updateLocal } from './project-files.mjs'
import { planStatus, preparePlan, restorePlan } from './plan-config.mjs'

const file = 'pstack.json'
const roles = ['implementation', 'review', 'worker']
const defaults = { model: 'gpt-6.3-astra', reasoning_effort: 'xhigh' }
const storedFields = [...Object.keys(defaults), 'service_tier']
const identifier = /^[A-Za-z0-9][A-Za-z0-9._:+/-]{0,127}$/

function allowed(obj, names) {
  return obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).every(key => names.includes(key))
}

function parse(text, source, stored = false) {
  const invalid = () => Error('Invalid ' + source + ': expected version 1 and role preferences with identifier values')
  let value
  try {
    value = JSON.parse(text)
  } catch {
    throw invalid()
  }
  const keys = stored ? ['version', 'roles', 'initialized'] : ['version', 'roles']
  if (!allowed(value, keys) || value.version !== 1 || !allowed(value.roles, roles) ||
    ('initialized' in value && value.initialized !== true)) throw invalid()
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
  const write = ['--setup', '--apply', '--restore'].includes(mode)
  const open = mode === '--open'
  const configRevision = mode === '--setup' && args.length === 3 ? args.pop() : undefined
  if (configRevision !== undefined && !/^(?:missing|keep|[a-f0-9]{64})$/.test(configRevision)) {
    throw Error('Invalid config.toml revision. Run --plan again.')
  }
  const valid = mode === undefined || (mode === '--plan' && args.length <= 1) ||
    (mode === '--restore-plan' && args.length === 1 && /^[a-f0-9]{64}\.[a-f0-9]{64}\.\d+\.\d+\.[05]$/.test(args[0])) ||
    (mode === '--ready' && args.length === 0) ||
    (open && args.length === 1 && /^[a-z0-9][a-z0-9-]*$/.test(args[0])) ||
    (mode === '--init' && args.length === 1) || (write && args.length === 2 &&
      (/^[a-f0-9]{64}$/.test(args[0]) || (mode !== '--restore' && args[0] === 'missing')))
  if (flag !== '--project' || !project || !valid) {
    throw Error('Usage: node scripts/project-preferences.mjs --project <absolute-project-directory> ' +
      '[--ready | --open <skill> | --plan [<patch>] | --setup <revision> <patch> [<config-revision>|keep] | --restore-plan <receipt> | ' +
      '--apply <revision> <patch> | --restore <revision> <json> | --init <json>]')
  }
  if (mode === '--restore-plan') {
    if (!enterConfig(project)) throw Error('Missing project config.toml')
    return restorePlan(args[0])
  }
  const input = args.length && !open ? parse(args.at(-1), mode, mode === '--restore') : { version: 1, roles: {} }
  if (mode !== '--restore' && Object.values(input.roles).some(role => 'service_tier' in role)) {
    throw Error('Invalid service_tier preference: Codex controls the service tier.')
  }
  const create = mode === '--init' || (write && args[0] === 'missing')
  const inConfig = enterConfig(project, { create })
  const bytes = inConfig && readLocal(file)
  const current = bytes ? parse(bytes, resolve(file), true) : { version: 1, roles: {} }
  if (!mode) return console.log(JSON.stringify(current))
  const initialized = current.initialized === true
  if (!initialized && (open || mode === '--ready' || (mode === '--restore' && input.initialized))) {
    throw Error('Project setup required. Run $pstack-codex:setup-pstack in the target project first.')
  }
  if (open) {
    const path = new URL('../skills/' + args[0] + '/workflow.md', import.meta.url)
    return process.stdout.write(readFileSync(path))
  }

  const revision = bytes ? createHash('sha256').update(bytes).digest('hex') : 'missing'
  if (write && args[0] !== revision) throw Error('Conflict: preferences changed. Run --plan again.')
  const next = mode === '--init' || mode === '--restore' ? input : merge(current, input)
  if (mode === '--plan' || mode === '--ready') {
    // 保留旧文件里的 service_tier，派发只取模型与推理强度。
    const effective = {}
    for (const key of roles) {
      const { model, reasoning_effort } = { ...defaults, ...next.roles[key] }
      effective[key] = { model, reasoning_effort }
    }
    return console.log(JSON.stringify({ initialized, revision, roles: effective, update_plan: planStatus(inConfig) }))
  }

  if (mode === '--setup') {
    // 先检查配置冲突，角色和工具设置就绪后才写入完成标记。
    const applyPlan = preparePlan(configRevision)
    const installer = fileURLToPath(new URL('./install-agents.mjs', import.meta.url))
    execFileSync(process.execPath, [installer, '--project', project], { stdio: 'inherit' })
    applyPlan()
    next.initialized = true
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
