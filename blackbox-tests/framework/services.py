"""Disposable boundary services. No application functions or database assertions."""
import json
import re
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
from aiosmtpd.controller import Controller
from aiosmtpd.smtp import AuthResult

class BoundaryServices:
    def __init__(self):
        self.messages = {}
        self.lock = threading.Lock()
        self.provider_calls = 0
        outer = self
        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass
            def send_json(self, status, value):
                body = json.dumps(value).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                try:
                    self.wfile.write(body)
                except (BrokenPipeError, ConnectionResetError):
                    pass
            def do_GET(self):
                parsed = urlparse(self.path)
                recipient = parse_qs(parsed.query).get("recipient",[""])[0]
                with outer.lock:
                    code = outer.messages.get(recipient)
                if parsed.path != "/mailbox" or not code:
                    self.send_json(404, {"error":"not found"})
                else:
                    self.send_json(200,{"code":code})
            def do_POST(self):
                if self.path != "/v1/responses":
                    self.send_json(404,{"error":"not found"})
                    return
                length = int(self.headers.get("Content-Length", "0"))
                payload = json.loads(self.rfile.read(length))
                with outer.lock:
                    outer.provider_calls += 1
                text = json.dumps(payload.get("input",[]), ensure_ascii=False)
                if "[bb:timeout]" in text:
                    time.sleep(62)
                    self.send_json(503,{"error":{"message":"Simulated timeout","type":"server_error"}})
                    return
                if "[bb:malformed-json]" in text:
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json")
                    self.end_headers()
                    self.wfile.write(b'{invalid JSON')
                    return
                if "[bb:upstream-error]" in text:
                    self.send_json(503,{"error":{"message":"Simulated upstream outage","type":"server_error"}})
                    return
                if "[bb:empty-reply]" in text:
                    self.send_json(200,{"id":"resp_simulated","object":"response","status":"completed","output":[]})
                    return
                if "[bb:incomplete]" in text:
                    self.send_json(200,{"id":"resp_simulated","object":"response","status":"incomplete","output":[]})
                    return
                self.send_json(200,{
                    "id":"resp_simulated", "object":"response", "created_at":0, "status":"completed",
                    "model":"simulated-provider", "output":[{"type":"message","id":"msg_simulated","role":"assistant",
                    "status":"completed","content":[{"type":"output_text","text":"Simulated fitness guidance: follow your scheduled workout and record your progress.","annotations":[]}]}]})
        self.http = ThreadingHTTPServer(("127.0.0.1",0),Handler)
        self.http.daemon_threads = True
        self.thread = threading.Thread(target=self.http.serve_forever,daemon=True)
        self.url = f"http://127.0.0.1:{self.http.server_port}"
        self.smtp = None

    def start(self, smtp_port):
        outer = self
        class MailHandler:
            async def handle_DATA(self, server, session, envelope):
                content = envelope.content.decode("utf-8",errors="replace")
                match = re.search(r"verification code is: (\d{6})",content)
                if not match:
                    return "550 Missing code"
                with outer.lock:
                    for recipient in envelope.rcpt_tos:
                        outer.messages[recipient.lower()] = match.group(1)
                return "250 Message captured locally"
        self.thread.start()
        # SMTP PlainAuth permits an unencrypted exchange to localhost only.
        self.smtp = Controller(MailHandler(),hostname="127.0.0.1",port=smtp_port,
            auth_require_tls=False, authenticator=lambda *args: AuthResult(success=True))
        self.smtp.start()

    def close(self):
        if self.smtp:
            self.smtp.stop()
        self.http.shutdown()
        self.http.server_close()
        self.thread.join(timeout=5)
        with self.lock:
            self.messages.clear()
