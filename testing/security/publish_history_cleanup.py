#!/usr/bin/env python3
"""Publish an explicitly approved mirror using a lease; preserve the working tree and index."""
import argparse,hashlib,json,os,subprocess
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
ROOT=Path(__file__).resolve().parents[2]


def run(args,cwd=ROOT,check=True,input=None):
    result=subprocess.run(args,cwd=cwd,input=input,capture_output=True,text=True,timeout=120,
        env={**os.environ,'GIT_TERMINAL_PROMPT':'0'})
    if check and result.returncode:raise RuntimeError('Git publication operation failed (exit '+str(result.returncode)+'); raw output withheld')
    return result.stdout.strip() if check else result


def publish(review_path,report_path):
    review=json.loads(review_path.read_text());mirror=Path(review['private_mirror'])
    old=review['original_main'];new=review['sanitized_main']
    refs={line.split()[1]:line.split()[0] for line in run(['git','show-ref']).splitlines()}
    if refs!=review['original_refs']:raise RuntimeError('Local references changed since review; prepare a new review')
    if run(['git','rev-parse','HEAD'])!=old or run(['git','symbolic-ref','HEAD'])!='refs/heads/main':
        raise RuntimeError('Expected reviewed main checkout')
    tree=run(['git','rev-parse','HEAD^{tree}'])
    if run(['git','rev-parse','refs/heads/main^{tree}'],mirror)!=tree:raise RuntimeError('Sanitized current tree differs')
    original_status=run(['git','status','--porcelain=v1'])
    dirty=set(run(['git','diff','--name-only']).splitlines())|set(run(['git','diff','--cached','--name-only']).splitlines())
    preserved={name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in dirty if (ROOT/name).is_file()}
    url=run(['git','remote','get-url','origin'])
    remote=run(['git','ls-remote','--heads',url,'refs/heads/main']).split()[0]
    if remote!=old:raise RuntimeError('Remote main changed since review; refusing to replace other work')
    backup=mirror.parent/'pre-publication.bundle'
    if not backup.exists():
        run(['git','bundle','create',str(backup),'--all']);backup.chmod(0o600)
    # Import only the new main object graph. Fetch does not change local main/index/files.
    temporary='refs/trainiq-remediation/sanitized-main'
    run(['git','fetch','--no-tags',str(mirror),'refs/heads/main:'+temporary])
    result={'approved_scope':'Only shared main and matching local main/origin tracking refs',
        'original_main':old,'sanitized_main':new,'private_rollback_bundle':str(backup),
        'started_at':datetime.now(ZoneInfo('Asia/Bahrain')).isoformat(timespec='seconds')}
    # This is the only remote mutation, guarded against concurrent updates.
    run(['git','push','--force-with-lease=refs/heads/main:'+old,url,'refs/heads/main:refs/heads/main'],mirror)
    result['remote_updated']=True
    try:
        transaction=['start']
        for ref in ('refs/heads/main','refs/remotes/origin/main'):
            if refs.get(ref)!=old:raise RuntimeError('Unexpected reviewed local ref value')
            transaction.append('update '+ref+' '+new+' '+old)
        transaction.extend(['delete '+temporary+' '+new,'prepare','commit',''])
        run(['git','update-ref','--stdin'],input='\n'.join(transaction))
        if run(['git','status','--porcelain=v1'])!=original_status:raise RuntimeError('Working-tree status changed unexpectedly')
        if any(hashlib.sha256((ROOT/name).read_bytes()).hexdigest()!=digest for name,digest in preserved.items()):
            raise RuntimeError('A pre-existing working file changed unexpectedly')
        confirmed=run(['git','ls-remote','--heads',url,'refs/heads/main']).split()[0]
        if confirmed!=new:raise RuntimeError('Remote verification did not match sanitized main')
        result.update(status='PASS',remote_main_verified=True,local_refs_aligned=True,
            current_tree_unchanged=True,working_changes_preserved=True,index_and_working_tree_not_reset=True,
            local_reflogs_and_unreachable_recovery_objects_preserved=True,
            completed_at=datetime.now(ZoneInfo('Asia/Bahrain')).isoformat(timespec='seconds'))
    finally:
        report_path.parent.mkdir(parents=True,exist_ok=True)
        report_path.write_text(json.dumps(result,indent=2))
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--review',type=Path,required=True);parser.add_argument('--report',type=Path,required=True);parser.add_argument('--approved-publish-main',action='store_true',required=True)
    args=parser.parse_args();print(json.dumps(publish(args.review,args.report),indent=2))
