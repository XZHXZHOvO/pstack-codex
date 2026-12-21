// Classify one normalized snapshot. Only the caller can verify evidence and permissions.
import { readFileSync } from 'node:fs'

const [, , mode = 'check'] = process.argv
if (!['check', 'threads-only', 'drive'].includes(mode) || process.argv.length > 3) {
  throw Error('Usage: pr-babysit.mjs [check|threads-only|drive] < snapshot.json')
}

const count = n => Number.isSafeInteger(n) && n >= 0
const sha = value => typeof value === 'string' && /^[0-9a-f]{40}([0-9a-f]{24})?$/.test(value)

function classify(pr) {
  if (['closed', 'merged'].includes(pr?.state)) return pr.state
  if (['denied', 'cancelled', 'deadline'].includes(pr?.gate)) return pr.gate
  if (pr?.state !== 'open' || !sha(pr.head) || !sha(pr.evidenceHead)) return 'unknown'
  if (pr.evidenceHead !== pr.head) return 'stale-head'
  if (['conflict', 'behind'].includes(pr.base)) return pr.base
  if (['human', 'draft', 'approval', 'changes-requested'].includes(pr.gate)) return pr.gate
  if (pr.base !== 'current' || pr.gate !== 'clear') return 'unknown'

  if (pr.threadsComplete !== true || !count(pr.unresolved)) return 'unknown'
  if (pr.unresolved > 0) return 'threads'
  if (mode === 'threads-only') return 'threads-clear'

  const { checks } = pr
  if (pr.checksComplete !== true || !Array.isArray(checks) || !checks.length) return 'unknown'
  if (checks.some(c => !sha(c?.head))) return 'unknown'
  if (checks.some(c => c.head !== pr.head)) return 'stale-head'
  if (checks.some(c => !['passed', 'pending', 'failed', 'flake'].includes(c.result))) return 'unknown'
  if (checks.some(c => c.result === 'failed')) return 'failed'
  const flakes = checks.filter(c => c.result === 'flake')
  if (flakes.some(c => !count(c.reruns))) return 'unknown'
  if (flakes.some(c => c.reruns > 0)) return 'retry-exhausted'
  if (flakes.length) return 'flake'
  if (checks.some(c => c.result === 'pending')) return 'pending'
  return 'ready'
}

let snapshot
try {
  snapshot = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  throw Error('Expected one JSON snapshot on stdin')
}
const status = classify(snapshot)
const steps = { threads: 'triage', failed: 'diagnose', flake: 'check-authorization', pending: 'wait' }
const next = mode === 'check' ? 'report' : steps[status] ?? 'report'
console.log(JSON.stringify({ mode, status, next }))
