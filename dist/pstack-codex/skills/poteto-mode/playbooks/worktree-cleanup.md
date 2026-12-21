### Worktree and simulator cleanup

1. Snapshot the requested scope. For worktrees use only local Git evidence. Get paths and revisions from `git worktree list --porcelain -z` in the verified repository. Never run the upstream audit script or search chat history. For a disk space request, record free space on the affected volume.
2. Identify candidates. Keep the main, current, locked and detached worktrees. For each remaining path in scope, verify that its tip is an ancestor of the confirmed base with `git merge-base --is-ancestor`. Keep anything unmerged or uncertain.
3. Verify usage. Check the user's stated usage and known active assignments. Keep active worktrees and those whose use is unknown. Missing chat records never establish inactivity.
4. Protect local work. Run `git --no-optional-locks -C "<path>" status --porcelain --untracked-files=all --ignored --ignore-submodules=none`. Keep any worktree with changes, untracked or ignored files, or an incomplete check. An audit alone authorizes no removals.
5. Remove only paths explicitly authorized by the user. Recheck the path, revision, status and eligibility immediately before each `git worktree remove -- "<path>"`. Stop on drift or failure. Never force removal, delete leftovers or prune unrelated entries. Re-list to verify.
6. Handle simulators separately. Only on explicit request, list simulators or runtimes with the available platform tools. Remove only confirmed idle targets by individually authorized ID and verify the result. Leave Cursor data, caches and other user files untouched.

Report what changed, what was retained and why, and any verification gaps. If space was measured, compare the before and after readings.
