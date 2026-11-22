#!/usr/bin/env python3
"""Prepare a sanitized private mirror for review. Never changes or pushes the working repository."""
import argparse,json,os,re,subprocess,tempfile,sys
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
ROOT=Path(__file__).resolve().parents[2]


def git(args,cwd=ROOT,check=True):
    result=subprocess.run(['git',*args],cwd=cwd,capture_output=True,text=True,timeout=120)
    if check and result.returncode:raise RuntimeError('Git operation failed; output withheld to avoid exposing credentials')
    return result.stdout.strip() if check else result


def prepare(report):
    blob='66d5dd342ca6a5b7263432bb9ec56c66f296f118'
    content=git(['cat-file','blob',blob])
    match=re.search(r'MYSQL_ROOT_PASSWORD\s*:\s*[\"\x27]?([^\s\"\x27]+)',content)
    if not match:raise RuntimeError('Known historical credential location changed; review required')
    exposed=match.group(1)
    original_head=git(['rev-parse','refs/heads/main'])
    original_tree=git(['rev-parse','refs/heads/main^{tree}'])
    base=Path.home()/'.local/share/trainiq-remediation';base.mkdir(parents=True,exist_ok=True);base.chmod(0o700)
    workspace=Path(tempfile.mkdtemp(prefix='history-review-',dir=base));workspace.chmod(0o700)
    mirror=workspace/'sanitized.git'
    git(['clone','--mirror','--no-local',str(ROOT),str(mirror)])
    expressions=workspace/'replacements.txt'
    try:
        with os.fdopen(os.open(expressions,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'w') as handle:
            handle.write('literal:'+exposed+'==>${MYSQL_ROOT_PASSWORD}\n')
        tool=ROOT/'blackbox-tests/.venv/bin/git-filter-repo'
        result=subprocess.run([str(tool),'--sensitive-data-removal','--no-fetch','--replace-text',str(expressions),'--replace-message',str(expressions)],
            cwd=mirror,capture_output=True,text=True,timeout=120)
        if result.returncode:raise RuntimeError('History filter failed; raw output withheld')
    finally:expressions.unlink(missing_ok=True)
    new_head=git(['rev-parse','refs/heads/main'],mirror)
    new_tree=git(['rev-parse','refs/heads/main^{tree}'],mirror)
    if new_tree!=original_tree:raise RuntimeError('Current application tree changed unexpectedly; do not publish this mirror')
    sys.path.insert(0,str(ROOT/'testing'))
    from scripts import history_scan
    history_scan.ROOT=mirror
    scan=history_scan.scan()
    if scan['findings']:raise RuntimeError('Sanitized mirror still has historical secret findings')
    entries=(mirror/'filter-repo/commit-map').read_text().splitlines()[1:]
    changed=sum(line.split()[0]!=line.split()[1] for line in entries)
    old_blob_remaining=git(['cat-file','-e',blob],mirror,check=False).returncode==0
    if old_blob_remaining:raise RuntimeError('Old secret blob remains in the staged object store')
    result={'status':'PREPARED_NOT_PUBLISHED','prepared_at':datetime.now(ZoneInfo('Asia/Bahrain')).isoformat(timespec='seconds'),
        'private_mirror':str(mirror),'original_main':original_head,'sanitized_main':new_head,
        'current_tree_unchanged':True,'changed_commits':changed,'historical_scan':scan,
        'old_secret_blob_removed_from_mirror':True,'working_repository_refs_unchanged':git(['rev-parse','refs/heads/main'])==original_head,
        'remote_updated':False,'next_step':'Explicitly approve replacing shared origin/main with the reviewed sanitized history; coordinate other clones.'}
    report.parent.mkdir(parents=True,exist_ok=True)
    report.write_text(json.dumps(result,indent=2))
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--report',type=Path,required=True);args=parser.parse_args()
    print(json.dumps(prepare(args.report),indent=2))
