#!/usr/bin/env python3
"""Back up and prune absent Kilo worktrees retaining revoked-secret ancestry."""
import json
import shutil
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def git(*args, input=None):
    result = subprocess.run(['git', *args], cwd=ROOT, input=input,
                            capture_output=True, text=True, timeout=120)
    if result.returncode:
        raise RuntimeError('Worktree maintenance failed; command output withheld')
    return result.stdout.strip()


def run():
    before = git('worktree', 'list', '--porcelain')
    stale = []
    for block in before.split('\n\n'):
        lines = block.splitlines()
        if not any(line.startswith('prunable ') for line in lines):
            continue
        path = Path(lines[0].removeprefix('worktree '))
        if path.parent != ROOT / '.kilo/worktrees' or path.exists():
            raise RuntimeError('Unexpected prunable worktree; no cleanup performed')
        if 'detached' not in lines or 'locked' in lines:
            raise RuntimeError('Unexpected worktree state; no cleanup performed')
        head = next(line.removeprefix('HEAD ') for line in lines if line.startswith('HEAD '))
        stale.append({'path': str(path), 'head': head})
    if not stale:
        return {'status': 'PASS', 'pruned_worktrees': []}
    common = Path(git('rev-parse', '--path-format=absolute', '--git-common-dir'))
    workspace = Path(tempfile.mkdtemp(prefix='stale-worktree-backup-',
                     dir=Path.home() / '.local/share/trainiq-remediation'))
    workspace.chmod(0o700)
    shutil.copytree(common / 'worktrees', workspace / 'worktrees-metadata')
    status = git('status', '--porcelain=v1')
    main = git('rev-parse', 'HEAD')
    refs = []
    try:
        for index, item in enumerate(stale):
            ref = 'refs/trainiq-remediation/stale-worktree-' + str(index)
            git('update-ref', ref, item['head'], '0' * 40)
            refs.append((ref, item['head']))
        bundle = workspace / 'stale-worktree-history.bundle'
        git('bundle', 'create', str(bundle), *(ref for ref, _ in refs))
        bundle.chmod(0o600)
        git('bundle', 'verify', str(bundle))
    finally:
        for ref, sha in refs:
            git('update-ref', '-d', ref, sha)
    if git('worktree', 'list', '--porcelain') != before:
        raise RuntimeError('Worktrees changed during backup; no pruning performed')
    if any(Path(item['path']).exists() for item in stale):
        raise RuntimeError('A missing worktree reappeared; no pruning performed')
    git('worktree', 'prune', '--expire', 'now')
    if any(item['path'] in git('worktree', 'list', '--porcelain') for item in stale):
        raise RuntimeError('Stale worktree metadata remains')
    if git('status', '--porcelain=v1') != status or git('rev-parse', 'HEAD') != main:
        raise RuntimeError('Main working state changed unexpectedly')
    return {'status': 'PASS', 'completed_at': datetime.now(timezone.utc).isoformat(),
            'pruned_worktrees': stale, 'all_worktree_paths_absent_before_prune': True,
            'private_metadata_backup': str(workspace / 'worktrees-metadata'),
            'private_history_backup': str(bundle), 'main_and_working_changes_preserved': True,
            'object_database_and_main_reflogs_not_pruned': True}


if __name__ == '__main__':
    result = run()
    target = ROOT / 'testing/reports/security-remediation/STALE_WORKTREE_CLEANUP.json'
    target.write_text(json.dumps(result, indent=2))
    print(json.dumps({'status': result['status'],
                      'pruned_count': len(result['pruned_worktrees'])}))
