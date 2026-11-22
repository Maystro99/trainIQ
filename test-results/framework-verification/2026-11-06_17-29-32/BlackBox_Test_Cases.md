# TrainIQ Black-Box Test Inventory

Each parameterized case has a unique ID. Expectations are declared before execution. Synthetic credentials are redacted; concrete non-secret measurements and HTTP evidence are retained in JSON.

| ID | Feature / objective | Technique / mode | Input | Expected output |
| --- | --- | --- | --- | --- |
| AUTH-001 | Authentication: Successful username login issues a protected session | Positive / end-to-end / API | {"username": "[REDACTED]", "password": "[REDACTED]"} | 200 Login; HttpOnly SameSite=Lax session; protected QUERY accepted |
