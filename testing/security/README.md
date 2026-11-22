# Credential and Git-history remediation

The exposed MySQL root credential was rotated on 6 November 2026. Both root@localhost and root@% were updated. Local/socket and TCP checks confirmed that the old credential is rejected and the replacement works. The application database account was unchanged and remained healthy. Compose recreated only its MySQL service using the exact existing `backend_mysql_data` volume; application tables were not changed. The private replacement is stored in the existing ignored `backend/.env` with mode 0600 and in the refreshed container environment. No credential values are in the reports.

The user explicitly approved publication of the reviewed sanitized main history. The rewrite changed 71 commits, kept the current main file tree byte-identical, and used an explicit force-with-lease against the reviewed remote SHA. Only main was published; matching local main/origin tracking refs were aligned without resetting the index or working tree. The pre-existing sendEmail.go and API_URL edits were preserved.

Evidence is under `testing/reports/security-remediation/`:

- `MYSQL_ROOT_ROTATION.json`: executed credential rotation and health checks.
- `HISTORY_CLEANUP_REVIEW.json`: staged mirror, unchanged tree, affected commit count and dry-run evidence.
- `HISTORY_PUBLICATION.json`: approved publication, lease, verified remote SHA and preserved working changes.
- `STALE_WORKTREE_CLEANUP.json`: eight absent Kilo worktrees were backed up (metadata and history bundle) outside the repository before their stale Git registrations were pruned. Their detached HEADs had retained old ancestry in `git rev-list --all`; no existing worktree files or main recovery objects were deleted.
- `HISTORY_POSTFIX_SCAN.json`: actual reachable-history scans of the working repository and a fresh GitHub clone.

Other clones should be re-cloned or carefully rebased onto the sanitized history before pushing, to avoid reintroducing the old commits. GitHub caches, old clones, local reflogs and the private rollback bundle may retain the **revoked** value. This work does not claim removal from every copy or cache. Rotation prevents reuse for database access. See [GitHub's history-removal guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).

The remediation scripts default to review/preparation. Root rotation needs `--execute`; publication needs the explicit `--approved-publish-main` flag. Do not rerun publication against a different remote or after local/remote refs change without preparing a fresh review. The rollback bundle is outside the working repository in the protected remediation directory; normal tests never use it.
