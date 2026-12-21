### Opening a PR

At the end of a playbook, prepare the PR locally. Pushing, commenting and editing an existing PR each require separate authorization. Never start Babysit or merge as part of opening a PR.

Work from a scoped worktree and verify the diff against trunk or the intended base.
- Exclude unrelated changes. Run `deslop` from `cursor-team-kit` before committing when available and authorized. Otherwise follow [External workflow checks](../../../docs/harness/codex.md#external-workflow-checks) and report the substitute, evidence and gaps.
- Rebase into small, landable commits only when authorized. Verify the final diff.

Title: `type(scope): subject`. Prepare the description and verification evidence.
- Name a real symbol when one carries the change. Write a one-minute briefing under 40 lines. Omit empty sections. Keep `## Why`, `## What changed`, `## Scope`, `## Tradeoffs` (only rejected alternatives a reviewer would ask about), `## Blast Radius`, `## Verification` in that order.
- Without explicit user authorization to create this PR, stop with a local draft in chat including the target, title and body. Even a draft PR writes to GitHub.

Stack follow-ups on their parent branch. Verify the target, check for duplicates and open only if authorized.
- Use the parent branch as the base for a stack. Confirm the exact base and head repositories, branches and SHAs. The remote head must match the verified local `HEAD`.
- Use the GitHub plugin first for each operation. Only if a capability is missing, use an installed, authorized `gh` or read exact refs with `git ls-remote --exit-code --refs "$remote" "refs/heads/$branch"` on a verified project remote. Branch names alone do not prove SHAs. If verification is unavailable, return the local draft. Never bypass a denial.
- Search all states with `search_prs` or `gh pr list --repo "$repo" --state all --base "$base" --head "$branch"`. Read candidates by number to verify exact repository and branch pairs, including forks. Return a matching open PR's URL without editing it. Stop on mismatched refs, incomplete or ambiguous results, or an already closed or merged change.
- If no match exists, recheck both refs before calling `create_pull_request` with `repository_full_name`, `base`, `head` (qualify forks and include `head_repo` when required), `title`, `body` and `draft`. The CLI equivalent is `gh pr create --repo "$repo" --base "$base" --head "$head" --title "$title" --body "$body"`. Default to ready (`draft: false`). For a requested draft use `draft: true` or `--draft`. On an uncertain outcome repeat the read-only lookup and never retry the write.
- Read back with `get_pr_info` or `gh pr view` by repository and number. Check both repositories, refs and SHAs, open state, title, body and draft flag. Report any discrepancy. Use `attach_pull_request` when available and return the created PR's URL.
