# 4.11 Testing

## 4.11.1 Black-Box Testing Approach

The purpose of testing was to assess the externally observable behavior of TrainIQ against the implemented REST API contract. Repository analysis identified 15 registered paths and 20 business method/path combinations. The suite sends HTTP requests to the unchanged Go backend and compares actual status codes, JSON structures, returned values and persistent user-visible behavior with predefined expectations. No internal Go functions are invoked and database contents are not used as test oracles.

Equivalence partitioning covers valid and invalid credentials, goals, activity levels and payload formats. Boundary value analysis covers numerical storage limits, age, password byte lengths, message lengths and pagination. Decision tables relate activity level to training frequency. State transitions cover verification, logout, session replacement and exercise-set retry behavior. End-to-end workflows establish registration, authentication, profile/plan generation, logging and persistence after reauthentication. Nutrition cases use fixed independently worked arithmetic rather than calling application calculation helpers; the derivations are recorded in `blackbox-tests/docs/NUTRITION_ORACLES.md`.

## 4.11.2 Testing Environment

Execution timestamp: 2026-11-06T17:24:39+03:00. All reported dates use Asia/Bahrain; application log dates use UTC.

- **python**: "3.14.4"
- **platform**: "Linux-7.0.0-42-generic-x86_64-with-glibc2.43"
- **timezone**: "Asia/Bahrain"
- **database**: "Disposable MySQL 8.0 Docker container with tmpfs storage"
- **sqlite**: "Disabled; optional startup snapshot is not used by API reads/writes"
- **smtp_boundary**: "SIMULATED local SMTP sink with HTTP mailbox; no internet email delivery"
- **ai**: "SIMULATED local Responses API boundary service"
- **scope**: "HTTP API black-box; mobile UI excluded"
- **source_revision**: "75c8965f68ed22dc942aeea1fc8fc44763594333"
- **application_source_sha256**: "1900cea24f78fecfcab916c211b0c128671c4a1eb1f0be0a254381d7eebf69af"
- **go**: "go version go1.26.1 linux/amd64"
- **mysql_image**: "sha256:[TOKEN]"
- **backend_binary_sha256**: "1d37b0105e0936179941bbfee8e94527d44b32cb6a5425f14d94e44fce0621a3"
- **backend_url**: "http://127.0.0.1:37485"
- **preflight**: "OPTIONS /api/login returned 204; database readiness confirmed separately"
- **cleanup**: "Disposable backend, SMTP/AI services, MySQL container and tmpfs data removed"
- **source_unchanged_during_run**: true
- **environment_error**: null
- **diagnostics**: {"verification_code_logged": true, "simulated_provider_requests": 1}
- **selection**: "AUTH-001 or REG-104 or PRO-101 or WOR-001 or NUT-003 or PRG-001 or AI-001 or SEC-X001"
- **slow_cases**: "enabled"
- **pytest_exit_code**: 0
- **collection_errors**: []

A fresh disposable MySQL instance, dedicated accounts and randomly assigned local ports isolate the run from existing users. The backend runs from an empty temporary working directory so that the existing application `.env` is not loaded. Generated test credentials and session values are redacted. The SMTP service is a simulated delivery boundary. AI mode is recorded above and must be preserved when citing results.

## 4.11.3 Black-Box Test Cases

The following table records every collected case, declared input, expected output and actual result. Complete sanitized request/response sequences are available in `BlackBox_Test_Results.json` and CSV. Preparation requests are labeled separately from case requests where applicable.

| ID | Feature / objective | Input | Expected | Actual / reason | Status | Duration (s) |
| --- | --- | --- | --- | --- | --- | ---: |
| AI-001 | KITO AI: Valid fitness question yields nonempty reply | {"message": "How can I warm up before my workout?", "utc_offset_minutes": 180} | 200 Chatbot nonempty string; user and assistant history persisted | POST /api/register: 200; POST /api/verify: 201; POST /api/login: 200; POST /api/profile: 201; QUERY /api/profile: 200; POST /api/chat: 200; QUERY /api/chat: 200 | Pass | 2.047 |
| AI-002 | KITO AI: External provider outage preserves input | {"message": "[bb:upstream-error] How should I warm up?"} | 502 generic error; user message remains in history; no assistant reply | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-003 | KITO AI: Empty provider output is handled | {"message": "[bb:empty-reply] Give a fitness tip"} | 502; no empty assistant message saved | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-004 | KITO AI: Incomplete provider output is handled | {"message": "[bb:incomplete] Give a fitness tip"} | 502; no incomplete assistant message saved | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-005 | KITO AI: Live OpenAI integration | {"message": "Suggest one general warm-up habit."} | 200 nonempty Chatbot reply from live provider | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-006 | KITO AI: History uses exclusive cursor and chronological output | {"limit": 2} | Two chronological latest messages; older non-overlapping page | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-007 | KITO AI: Hourly quota rejects the 31st message | {"message_count": 31} | First 30 accepted, 31st returns 429 and Retry-After=3600 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-008 | KITO AI: Accept 2000 Unicode characters | {"message": "健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健… [full value in JSON] | 200 with nonempty structured reply | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-101 | KITO AI: Reject invalid chat message/payload | {} | 400; no message persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-102 | KITO AI: Reject invalid chat message/payload | {"message": ""} | 400; no message persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-103 | KITO AI: Reject invalid chat message/payload | {"message": " \n\t "} | 400; no message persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-104 | KITO AI: Reject invalid chat message/payload | {"message": 42} | 400; no message persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-105 | KITO AI: Reject invalid chat message/payload | {"message": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa… [full value in JSON] | 400; no message persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-106 | KITO AI: Reject invalid chat message/payload | {"message": "​"} | 400; no message persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-107 | KITO AI: Reject invalid chat message/payload | {"message": "bad\u0001control"} | 400; no message persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-108 | KITO AI: Reject invalid chat message/payload | {"message": "hello", "unexpected": 1} | 400; no message persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-109 | KITO AI: Reject invalid chat message/payload | {"message": "hello", "utc_offset_minutes": -721} | 400; no message persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-110 | KITO AI: Reject invalid chat message/payload | {"message": "hello", "utc_offset_minutes": 841} | 400; no message persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-201 | KITO AI: Reject invalid chat history pagination | {"limit": 0} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-202 | KITO AI: Reject invalid chat history pagination | {"limit": 101} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AI-203 | KITO AI: Reject invalid chat history pagination | {"before": -1} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-001 | Authentication: Successful username login issues a protected session | {"username": "[REDACTED]", "password": "[REDACTED]"} | 200 Login; HttpOnly SameSite=Lax session; protected QUERY accepted | POST /api/register: 200; POST /api/verify: 201; POST /api/login: 200; POST /api/login: 200; QUERY /api/logs/weight: 200 | Pass | 2.470 |
| AUTH-002 | Authentication: Incorrect password is rejected | {"password": "[REDACTED]"} | 400; no session | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-003 | Authentication: Nonexistent account is rejected | {"username": "[REDACTED]", "password": "[REDACTED]"} | 400; no session | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-004 | Authentication: Missing credentials are rejected | {} | 400; no session | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-005 | Authentication: Empty credential strings are rejected | {"username": "[REDACTED]", "password": "[REDACTED]"} | 400; no session | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-006 | Authentication: Missing password is rejected | {"username": "[REDACTED]"} | 400; no session | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-007 | Authentication: Missing username is rejected | {"password": "[REDACTED]"} | 400; no session | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-008 | Authentication: Email is not a supported login field | {"email": "[REDACTED]", "password": "[REDACTED]"} | 400 unknown field; login accepts username | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-009 | Authentication: Logout invalidates a previously issued cookie | {"userId": "<own ID>"} | 200 Logout; replayed cookie returns 401 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-010 | Authentication: Second login replaces the first session | {} | new cookie works; old cookie returns 401 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-011 | Authentication: Changing User-Agent invalidates the session | {"User-Agent": "different-agent"} | 401 for changed agent and replay with original agent | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-012 | Authentication: Cookie advertises a 24-hour expiry | {} | Max-Age=86400; expiry present | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| AUTH-013 | Authentication: Wall-clock session expiry | {"wait": "24 hours"} | 401 after 24-hour session lifetime | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| NUT-001 | Nutrition: Verify independent calorie/macro oracle: male-sedentary-loss | {"activity_level": "sedentary", "training_days": 0} | DailyCalories=1736; Protien=160; Carb=116; Fat=70; macro energy deficit 0..3 kcal | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| NUT-002 | Nutrition: Verify independent calorie/macro oracle: male-light-loss | {"activity_level": "light", "training_days": 2} | DailyCalories=2047; Protien=160; Carb=194; Fat=70; macro energy deficit 0..3 kcal | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| NUT-003 | Nutrition: Verify independent calorie/macro oracle: male-moderate-loss | {} | DailyCalories=2359; Protien=160; Carb=272; Fat=70; macro energy deficit 0..3 kcal | POST /api/register: 200; POST /api/verify: 201; POST /api/login: 200; POST /api/profile: 201; QUERY /api/profile: 200; QUERY /api/plan: 200 | Pass | 2.371 |
| NUT-004 | Nutrition: Verify independent calorie/macro oracle: male-heavy-loss | {"activity_level": "heavy", "training_days": 6} | DailyCalories=2670; Protien=160; Carb=350; Fat=70; macro energy deficit 0..3 kcal | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| NUT-005 | Nutrition: Verify independent calorie/macro oracle: male-athlete-loss | {"activity_level": "athlete", "training_days": 7} | DailyCalories=2982; Protien=160; Carb=428; Fat=70; macro energy deficit 0..3 kcal | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| NUT-006 | Nutrition: Verify independent calorie/macro oracle: male-moderate-gain | {"goal": "weight_gain"} | DailyCalories=3159; Protien=160; Carb=472; Fat=70; macro energy deficit 0..3 kcal | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| NUT-007 | Nutrition: Verify independent calorie/macro oracle: female-moderate-loss | {"gender": "female"} | DailyCalories=2101; Protien=160; Carb=207; Fat=70; macro energy deficit 0..3 kcal | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| NUT-008 | Nutrition: Verify independent calorie/macro oracle: bodyfat-moderate-loss | {"body_fat": "20%"} | DailyCalories=2316; Protien=128; Carb=325; Fat=56; macro energy deficit 0..3 kcal | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| NUT-009 | Nutrition: Verify independent calorie/macro oracle: bodyfat-moderate-gain | {"body_fat": "20", "goal": "weight_gain"} | DailyCalories=3116; Protien=128; Carb=525; Fat=56; macro energy deficit 0..3 kcal | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| NUT-101 | Nutrition: Repeated reads preserve saved nutrition plan | {} | Identical plan before and after reauthentication | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-001 | Profile: Reject missing fields | {} | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-002 | Profile: Reject negative weight | {"age": 30, "gender": "male", "height": 180, "weight": -1, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-003 | Profile: Reject zero height | {"age": 30, "gender": "male", "height": 0, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_da… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-004 | Profile: Reject age 12 | {"age": 12, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-005 | Profile: Reject age 101 | {"age": 101, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-006 | Profile: Reject invalid goal | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "maintenance", "activity_level": "moderate", "training_… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-007 | Profile: Reject invalid gender | {"age": 30, "gender": "unknown", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "traini… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-008 | Profile: Reject invalid place | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-009 | Profile: Reject unknown activity | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "unknown", "training_d… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-010 | Profile: Reject sedentary with training | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "sedentary", "training… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-011 | Profile: Reject moderate with two days | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-012 | Profile: Reject negative days | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-013 | Profile: Reject eight days | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-014 | Profile: Reject negative target | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": -1, "goal": "weight_loss", "activity_level": "moderate", "training_… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-015 | Profile: Reject body fat 100 | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "100", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "trainin… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-016 | Profile: Reject body fat NaN | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "NaN", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "trainin… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-017 | Profile: Reject negative body fat | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "-1", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-018 | Profile: Reject precision over two decimals | {"age": 30, "gender": "male", "height": 180, "weight": 80.001, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "train… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-019 | Profile: Reject weight 1000 | {"age": 30, "gender": "male", "height": 180, "weight": 1000, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "trainin… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-020 | Profile: Reject height 1000 | {"age": 30, "gender": "male", "height": 1000, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-021 | Profile: Reject derived macro energy exceeding calories | {"age": 100, "gender": "male", "height": 100, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "sedentary", "trainin… [full value in JSON] | 400; no profile or plans persisted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-101 | Profile: Create and retrieve all profile fields | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_… [full value in JSON] | 201 then 200 matching profile; generated plans accessible | POST /api/register: 200; POST /api/verify: 201; POST /api/login: 200; POST /api/profile: 201; QUERY /api/profile: 200; QUERY /api/profile: 200; QUERY /api/plan: 200; QUERY /api/workout/plan: 200 | Pass | 2.829 |
| PRO-102 | Profile: Repeated creation preserves original profile | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_… [full value in JSON] | 409; original measurements unchanged | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-103 | Profile: Profile persists after reauthentication | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_… [full value in JSON] | 200 with same persisted values after login | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-104 | Profile: Read before profile creation | {} | 404 resource absent | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-105 | Profile: Profile editing workflow | {} | No profile update operation is implemented | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-106 | Profile: Accept lower age boundary | {"age": 13, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_… [full value in JSON] | 201; age 13 returned | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRO-107 | Profile: Accept upper age boundary | {"age": 100, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_gain", "activity_level": "moderate", "training… [full value in JSON] | 201; age 100 returned | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-001 | Progress: Add and retrieve weight record | {"weight": 79.25, "note": "TM471B check-in"} | 200; record returned by list and ID | POST /api/register: 200; POST /api/verify: 201; POST /api/login: 200; POST /api/logs/weight: 200; QUERY /api/logs/weight: 200; QUERY /api/logs/weight: 200 | Pass | 2.372 |
| PRG-002 | Progress: Weight history persists after reauthentication | {"weight": 79.25, "note": "TM471B persistence"} | Same record after new login | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-003 | Progress: Descending exclusive weight pagination | {"weights": [80, 79, 78], "limit": 2} | Newest two then older page without duplicates | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-004 | Progress: Empty histories return arrays | {} | Weight/workout/exercise/chat histories return [] | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-005 | Progress: Workout and exercise history persists | {} | Saved workout and set returned after reauthentication | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-006 | Progress: Update weight record | {} | No update operation is implemented | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-007 | Progress: Delete weight record | {} | No delete operation is implemented | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-101 | Progress: Reject invalid weight log | {} | 400; history remains empty | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-102 | Progress: Reject invalid weight log | {"weight": -1, "note": "test"} | 400; history remains empty | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-103 | Progress: Reject invalid weight log | {"weight": 0, "note": "test"} | 400; history remains empty | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-104 | Progress: Reject invalid weight log | {"weight": 1000, "note": "test"} | 400; history remains empty | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-105 | Progress: Reject invalid weight log | {"weight": 80.001, "note": "test"} | 400; history remains empty | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-106 | Progress: Reject invalid weight log | {"weight": 80, "note": ""} | 400; history remains empty | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-107 | Progress: Reject invalid weight log | {"weight": 80, "note": "   "} | 400; history remains empty | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-108 | Progress: Reject invalid weight log | {"weight": 80, "note": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa… [full value in JSON] | 400; history remains empty | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-109 | Progress: Reject invalid weight log | {"weight": "eighty", "note": "test"} | 400; history remains empty | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-201 | Progress: Accept weight storage boundary | {"weight": 0.01, "note": "TM471B boundary"} | 200; value persists to two decimals | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-202 | Progress: Accept weight storage boundary | {"weight": 999.99, "note": "TM471B boundary"} | 200; value persists to two decimals | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-301 | Progress: Reject invalid history cursor/limit | {"limit": 101} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-302 | Progress: Reject invalid history cursor/limit | {"limit": -1} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-303 | Progress: Reject invalid history cursor/limit | {"before": -1} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-304 | Progress: Reject invalid history cursor/limit | {"id": -1} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-401 | Progress: Reject invalid exercise record | {"set_number": 0} | 400; no set inserted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-402 | Progress: Reject invalid exercise record | {"reps": 0} | 400; no set inserted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-403 | Progress: Reject invalid exercise record | {"weight": -1} | 400; no set inserted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-404 | Progress: Reject invalid exercise record | {"weight": 10000} | 400; no set inserted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-405 | Progress: Reject invalid exercise record | {"weight": 1.001} | 400; no set inserted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-406 | Progress: Reject invalid exercise record | {"exercise_id": 0} | 400; no set inserted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| PRG-407 | Progress: Reject invalid exercise record | {"workout_log_id": 0} | 400; no set inserted | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-001 | Registration: Reject missing-all | {} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-002 | Registration: Reject username-missing | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-003 | Registration: Reject email-missing | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-004 | Registration: Reject password-missing | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-005 | Registration: Reject email-format | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-006 | Registration: Reject email-151-bytes | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-007 | Registration: Reject weak-password | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-008 | Registration: Reject password-7 | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-009 | Registration: Reject password-73 | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-010 | Registration: Reject no-uppercase | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-011 | Registration: Reject no-lowercase | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-012 | Registration: Reject no-number | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-013 | Registration: Reject no-symbol | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-014 | Registration: Reject username-2 | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-015 | Registration: Reject username-21 | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-016 | Registration: Reject username-digit | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-017 | Registration: Reject username-space | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-101 | Registration: Register a valid dedicated account | {"workflow": "valid"} | 200 Register; mail captured in local SMTP sink | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-102 | Registration: Reject an existing verified email | {"workflow": "duplicate-email"} | 409 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-103 | Registration: Reject an existing verified username | {"workflow": "duplicate-username"} | 409 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-104 | Registration: Accept correct six-digit verification code | {"workflow": "correct"} | 201 Verify; credentials permit login | POST /api/register: 200; POST /api/verify: 201; POST /api/login: 200 | Pass | 1.774 |
| REG-105 | Registration: Reject an incorrect verification code | {"workflow": "incorrect"} | 400 Invalid verification code; correct code remains usable | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-106 | Registration: Reject verification without a pending registration | {"workflow": "unknown"} | 400 No pending verification | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-107 | Registration: Reject an expired verification code after real elapsed time | {"workflow": "expired"} | 400 expiry/no pending; login still rejected | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-108 | Registration: Reject immediate resend | {"workflow": "cooldown"} | 403 Wait 30 seconds | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-109 | Registration: Send replacement after cooldown | {"workflow": "resend"} | 200 Resend; new verification code permits account creation | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-110 | Registration: Limit incorrect verification attempts | {"workflow": "attempts"} | 400 after five failures; correct code cannot bypass limit | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-111 | Registration: Resend requires pending registration | {"workflow": "resend-unknown"} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-112 | Registration: Accept minimum eight-byte password | {"workflow": "password-8"} | 200 registration and 201 verification | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| REG-113 | Registration: Accept maximum 72-byte password | {"workflow": "password-72"} | 200 registration and 201 verification | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U001 | Security: Anonymous POST /api/logout | {"method": "POST", "path": "/api/logout"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U002 | Security: Anonymous POST /api/profile | {"method": "POST", "path": "/api/profile"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U003 | Security: Anonymous QUERY /api/profile | {"method": "QUERY", "path": "/api/profile"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U004 | Security: Anonymous QUERY /api/plan | {"method": "QUERY", "path": "/api/plan"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U005 | Security: Anonymous QUERY /api/workout/plan | {"method": "QUERY", "path": "/api/workout/plan"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U006 | Security: Anonymous QUERY /api/workout/days | {"method": "QUERY", "path": "/api/workout/days"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U007 | Security: Anonymous QUERY /api/workout/day/exercises | {"method": "QUERY", "path": "/api/workout/day/exercises"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U008 | Security: Anonymous QUERY /api/exercise | {"method": "QUERY", "path": "/api/exercise"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U009 | Security: Anonymous POST /api/logs/weight | {"method": "POST", "path": "/api/logs/weight"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U010 | Security: Anonymous QUERY /api/logs/weight | {"method": "QUERY", "path": "/api/logs/weight"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U011 | Security: Anonymous POST /api/logs/workout | {"method": "POST", "path": "/api/logs/workout"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U012 | Security: Anonymous QUERY /api/logs/workout | {"method": "QUERY", "path": "/api/logs/workout"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U013 | Security: Anonymous POST /api/logs/exercise | {"method": "POST", "path": "/api/logs/exercise"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U014 | Security: Anonymous QUERY /api/logs/exercise | {"method": "QUERY", "path": "/api/logs/exercise"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U015 | Security: Anonymous POST /api/chat | {"method": "POST", "path": "/api/chat"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-U016 | Security: Anonymous QUERY /api/chat | {"method": "QUERY", "path": "/api/chat"} | 401; no protected data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O001 | Security: Preflight /api/login | {"method": "OPTIONS", "path": "/api/login"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M001 | Security: Unsupported DELETE /api/login | {"method": "DELETE", "path": "/api/login"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O002 | Security: Preflight /api/register | {"method": "OPTIONS", "path": "/api/register"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M002 | Security: Unsupported DELETE /api/register | {"method": "DELETE", "path": "/api/register"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O003 | Security: Preflight /api/verify | {"method": "OPTIONS", "path": "/api/verify"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M003 | Security: Unsupported DELETE /api/verify | {"method": "DELETE", "path": "/api/verify"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O004 | Security: Preflight /api/resend | {"method": "OPTIONS", "path": "/api/resend"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M004 | Security: Unsupported DELETE /api/resend | {"method": "DELETE", "path": "/api/resend"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O005 | Security: Preflight /api/logout | {"method": "OPTIONS", "path": "/api/logout"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M005 | Security: Unsupported DELETE /api/logout | {"method": "DELETE", "path": "/api/logout"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O006 | Security: Preflight /api/profile | {"method": "OPTIONS", "path": "/api/profile"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M006 | Security: Unsupported DELETE /api/profile | {"method": "DELETE", "path": "/api/profile"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O007 | Security: Preflight /api/plan | {"method": "OPTIONS", "path": "/api/plan"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M007 | Security: Unsupported DELETE /api/plan | {"method": "DELETE", "path": "/api/plan"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O008 | Security: Preflight /api/workout/plan | {"method": "OPTIONS", "path": "/api/workout/plan"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M008 | Security: Unsupported DELETE /api/workout/plan | {"method": "DELETE", "path": "/api/workout/plan"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O009 | Security: Preflight /api/workout/days | {"method": "OPTIONS", "path": "/api/workout/days"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M009 | Security: Unsupported DELETE /api/workout/days | {"method": "DELETE", "path": "/api/workout/days"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O010 | Security: Preflight /api/workout/day/exercises | {"method": "OPTIONS", "path": "/api/workout/day/exercises"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M010 | Security: Unsupported DELETE /api/workout/day/exercises | {"method": "DELETE", "path": "/api/workout/day/exercises"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O011 | Security: Preflight /api/exercise | {"method": "OPTIONS", "path": "/api/exercise"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M011 | Security: Unsupported DELETE /api/exercise | {"method": "DELETE", "path": "/api/exercise"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O012 | Security: Preflight /api/logs/weight | {"method": "OPTIONS", "path": "/api/logs/weight"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M012 | Security: Unsupported DELETE /api/logs/weight | {"method": "DELETE", "path": "/api/logs/weight"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O013 | Security: Preflight /api/logs/workout | {"method": "OPTIONS", "path": "/api/logs/workout"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M013 | Security: Unsupported DELETE /api/logs/workout | {"method": "DELETE", "path": "/api/logs/workout"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O014 | Security: Preflight /api/logs/exercise | {"method": "OPTIONS", "path": "/api/logs/exercise"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M014 | Security: Unsupported DELETE /api/logs/exercise | {"method": "DELETE", "path": "/api/logs/exercise"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-O015 | Security: Preflight /api/chat | {"method": "OPTIONS", "path": "/api/chat"} | 204 empty body; credentials and origin allowed | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-M015 | Security: Unsupported DELETE /api/chat | {"method": "DELETE", "path": "/api/chat"} | 405; Allow names implemented methods and OPTIONS | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-T001 | Security: Invalid session cookie | {"token": "[REDACTED]"} | 401; no profile | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-T002 | Security: Invalid session cookie | {"token": "[REDACTED]"} | 401; no profile | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-T003 | Security: Invalid session cookie | {"token": "[REDACTED]"} | 401; no profile | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-T004 | Security: Invalid session cookie | {"token": "[REDACTED]"} | 401; no profile | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-T005 | Security: Invalid session cookie | {"token": "[REDACTED]"} | 401; no profile | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-J001 | Security: Reject malformed/unsupported JSON | {"raw": "{\"weight\":", "content_type": "application/json"} | 400; no record written | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-J002 | Security: Reject malformed/unsupported JSON | {"raw": "null", "content_type": "application/json"} | 400; no record written | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-J003 | Security: Reject malformed/unsupported JSON | {"raw": "[]", "content_type": "application/json"} | 400; no record written | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-J004 | Security: Reject malformed/unsupported JSON | {"raw": "{} {}", "content_type": "application/json"} | 400; no record written | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-J005 | Security: Reject malformed/unsupported JSON | {"raw": "{\"unknown\":1}", "content_type": "application/json"} | 400; no record written | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-J006 | Security: Reject malformed/unsupported JSON | {"raw": "{}", "content_type": "text/plain"} | 415; no record written | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-J007 | Security: Reject malformed/unsupported JSON | {"raw": "", "content_type": "application/json"} | 400; no record written | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-J008 | Security: Reject malformed/unsupported JSON | {"raw": "{\"weight\":1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111… [full value in JSON] | 413; no record written | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-X001 | Security: Deny cross-user weight access | {"owner": "account A", "caller": "account B", "resource": "weight"} | 403 for explicit resource access; caller lists exclude owner data | POST /api/register: 200; POST /api/verify: 201; POST /api/login: 200; POST /api/profile: 201; QUERY /api/profile: 200; POST /api/register: 200; POST /api/verify: 201; POST /api/login: 200; POST /api/profile: 201; QUERY /api/profile: 200; QUERY /api/workout/days: 200; POST /api/logs/weight: 200; QUERY /api/logs/weight: 200; QUERY /api/logs/weight: 403 | Pass | 5.107 |
| SEC-X002 | Security: Deny cross-user day access | {"owner": "account A", "caller": "account B", "resource": "day"} | 403 for explicit resource access; caller lists exclude owner data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-X003 | Security: Deny cross-user scheduled access | {"owner": "account A", "caller": "account B", "resource": "scheduled"} | 403 for explicit resource access; caller lists exclude owner data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-X004 | Security: Deny cross-user workout access | {"owner": "account A", "caller": "account B", "resource": "workout"} | 403 for explicit resource access; caller lists exclude owner data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-X005 | Security: Deny cross-user set access | {"owner": "account A", "caller": "account B", "resource": "set"} | 403 for explicit resource access; caller lists exclude owner data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-X006 | Security: Deny cross-user write-workout access | {"owner": "account A", "caller": "account B", "resource": "write-workout"} | 403 for explicit resource access; caller lists exclude owner data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-X007 | Security: Deny cross-user write-set access | {"owner": "account A", "caller": "account B", "resource": "write-set"} | 403 for explicit resource access; caller lists exclude owner data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-X008 | Security: Deny cross-user logout access | {"owner": "account A", "caller": "account B", "resource": "logout"} | 403 for explicit resource access; caller lists exclude owner data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-X009 | Security: Deny cross-user lists access | {"owner": "account A", "caller": "account B", "resource": "lists"} | 403 for explicit resource access; caller lists exclude owner data | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-101 | Security: Reject untrusted browser origin | {"Origin": "https://untrusted.example.test"} | 403 without Access-Control-Allow-Origin | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-102 | Security: Bearer authentication is unsupported | {"Authorization": "[REDACTED]"} | 401 without session cookie | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-103 | Security: Sanitize rejected credential response | {"username": "[REDACTED]", "password": "[REDACTED]"} | 400 without SQL, stack traces, secrets or session cookie | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-104 | Security: Missing resource returns a bounded error | {"id": 2147483647} | 404 JSON without internal error detail | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-105 | Security: Authenticated profile cannot target another user | {"UserID": "<other account>"} | Profile remains scoped to caller regardless of ignored QUERY body | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| SEC-106 | Security: Responses prohibit caching and content sniffing | {} | Cache-Control=no-store; X-Content-Type-Options=nosniff | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-001 | Workouts: Generate 0-day sedentary schedule | {"activity_level": "sedentary", "training_days": 0} | 201; seven schedule entries with 0 active days; valid split; exercise references resolve | POST /api/register: 200; POST /api/verify: 201; POST /api/login: 200; POST /api/profile: 201; QUERY /api/profile: 200; QUERY /api/workout/plan: 200; QUERY /api/workout/days: 200; QUERY /api/workout/day/exercises: 200 | Pass | 2.829 |
| WOR-002 | Workouts: Generate 1-day light schedule | {"activity_level": "light", "training_days": 1} | 201; seven schedule entries with 1 active days; valid split; exercise references resolve | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-003 | Workouts: Generate 2-day light schedule | {"activity_level": "light", "training_days": 2} | 201; seven schedule entries with 2 active days; valid split; exercise references resolve | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-004 | Workouts: Generate 3-day moderate schedule | {"activity_level": "moderate", "training_days": 3} | 201; seven schedule entries with 3 active days; valid split; exercise references resolve | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-005 | Workouts: Generate 4-day moderate schedule | {"activity_level": "moderate", "training_days": 4} | 201; seven schedule entries with 4 active days; valid split; exercise references resolve | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-006 | Workouts: Generate 5-day moderate schedule | {"activity_level": "moderate", "training_days": 5} | 201; seven schedule entries with 5 active days; valid split; exercise references resolve | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-007 | Workouts: Generate 6-day heavy schedule | {"activity_level": "heavy", "training_days": 6} | 201; seven schedule entries with 6 active days; valid split; exercise references resolve | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-008 | Workouts: Generate 7-day heavy schedule | {"activity_level": "heavy", "training_days": 7} | 201; seven schedule entries with 7 active days; valid split; exercise references resolve | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-009 | Workouts: Generate 7-day athlete schedule | {"activity_level": "athlete", "training_days": 7} | 201; seven schedule entries with 7 active days; valid split; exercise references resolve | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-101 | Workouts: Generate weight-gain home plan | {"goal": "weight_gain", "place": "home"} | Workout plan retains goal; scheduled catalog exercise type is home | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-102 | Workouts: Retrieve individual schedule and exercise details | {} | 200 with matching IDs and exercise metadata | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-103 | Workouts: Catalog uses exclusive ascending cursor | {"muscle_group": "Chest", "steps": 2} | Non-overlapping pages, ascending IDs, matching muscle group | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-104 | Workouts: Record completed workout and retrieve by ID | {"duration_minutes": 45} | 200; saved parent/day/duration accessible | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-105 | Workouts: Exercise set identical retry is idempotent | {"set_number": 1, "reps": 12, "weight": 0} | Both writes return 200; one stored set | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-106 | Workouts: Conflicting retry preserves original set | {"reps": "12 then 13"} | 409 conflict; original reps stay 12 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-201 | Workouts: Reject invalid completed workout | {} | 400; no workout added | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-202 | Workouts: Reject invalid completed workout | {"workout_day_id": 0, "duration_minutes": 45} | 400; no workout added | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-203 | Workouts: Reject invalid completed workout | {"workout_day_id": -1, "duration_minutes": 45} | 400; no workout added | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-204 | Workouts: Reject invalid completed workout | {"duration_minutes": 0} | 400; no workout added | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-205 | Workouts: Reject invalid completed workout | {"duration_minutes": -1} | 400; no workout added | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-206 | Workouts: Reject invalid completed workout | {"duration_minutes": 2147483648} | 400; no workout added | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-207 | Workouts: Reject invalid completed workout | {"note": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa… [full value in JSON] | 400; no workout added | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-301 | Workouts: Reject invalid catalog filter | {} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-302 | Workouts: Reject invalid catalog filter | {"muscle_group": "Chest", "steps": 101} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-303 | Workouts: Reject invalid catalog filter | {"muscle_group": "Chest", "steps": -1} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-304 | Workouts: Reject invalid catalog filter | {"muscle_group": "Chest", "lastId": -1} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |
| WOR-305 | Workouts: Reject invalid catalog filter | {"id": -1} | 400 | No case HTTP observation; Collected but not executed | Blocked | 0.000 |

## 4.11.4 Testing Results

Declared cases: **232**. Actually executed to a Pass/Fail outcome: **8**. Pass: **8**; Fail: **0**; Skip: **0**; Blocked: **224**.

Pass rate: **100.00%** = 8 / (8 + 0) × 100; Skip and Blocked excluded. Total wall time: **33.704 s**, including provisioning, waits and cleanup. Per-case durations include setup/call/teardown and intentional pacing; these are not server performance benchmarks.

The denominator excludes skipped and blocked cases. A test counts as executed in these statistics only when it reaches a Pass or Fail outcome. Partial preparation requests for blocked cases are retained as evidence but do not constitute completed tests. HTML charts derive solely from these counts. No prior report's results are included in the current statistics.

## 4.11.5 Discussion of Results

Failed cases are retained as observed outcomes; application business logic was not modified to obtain passing results. Blocked cases denote unmet prerequisites or infrastructure failures. Skipped cases identify unsupported features, explicitly excluded integrations or manual checks. No unexecuted case is counted as passed. The failure count concerns automated case outcomes and must not be interpreted as a count of distinct defects.

- **DIAG-001 — Verification code exposed in backend logs (High).** A separate runtime log diagnostic detected the pattern `token: [REDACTED]` during SMTP verification. This is not an API test outcome. Reproduce by registering a synthetic account against the local SMTP sink and inspecting the isolated process log; `backend/pkg/auth/sendEmail.go:23` logs the raw code. Code values and raw logs are not retained. Remove the code logging in a separately reviewed application fix and restrict log access.

This run tests HTTP interfaces of the actual Go backend against an isolated MySQL database. API outcomes are checked through HTTP, never SQL table assertions. SELECT 1 is used solely for database startup readiness. Verification codes come from the local SMTP sink's HTTP mailbox. Email delivery to real providers, physical-device behavior, 24-hour session expiry, SQLite startup snapshots, and database failover are outside this automated evidence. The application has no profile update or log update/delete operations. Simulated AI results establish boundary handling, not live OpenAI integration or response quality. Existing native tests use controlled responses and are separate from this run.

Cases requiring additional work:

- AI-002: Collected but not executed
- AI-003: Collected but not executed
- AI-004: Collected but not executed
- AI-005: Collected but not executed
- AI-006: Collected but not executed
- AI-007: Collected but not executed
- AI-008: Collected but not executed
- AI-101: Collected but not executed
- AI-102: Collected but not executed
- AI-103: Collected but not executed
- AI-104: Collected but not executed
- AI-105: Collected but not executed
- AI-106: Collected but not executed
- AI-107: Collected but not executed
- AI-108: Collected but not executed
- AI-109: Collected but not executed
- AI-110: Collected but not executed
- AI-201: Collected but not executed
- AI-202: Collected but not executed
- AI-203: Collected but not executed
- AUTH-002: Collected but not executed
- AUTH-003: Collected but not executed
- AUTH-004: Collected but not executed
- AUTH-005: Collected but not executed
- AUTH-006: Collected but not executed
- AUTH-007: Collected but not executed
- AUTH-008: Collected but not executed
- AUTH-009: Collected but not executed
- AUTH-010: Collected but not executed
- AUTH-011: Collected but not executed
- AUTH-012: Collected but not executed
- AUTH-013: Collected but not executed
- NUT-001: Collected but not executed
- NUT-002: Collected but not executed
- NUT-004: Collected but not executed
- NUT-005: Collected but not executed
- NUT-006: Collected but not executed
- NUT-007: Collected but not executed
- NUT-008: Collected but not executed
- NUT-009: Collected but not executed
- NUT-101: Collected but not executed
- PRO-001: Collected but not executed
- PRO-002: Collected but not executed
- PRO-003: Collected but not executed
- PRO-004: Collected but not executed
- PRO-005: Collected but not executed
- PRO-006: Collected but not executed
- PRO-007: Collected but not executed
- PRO-008: Collected but not executed
- PRO-009: Collected but not executed
- PRO-010: Collected but not executed
- PRO-011: Collected but not executed
- PRO-012: Collected but not executed
- PRO-013: Collected but not executed
- PRO-014: Collected but not executed
- PRO-015: Collected but not executed
- PRO-016: Collected but not executed
- PRO-017: Collected but not executed
- PRO-018: Collected but not executed
- PRO-019: Collected but not executed
- PRO-020: Collected but not executed
- PRO-021: Collected but not executed
- PRO-102: Collected but not executed
- PRO-103: Collected but not executed
- PRO-104: Collected but not executed
- PRO-105: Collected but not executed
- PRO-106: Collected but not executed
- PRO-107: Collected but not executed
- PRG-002: Collected but not executed
- PRG-003: Collected but not executed
- PRG-004: Collected but not executed
- PRG-005: Collected but not executed
- PRG-006: Collected but not executed
- PRG-007: Collected but not executed
- PRG-101: Collected but not executed
- PRG-102: Collected but not executed
- PRG-103: Collected but not executed
- PRG-104: Collected but not executed
- PRG-105: Collected but not executed
- PRG-106: Collected but not executed
- PRG-107: Collected but not executed
- PRG-108: Collected but not executed
- PRG-109: Collected but not executed
- PRG-201: Collected but not executed
- PRG-202: Collected but not executed
- PRG-301: Collected but not executed
- PRG-302: Collected but not executed
- PRG-303: Collected but not executed
- PRG-304: Collected but not executed
- PRG-401: Collected but not executed
- PRG-402: Collected but not executed
- PRG-403: Collected but not executed
- PRG-404: Collected but not executed
- PRG-405: Collected but not executed
- PRG-406: Collected but not executed
- PRG-407: Collected but not executed
- REG-001: Collected but not executed
- REG-002: Collected but not executed
- REG-003: Collected but not executed
- REG-004: Collected but not executed
- REG-005: Collected but not executed
- REG-006: Collected but not executed
- REG-007: Collected but not executed
- REG-008: Collected but not executed
- REG-009: Collected but not executed
- REG-010: Collected but not executed
- REG-011: Collected but not executed
- REG-012: Collected but not executed
- REG-013: Collected but not executed
- REG-014: Collected but not executed
- REG-015: Collected but not executed
- REG-016: Collected but not executed
- REG-017: Collected but not executed
- REG-101: Collected but not executed
- REG-102: Collected but not executed
- REG-103: Collected but not executed
- REG-105: Collected but not executed
- REG-106: Collected but not executed
- REG-107: Collected but not executed
- REG-108: Collected but not executed
- REG-109: Collected but not executed
- REG-110: Collected but not executed
- REG-111: Collected but not executed
- REG-112: Collected but not executed
- REG-113: Collected but not executed
- SEC-U001: Collected but not executed
- SEC-U002: Collected but not executed
- SEC-U003: Collected but not executed
- SEC-U004: Collected but not executed
- SEC-U005: Collected but not executed
- SEC-U006: Collected but not executed
- SEC-U007: Collected but not executed
- SEC-U008: Collected but not executed
- SEC-U009: Collected but not executed
- SEC-U010: Collected but not executed
- SEC-U011: Collected but not executed
- SEC-U012: Collected but not executed
- SEC-U013: Collected but not executed
- SEC-U014: Collected but not executed
- SEC-U015: Collected but not executed
- SEC-U016: Collected but not executed
- SEC-O001: Collected but not executed
- SEC-M001: Collected but not executed
- SEC-O002: Collected but not executed
- SEC-M002: Collected but not executed
- SEC-O003: Collected but not executed
- SEC-M003: Collected but not executed
- SEC-O004: Collected but not executed
- SEC-M004: Collected but not executed
- SEC-O005: Collected but not executed
- SEC-M005: Collected but not executed
- SEC-O006: Collected but not executed
- SEC-M006: Collected but not executed
- SEC-O007: Collected but not executed
- SEC-M007: Collected but not executed
- SEC-O008: Collected but not executed
- SEC-M008: Collected but not executed
- SEC-O009: Collected but not executed
- SEC-M009: Collected but not executed
- SEC-O010: Collected but not executed
- SEC-M010: Collected but not executed
- SEC-O011: Collected but not executed
- SEC-M011: Collected but not executed
- SEC-O012: Collected but not executed
- SEC-M012: Collected but not executed
- SEC-O013: Collected but not executed
- SEC-M013: Collected but not executed
- SEC-O014: Collected but not executed
- SEC-M014: Collected but not executed
- SEC-O015: Collected but not executed
- SEC-M015: Collected but not executed
- SEC-T001: Collected but not executed
- SEC-T002: Collected but not executed
- SEC-T003: Collected but not executed
- SEC-T004: Collected but not executed
- SEC-T005: Collected but not executed
- SEC-J001: Collected but not executed
- SEC-J002: Collected but not executed
- SEC-J003: Collected but not executed
- SEC-J004: Collected but not executed
- SEC-J005: Collected but not executed
- SEC-J006: Collected but not executed
- SEC-J007: Collected but not executed
- SEC-J008: Collected but not executed
- SEC-X002: Collected but not executed
- SEC-X003: Collected but not executed
- SEC-X004: Collected but not executed
- SEC-X005: Collected but not executed
- SEC-X006: Collected but not executed
- SEC-X007: Collected but not executed
- SEC-X008: Collected but not executed
- SEC-X009: Collected but not executed
- SEC-101: Collected but not executed
- SEC-102: Collected but not executed
- SEC-103: Collected but not executed
- SEC-104: Collected but not executed
- SEC-105: Collected but not executed
- SEC-106: Collected but not executed
- WOR-002: Collected but not executed
- WOR-003: Collected but not executed
- WOR-004: Collected but not executed
- WOR-005: Collected but not executed
- WOR-006: Collected but not executed
- WOR-007: Collected but not executed
- WOR-008: Collected but not executed
- WOR-009: Collected but not executed
- WOR-101: Collected but not executed
- WOR-102: Collected but not executed
- WOR-103: Collected but not executed
- WOR-104: Collected but not executed
- WOR-105: Collected but not executed
- WOR-106: Collected but not executed
- WOR-201: Collected but not executed
- WOR-202: Collected but not executed
- WOR-203: Collected but not executed
- WOR-204: Collected but not executed
- WOR-205: Collected but not executed
- WOR-206: Collected but not executed
- WOR-207: Collected but not executed
- WOR-301: Collected but not executed
- WOR-302: Collected but not executed
- WOR-303: Collected but not executed
- WOR-304: Collected but not executed
- WOR-305: Collected but not executed

## 4.11.6 Testing Summary

The generated artifacts provide repeatable evidence for the implemented API scope. Re-run `python3 blackbox-tests/run_tests.py` from the repository root to create a fresh timestamped result directory. Remaining work includes the explicitly skipped or blocked cases above and independent mobile-device validation. These observations do not establish production capacity, absence of all security defects, or external-provider response quality.
