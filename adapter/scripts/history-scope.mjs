// Select from supplied metadata only. The caller verifies each identity again before reading.
import { readFileSync } from 'node:fs'
import { posix, win32 } from 'node:path'

const identifier = s => typeof s === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:@-]*$/.test(s)
const time = t => Number.isSafeInteger(t) && t >= 0 && t <= 8640000000000000
function absolute(root) {
  if (typeof root !== 'string' || /[\0\r\n]/.test(root)) return false
  const path = /^[a-z]:\\/i.test(root) ? win32 : posix
  return path.isAbsolute(root) && path.normalize(root) === root
}

function select({ hostId, root, currentId, since, until, threads }) {
  if (!identifier(hostId) || !absolute(root) || !identifier(currentId) ||
      !time(since) || !time(until) || until <= since || !Array.isArray(threads)) throw Error()

  const latest = new Map()
  const excluded = new Set()
  let unverified = 0
  for (const entry of threads) {
    const { id, hostId: host, root: project, updatedAt, kind } = entry ?? {}
    if (!identifier(host) || !identifier(id)) {
      unverified++
      continue
    }
    if (host !== hostId || id === currentId) continue
    if (!absolute(project) || !time(updatedAt) || !['main', 'subagent', 'test', 'eval'].includes(kind)) {
      unverified++
      excluded.add(id)
    } else if (project !== root || kind !== 'main') {
      excluded.add(id)
    } else if (!latest.has(id) || latest.get(id) < updatedAt) {
      latest.set(id, updatedAt)
    }
  }
  for (const id of latest.keys()) if (excluded.has(id)) unverified++
  const ids = [...latest]
    .filter(([id, at]) => !excluded.has(id) && since <= at && at < until)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([id]) => id)
  return { ids, unverified }
}

try {
  if (process.argv.length !== 2) throw Error()
  console.log(JSON.stringify(select(JSON.parse(readFileSync(0, 'utf8')))))
} catch {
  // JSON parse errors may quote private input.
  console.error('Expected one metadata scope on stdin. See Session history in the Codex guide.')
  process.exitCode = 1
}
