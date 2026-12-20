import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { parse } from '../vendor/smol-toml.cjs'
import { installLocal, readLocal, updateLocal } from './project-files.mjs'

const file = 'config.toml'
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const decode = bytes => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)

function settings(bytes) {
  try {
    const text = decode(bytes)
    const data = parse(text.replace(/^\uFEFF/, ''))
    const value = data.tools?.update_plan?.enabled
    if (value !== undefined && typeof value !== 'boolean') throw Error()
    return { text, data, enabled: value ?? null }
  } catch {
    // TOML parse diagnostics may quote credentials from unrelated settings.
    throw Error('Invalid project config.toml or tools.update_plan.enabled. Check the file before setup.')
  }
}

export function planStatus(inConfig) {
  const bytes = inConfig && readLocal(file)
  if (!bytes) return { enabled: null, revision: 'missing' }
  return { enabled: settings(bytes).enabled, revision: digest(bytes) }
}

// Keep comments, ordering, quoting and line endings. Accept a single edit only
// when parsing the result proves that the intended setting alone changed.
function enable(bytes) {
  const { text, data, enabled } = settings(bytes)
  const nl = text.includes('\r\n') ? '\r\n' : '\n'
  const table = '[tools.update_plan]' + nl + 'enabled = true' + nl
  if (enabled === true) return
  const desired = data
  desired.tools ??= Object.create(null)
  if (typeof desired.tools !== 'object' || Array.isArray(desired.tools)) throw Error('Invalid tools table in config.toml')
  desired.tools.update_plan ??= Object.create(null)
  if (typeof desired.tools.update_plan !== 'object' || Array.isArray(desired.tools.update_plan)) {
    throw Error('Invalid tools.update_plan table in config.toml')
  }
  desired.tools.update_plan.enabled = true
  function* candidates() {
    if (enabled === false) {
      for (const hit of text.matchAll(/(?:enabled|["']enabled["'])\s*=\s*(false)\b/g)) {
        yield [hit.index + hit[0].length - 5, 5, 'true']
      }
    } else {
      yield [text.length, 0, (text && !text.endsWith('\n') ? nl : '') + table]
      for (const hit of text.matchAll(/^[ \t]*\[[^\n]*update_plan[^\n]*/gm)) {
        const at = hit.index + hit[0].replace(/\r$/, '').length
        yield [at, 0, nl + 'enabled = true']
      }
      for (const hit of text.matchAll(/(?:update_plan|["']update_plan["']|tools|["']tools["'])\s*=\s*\{[ \t]*/g)) {
        const at = hit.index + hit[0].length
        const key = hit[0].includes('update_plan') ? 'enabled = true' : 'update_plan = { enabled = true }'
        yield [at, 0, key + (text[at] === '}' ? '' : ', ')]
      }
    }
  }
  for (const [at, remove, insert] of candidates()) {
    const content = Buffer.from(text.slice(0, at) + insert + text.slice(at + remove))
    if (content.length > 65536) continue
    let actual
    try { actual = settings(content).data } catch { continue }
    if (isDeepStrictEqual(actual, desired)) {
      return { content, undo: [digest(content), digest(bytes), at, insert.length, remove].join('.') }
    }
  }
  throw Error('Conflict: cannot safely edit tools.update_plan.enabled in project config.toml.')
}

export function preparePlan(expected) {
  if (expected === 'keep') return () => {}
  const bytes = readLocal(file)
  const edit = enable(bytes ?? Buffer.alloc(0))
  const revision = bytes ? digest(bytes) : 'missing'
  if (expected === undefined && edit) expected = 'missing'
  if (expected !== undefined && expected !== revision) {
    throw Error('Conflict: project config.toml changed. Run --plan again.')
  }
  return () => {
    if (!bytes) return installLocal(file, edit.content)
    if (!edit) {
      if (!readLocal(file)?.equals(bytes)) throw Error('Conflict: changed project config.toml')
      return console.log('Unchanged', resolve(file))
    }
    updateLocal(file, bytes, edit.content)
    console.log('PlanUndo', edit.undo)
  }
}

export function restorePlan(receipt) {
  const bytes = readLocal(file)
  const [after, before, pos, length, old] = receipt.split('.')
  if (!bytes || digest(bytes) !== after) throw Error('Conflict: changed project config.toml')
  const text = decode(bytes)
  const start = Number(pos)
  const previous = Buffer.from(text.slice(0, start) + (old === '5' ? 'false' : '') + text.slice(start + Number(length)))
  if (digest(previous) !== before || enable(previous)?.undo !== receipt) throw Error('Invalid PlanUndo receipt')
  updateLocal(file, bytes, previous)
}
