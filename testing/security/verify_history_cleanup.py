#!/usr/bin/env python3
"""Verify reachable local history and an independent fresh origin mirror."""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'testing'))
from scripts import history_scan
from scripts.evidence import now


def run():
    started = now()
    local = history_scan.scan()
    if local['findings']:
        raise RuntimeError('Reachable local history still has secret findings; values withheld')
    remote = subprocess.check_output(['git', 'remote', 'get-url', 'origin'], cwd=ROOT, text=True).strip()
    with tempfile.TemporaryDirectory(prefix='trainiq-origin-verify-') as directory:
        mirror = Path(directory) / 'origin.git'
        clone = subprocess.run(['git', 'clone', '--mirror', remote, str(mirror)],
                               cwd=ROOT, capture_output=True, text=True, timeout=180)
        if clone.returncode:
            raise RuntimeError('Fresh origin clone failed; command output withheld')
        history_scan.ROOT = mirror
        try:
            fresh = history_scan.scan()
        finally:
            history_scan.ROOT = ROOT
        if fresh['findings']:
            raise RuntimeError('Fresh origin history still has secret findings; values withheld')
        remote_main = subprocess.check_output(['git', 'rev-parse', 'refs/heads/main'],
                                             cwd=mirror, text=True).strip()
    local_main = subprocess.check_output(['git', 'rev-parse', 'refs/heads/main'],
                                        cwd=ROOT, text=True).strip()
    if remote_main != local_main:
        raise RuntimeError('Remote and local main differ')
    return {'status': 'PASS', 'started': started, 'finished': now(),
            'working_repository': local, 'fresh_origin_mirror': fresh,
            'verified_main': local_main, 'local_and_remote_main_match': True,
            'limitations': 'Reachable history only. Revoked values can remain in old clones, '
                            'caches, reflogs and protected recovery backups.'}


if __name__ == '__main__':
    result = run()
    target = ROOT / 'testing/reports/security-remediation/HISTORY_POSTFIX_SCAN.json'
    target.write_text(json.dumps(result, indent=2))
    print(json.dumps(result, indent=2))
