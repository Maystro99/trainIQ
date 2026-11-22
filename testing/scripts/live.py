"""Optional one-request live relay with a conservative token/cost guard.
No paid request is made unless the caller explicitly opts in and supplies prices/budget.
"""
import json,math,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import requests

class BudgetRelay:
    def __init__(self,key,budget,input_rate,output_rate):
        if not all(math.isfinite(v) and v>0 for v in (budget,input_rate,output_rate)):raise ValueError('Positive budget and verified per-million input/output prices are required')
        self.key=key;self.budget=budget;self.input_rate=input_rate;self.output_rate=output_rate
        self.requests=0;self.estimated_max_cost=0;self.usage=None;self.lock=threading.Lock()
        outer=self
        class Handler(BaseHTTPRequestHandler):
            def log_message(self,*args):pass
            def do_POST(self):
                data=self.rfile.read(int(self.headers.get('Content-Length',0)))
                payload=json.loads(data)
                payload['service_tier']='default'
                data=json.dumps(payload,ensure_ascii=False).encode('utf-8')
                # UTF-8 bytes + conservative envelope allowance upper-bounds ordinary BPE text token count.
                upper_input=len(data)+4096;upper_output=payload.get('max_output_tokens',0)
                cost=(upper_input*outer.input_rate+upper_output*outer.output_rate)/1_000_000
                with outer.lock:
                    denied=(outer.requests>=1 or payload.get('model')!='gpt-5.4-mini' or bool(payload.get('tools')) or not 1<=upper_output<=1800 or cost>outer.budget)
                    if not denied:
                        outer.requests+=1;outer.estimated_max_cost=cost
                if denied:
                    body=b'{"error":{"message":"Local paid-request budget guard rejected request"}}';status=429
                else:
                    with requests.Session() as session:
                        session.trust_env=False
                        upstream=session.post('https://api.openai.com/v1/responses',data=data,headers={'Authorization':'Bearer '+outer.key,'Content-Type':'application/json'},timeout=(10,65),allow_redirects=False)
                    status=upstream.status_code;body=upstream.content
                    try:outer.usage=upstream.json().get('usage')
                    except ValueError:pass
                self.send_response(status);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(body)
        self.server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
        self.thread=threading.Thread(target=self.server.serve_forever,daemon=True)
        self.url=f'http://127.0.0.1:{self.server.server_port}/v1/'
    def start(self):self.thread.start()
    def close(self):self.server.shutdown();self.server.server_close();self.thread.join(timeout=5)
