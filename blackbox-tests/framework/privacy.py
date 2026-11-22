"""Allow useful synthetic evidence, never session material or credentials."""
import re

class Redactor:
    def __init__(self):
        self.secrets = set()

    def register(self, *values):
        self.secrets.update(str(v) for v in values if v is not None and str(v))

    def text(self, value):
        value = str(value)
        for secret in sorted(self.secrets, key=len, reverse=True):
            value = value.replace(secret, "[REDACTED]")
        value = re.sub(r"(?i)\b[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}\b", "[EMAIL]", value)
        value = re.sub(r"\bsk-[A-Za-z0-9_\-]+", "[API_KEY]", value)
        return value

    def clean(self, value):
        if isinstance(value, dict):
            result = {}
            for key, item in value.items():
                sensitive = any(s in key.lower() for s in ("password", "token", "cookie", "authorization", "api_key", "email", "username"))
                usage_metrics = {"input_tokens", "output_tokens", "total_tokens", "input_tokens_details", "output_tokens_details", "cached_tokens", "reasoning_tokens", "max_output_tokens"}
                result[key] = item if key.endswith("_sha256") else (self.clean(item) if key in usage_metrics else ("[REDACTED]" if sensitive else self.clean(item)))
            return result
        if isinstance(value, (list, tuple)):
            return [self.clean(v) for v in value]
        return self.text(value) if isinstance(value, str) else value
