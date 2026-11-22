"""High-confidence historical scan; emits locations only, never candidate values."""
import subprocess,re,ast
from pathlib import Path
from .security import PATTERNS
ROOT=Path(__file__).resolve().parents[2]

def scan():
    lines=subprocess.check_output(['git','rev-list','--objects','--all'],cwd=ROOT).decode().splitlines()
    candidates={line.split(' ',1)[0]:line.split(' ',1)[1] for line in lines if ' ' in line}
    query=''.join(oid+'\n' for oid in candidates)
    info=subprocess.run(['git','cat-file','--batch-check=%(objectname) %(objecttype) %(objectsize)'],cwd=ROOT,input=query,capture_output=True,text=True,check=True).stdout.splitlines()
    findings=[];count=0
    for line in info:
        oid,kind,size=line.split()
        if kind!='blob' or int(size)>2_000_000:continue
        raw=subprocess.check_output(['git','cat-file','blob',oid],cwd=ROOT)
        try:body=raw.decode()
        except UnicodeDecodeError:continue
        count+=1
        for key,pattern in PATTERNS.items():
            for match in pattern.finditer(body):
                value=match.group(1) if key=='literal_password' else match.group(0)
                if any(v in value.lower() for v in ('replace','example','your_','your-','${','os.getenv','process.env')):continue
                if key=='literal_password' and candidates[oid].endswith('.py'):
                    try:literal=any(isinstance(n,ast.Constant) and isinstance(n.value,str) and n.value==value for n in ast.walk(ast.parse(body)))
                    except SyntaxError:literal=False
                    if not literal:continue
                findings.append({'path':candidates[oid],'blob':oid,'line':body.count('\n',0,match.start())+1,'kind':key})
    return {'unique_text_blobs_scanned':count,'commits':int(subprocess.check_output(['git','rev-list','--count','--all'],cwd=ROOT)),
        'findings':findings,'scope':'Reachable Git blobs <=2 MB; high-confidence patterns only; candidate validity not checked; values withheld'}
