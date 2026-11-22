# TrainIQ Black-Box Test Inventory

Each parameterized case has a unique ID. Expectations are declared before execution. Synthetic credentials are redacted; concrete non-secret measurements and HTTP evidence are retained in JSON.

| ID | Feature / objective | Technique / mode | Input | Expected output |
| --- | --- | --- | --- | --- |
| AUTH-001 | Authentication: Successful username login issues a protected session | Positive / end-to-end / API | {"username": "[REDACTED]", "password": "[REDACTED]"} | 200 Login; HttpOnly SameSite=Lax session; protected QUERY accepted |
| NUT-003 | Nutrition: Verify independent calorie/macro oracle: male-moderate-loss | Equivalence partitioning / independent arithmetic / API | {} | DailyCalories=2359; Protien=160; Carb=272; Fat=70; macro energy deficit 0..3 kcal |
