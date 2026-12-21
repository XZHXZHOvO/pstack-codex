### Recall selection

For a multi-chat search, pin a fixed interval in the user's time zone. Use the latest activity time, from `since` inclusive to `until` exclusive. For all available history use the Unix epoch through the search cutoff. Skip the current chat, workers, tests and evaluations. A title search alone cannot establish coverage.

Use `node "<package>/scripts/history-scope.mjs"` with a single JSON object on stdin for local selection. Supply only normalized metadata, never user text, previews or commands. Use verified absolute roots, UTC epoch **milliseconds**, and `kind` of `main`, `subagent`, `test` or `eval`. Example with synthetic values:

```json
{"hostId":"local","root":"/work/demo","currentId":"now","since":1704067200000,"until":1704672000000,"threads":[{"hostId":"local","root":"/work/demo","id":"prior","updatedAt":1704153600000,"kind":"main"}]}
```

The helper returns eligible IDs newest first and a count of unverified entries. It reads no chats and grants no access. Recheck identity before reading. If local execution or metadata transfer is unavailable, apply the same checks in memory. Exclude unverified candidates and report partial coverage. Never treat an unknown field as a match. Apply the requested topic and dates to the relevant messages as well.
