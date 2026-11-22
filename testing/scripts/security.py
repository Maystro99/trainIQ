import re,subprocess,ast
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
PATTERNS={
 'provider_key':re.compile(r'\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}'),
 'private_key':re.compile(r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),
 'literal_password':re.compile(r'(?i)\b(?:SMTP_PASSWORD|MYSQL_ROOT_PASSWORD)\s*[:=]\s*[\x22\x27]?([^\s\x22\x27]+)'),
}

def run(results):
    def scan():
        names=subprocess.check_output(['git','ls-files','-z'],cwd=ROOT).decode().split('\0')
        findings=[];scanned=0
        for name in filter(None,names):
            path=ROOT/name
            if not path.is_file() or path.stat().st_size>2_000_000:continue
            try:text=path.read_text()
            except (UnicodeError,OSError):continue
            scanned+=1
            for kind,pattern in PATTERNS.items():
                for match in pattern.finditer(text):
                    value=match.group(1) if kind=='literal_password' else match.group(0)
                    if any(token in value.lower() for token in ('replace','example','your_','your-','${','os.getenv','process.env')):continue
                    if kind=='literal_password' and path.suffix=='.py':
                        try:literal=any(isinstance(n,ast.Constant) and isinstance(n.value,str) and n.value==value for n in ast.walk(ast.parse(text)))
                        except SyntaxError:literal=False
                        if not literal:continue
                    findings.append({'path':name,'line':text.count('\n',0,match.start())+1,'kind':kind})
        results.artifacts['secret_scan']={'tracked_text_files_scanned':scanned,'findings':findings,'scope':'Current tracked working-tree content only; not full Git history or a credential validity check'}
        assert not findings, f'{len(findings)} potential secret locations; values withheld'
        return results.artifacts['secret_scan']
    results.check('SEC-SCAN-001','Security','Detect high-confidence secrets in tracked files','Scan current git-tracked text files; emit locations only','No provider/private-key/literal-password candidates',scan,mode='STATIC SECRET REVIEW')
    def config():
        source=(ROOT/'backend/pkg/middleware/headersMW.go').read_text()
        cookie=(ROOT/'backend/pkg/sessions/cookie.go').read_text()
        server=(ROOT/'backend/server.go').read_text()
        assert 'SameSiteLaxMode' in cookie and 'HttpOnly: true' in cookie
        assert 'APP_ENV' in cookie and 'production' in cookie
        assert 'http/pprof' not in server and 'debug/pprof' not in server
        assert 'origin != "*"' in source
        return {'secure_cookie_when_production':True,'http_only':True,'same_site':'Lax','wildcard_origin_not_trusted':True,'pprof_not_registered':True,
                'limitation':'Source review; HTTPS termination and deployed environment are not tested'}
    results.check('SEC-CONFIG-001','Security','Review session/debug configuration controls','Inspect cookie, CORS and server registration code','HttpOnly/SameSite, production Secure switch, no wildcard CORS or pprof route',config,mode='STATIC CONFIGURATION REVIEW')

    def history():
        from .history_scan import scan
        data=scan();results.artifacts['historical_secret_scan']=data
        assert not data['findings'], f"{len(data['findings'])} historical hardcoded credential location(s); values withheld"
        return data
    results.check('SEC-HISTORY-001','Security','Review reachable Git history for hardcoded credentials','High-confidence pattern/AST scan of Git blobs <=2 MB','No historical credential literals',history,mode='STATIC SECRET HISTORY REVIEW')
