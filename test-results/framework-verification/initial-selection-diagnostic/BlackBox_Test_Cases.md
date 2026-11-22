# TrainIQ Black-Box Test Inventory

Each parameterized case has a unique ID. Expectations are declared before execution. Synthetic credentials are redacted; concrete non-secret measurements and HTTP evidence are retained in JSON.

| ID | Feature / objective | Technique / mode | Input | Expected output |
| --- | --- | --- | --- | --- |
| AI-001 | KITO AI: Valid fitness question yields nonempty reply | Positive / end-to-end / API + simulated AI or explicit live mode | {"message": "How can I warm up before my workout?", "utc_offset_minutes": 180} | 200 Chatbot nonempty string; user and assistant history persisted |
| AI-002 | KITO AI: External provider outage preserves input | Fault injection / SIMULATED AI | {"message": "[bb:upstream-error] How should I warm up?"} | 502 generic error; user message remains in history; no assistant reply |
| AI-003 | KITO AI: Empty provider output is handled | Fault injection / SIMULATED AI | {"message": "[bb:empty-reply] Give a fitness tip"} | 502; no empty assistant message saved |
| AI-004 | KITO AI: Incomplete provider output is handled | Fault injection / SIMULATED AI | {"message": "[bb:incomplete] Give a fitness tip"} | 502; no incomplete assistant message saved |
| AI-005 | KITO AI: Live OpenAI integration | Positive / LIVE OpenAI only | {"message": "Suggest one general warm-up habit."} | 200 nonempty Chatbot reply from live provider |
| AI-006 | KITO AI: History uses exclusive cursor and chronological output | Boundary value / SIMULATED AI | {"limit": 2} | Two chronological latest messages; older non-overlapping page |
| AI-007 | KITO AI: Hourly quota rejects the 31st message | Boundary value / SIMULATED AI | {"message_count": 31} | First 30 accepted, 31st returns 429 and Retry-After=3600 |
| AI-008 | KITO AI: Accept 2000 Unicode characters | Boundary value / SIMULATED AI | {"message": "健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健健… [full value in JSON] | 200 with nonempty structured reply |
| AI-101 | KITO AI: Reject invalid chat message/payload | Boundary value / equivalence partitioning / API | {} | 400; no message persisted |
| AI-102 | KITO AI: Reject invalid chat message/payload | Boundary value / equivalence partitioning / API | {"message": ""} | 400; no message persisted |
| AI-103 | KITO AI: Reject invalid chat message/payload | Boundary value / equivalence partitioning / API | {"message": " \n\t "} | 400; no message persisted |
| AI-104 | KITO AI: Reject invalid chat message/payload | Boundary value / equivalence partitioning / API | {"message": 42} | 400; no message persisted |
| AI-105 | KITO AI: Reject invalid chat message/payload | Boundary value / equivalence partitioning / API | {"message": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa… [full value in JSON] | 400; no message persisted |
| AI-106 | KITO AI: Reject invalid chat message/payload | Boundary value / equivalence partitioning / API | {"message": "​"} | 400; no message persisted |
| AI-107 | KITO AI: Reject invalid chat message/payload | Boundary value / equivalence partitioning / API | {"message": "bad\u0001control"} | 400; no message persisted |
| AI-108 | KITO AI: Reject invalid chat message/payload | Boundary value / equivalence partitioning / API | {"message": "hello", "unexpected": 1} | 400; no message persisted |
| AI-109 | KITO AI: Reject invalid chat message/payload | Boundary value / equivalence partitioning / API | {"message": "hello", "utc_offset_minutes": -721} | 400; no message persisted |
| AI-110 | KITO AI: Reject invalid chat message/payload | Boundary value / equivalence partitioning / API | {"message": "hello", "utc_offset_minutes": 841} | 400; no message persisted |
| AI-201 | KITO AI: Reject invalid chat history pagination | Boundary value / API | {"limit": 0} | 400 |
| AI-202 | KITO AI: Reject invalid chat history pagination | Boundary value / API | {"limit": 101} | 400 |
| AI-203 | KITO AI: Reject invalid chat history pagination | Boundary value / API | {"before": -1} | 400 |
| AUTH-001 | Authentication: Successful username login issues a protected session | Positive / end-to-end / API | {"username": "[REDACTED]", "password": "[REDACTED]"} | 200 Login; HttpOnly SameSite=Lax session; protected QUERY accepted |
| AUTH-002 | Authentication: Incorrect password is rejected | Equivalence partitioning / negative testing / API | {"password": "[REDACTED]"} | 400; no session |
| AUTH-003 | Authentication: Nonexistent account is rejected | Equivalence partitioning / negative testing / API | {"username": "[REDACTED]", "password": "[REDACTED]"} | 400; no session |
| AUTH-004 | Authentication: Missing credentials are rejected | Equivalence partitioning / negative testing / API | {} | 400; no session |
| AUTH-005 | Authentication: Empty credential strings are rejected | Equivalence partitioning / negative testing / API | {"username": "[REDACTED]", "password": "[REDACTED]"} | 400; no session |
| AUTH-006 | Authentication: Missing password is rejected | Equivalence partitioning / negative testing / API | {"username": "[REDACTED]"} | 400; no session |
| AUTH-007 | Authentication: Missing username is rejected | Equivalence partitioning / negative testing / API | {"password": "[REDACTED]"} | 400; no session |
| AUTH-008 | Authentication: Email is not a supported login field | Equivalence partitioning / negative testing / API | {"email": "[REDACTED]", "password": "[REDACTED]"} | 400 unknown field; login accepts username |
| AUTH-009 | Authentication: Logout invalidates a previously issued cookie | End-to-end / positive / API | {"userId": "<own ID>"} | 200 Logout; replayed cookie returns 401 |
| AUTH-010 | Authentication: Second login replaces the first session | State transition / API | {} | new cookie works; old cookie returns 401 |
| AUTH-011 | Authentication: Changing User-Agent invalidates the session | State transition / API | {"User-Agent": "different-agent"} | 401 for changed agent and replay with original agent |
| AUTH-012 | Authentication: Cookie advertises a 24-hour expiry | Boundary value analysis / API | {} | Max-Age=86400; expiry present |
| AUTH-013 | Authentication: Wall-clock session expiry | Equivalence partitioning / negative testing / Manual / long-running | {"wait": "24 hours"} | 401 after 24-hour session lifetime |
| NUT-001 | Nutrition: Verify independent calorie/macro oracle: male-sedentary-loss | Equivalence partitioning / independent arithmetic / API | {"activity_level": "sedentary", "training_days": 0} | DailyCalories=1736; Protien=160; Carb=116; Fat=70; macro energy deficit 0..3 kcal |
| NUT-002 | Nutrition: Verify independent calorie/macro oracle: male-light-loss | Equivalence partitioning / independent arithmetic / API | {"activity_level": "light", "training_days": 2} | DailyCalories=2047; Protien=160; Carb=194; Fat=70; macro energy deficit 0..3 kcal |
| NUT-003 | Nutrition: Verify independent calorie/macro oracle: male-moderate-loss | Equivalence partitioning / independent arithmetic / API | {} | DailyCalories=2359; Protien=160; Carb=272; Fat=70; macro energy deficit 0..3 kcal |
| NUT-004 | Nutrition: Verify independent calorie/macro oracle: male-heavy-loss | Equivalence partitioning / independent arithmetic / API | {"activity_level": "heavy", "training_days": 6} | DailyCalories=2670; Protien=160; Carb=350; Fat=70; macro energy deficit 0..3 kcal |
| NUT-005 | Nutrition: Verify independent calorie/macro oracle: male-athlete-loss | Equivalence partitioning / independent arithmetic / API | {"activity_level": "athlete", "training_days": 7} | DailyCalories=2982; Protien=160; Carb=428; Fat=70; macro energy deficit 0..3 kcal |
| NUT-006 | Nutrition: Verify independent calorie/macro oracle: male-moderate-gain | Equivalence partitioning / independent arithmetic / API | {"goal": "weight_gain"} | DailyCalories=3159; Protien=160; Carb=472; Fat=70; macro energy deficit 0..3 kcal |
| NUT-007 | Nutrition: Verify independent calorie/macro oracle: female-moderate-loss | Equivalence partitioning / independent arithmetic / API | {"gender": "female"} | DailyCalories=2101; Protien=160; Carb=207; Fat=70; macro energy deficit 0..3 kcal |
| NUT-008 | Nutrition: Verify independent calorie/macro oracle: bodyfat-moderate-loss | Equivalence partitioning / independent arithmetic / API | {"body_fat": "20%"} | DailyCalories=2316; Protien=128; Carb=325; Fat=56; macro energy deficit 0..3 kcal |
| NUT-009 | Nutrition: Verify independent calorie/macro oracle: bodyfat-moderate-gain | Equivalence partitioning / independent arithmetic / API | {"body_fat": "20", "goal": "weight_gain"} | DailyCalories=3116; Protien=128; Carb=525; Fat=56; macro energy deficit 0..3 kcal |
| NUT-101 | Nutrition: Repeated reads preserve saved nutrition plan | End-to-end / API | {} | Identical plan before and after reauthentication |
| PRO-001 | Profile: Reject missing fields | Boundary value / decision table / API | {} | 400; no profile or plans persisted |
| PRO-002 | Profile: Reject negative weight | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": -1, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-003 | Profile: Reject zero height | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 0, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-004 | Profile: Reject age 12 | Boundary value / decision table / API | {"age": 12, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-005 | Profile: Reject age 101 | Boundary value / decision table / API | {"age": 101, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-006 | Profile: Reject invalid goal | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "maintenance", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-007 | Profile: Reject invalid gender | Boundary value / decision table / API | {"age": 30, "gender": "unknown", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-008 | Profile: Reject invalid place | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "park"} | 400; no profile or plans persisted |
| PRO-009 | Profile: Reject unknown activity | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "unknown", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-010 | Profile: Reject sedentary with training | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "sedentary", "training_days": 1, "place": "gym"} | 400; no profile or plans persisted |
| PRO-011 | Profile: Reject moderate with two days | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 2, "place": "gym"} | 400; no profile or plans persisted |
| PRO-012 | Profile: Reject negative days | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": -1, "place": "gym"} | 400; no profile or plans persisted |
| PRO-013 | Profile: Reject eight days | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 8, "place": "gym"} | 400; no profile or plans persisted |
| PRO-014 | Profile: Reject negative target | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": -1, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-015 | Profile: Reject body fat 100 | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "100", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-016 | Profile: Reject body fat NaN | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "NaN", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-017 | Profile: Reject negative body fat | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "-1", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-018 | Profile: Reject precision over two decimals | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 80.001, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-019 | Profile: Reject weight 1000 | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 180, "weight": 1000, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-020 | Profile: Reject height 1000 | Boundary value / decision table / API | {"age": 30, "gender": "male", "height": 1000, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 400; no profile or plans persisted |
| PRO-021 | Profile: Reject derived macro energy exceeding calories | Boundary value / decision table / API | {"age": 100, "gender": "male", "height": 100, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "sedentary", "training_days": 0, "place": "gym"} | 400; no profile or plans persisted |
| PRO-101 | Profile: Create and retrieve all profile fields | End-to-end / positive / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 201 then 200 matching profile; generated plans accessible |
| PRO-102 | Profile: Repeated creation preserves original profile | State transition / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 409; original measurements unchanged |
| PRO-103 | Profile: Profile persists after reauthentication | End-to-end / API | {"age": 30, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 200 with same persisted values after login |
| PRO-104 | Profile: Read before profile creation | Negative / API | {} | 404 resource absent |
| PRO-105 | Profile: Profile editing workflow | Equivalence partitioning / negative testing / Unsupported feature | {} | No profile update operation is implemented |
| PRO-106 | Profile: Accept lower age boundary | Boundary value / API | {"age": 13, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_loss", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 201; age 13 returned |
| PRO-107 | Profile: Accept upper age boundary | Boundary value / API | {"age": 100, "gender": "male", "height": 180, "weight": 80, "body_fat": "0", "target_weight": 75, "goal": "weight_gain", "activity_level": "moderate", "training_days": 3, "place": "gym"} | 201; age 100 returned |
| PRG-001 | Progress: Add and retrieve weight record | End-to-end / API | {"weight": 79.25, "note": "TM471B check-in"} | 200; record returned by list and ID |
| PRG-002 | Progress: Weight history persists after reauthentication | End-to-end / API | {"weight": 79.25, "note": "TM471B persistence"} | Same record after new login |
| PRG-003 | Progress: Descending exclusive weight pagination | Boundary value / API | {"weights": [80, 79, 78], "limit": 2} | Newest two then older page without duplicates |
| PRG-004 | Progress: Empty histories return arrays | Positive / API | {} | Weight/workout/exercise/chat histories return [] |
| PRG-005 | Progress: Workout and exercise history persists | End-to-end / API | {} | Saved workout and set returned after reauthentication |
| PRG-006 | Progress: Update weight record | Equivalence partitioning / negative testing / Unsupported feature | {} | No update operation is implemented |
| PRG-007 | Progress: Delete weight record | Equivalence partitioning / negative testing / Unsupported feature | {} | No delete operation is implemented |
| PRG-101 | Progress: Reject invalid weight log | Boundary value / API | {} | 400; history remains empty |
| PRG-102 | Progress: Reject invalid weight log | Boundary value / API | {"weight": -1, "note": "test"} | 400; history remains empty |
| PRG-103 | Progress: Reject invalid weight log | Boundary value / API | {"weight": 0, "note": "test"} | 400; history remains empty |
| PRG-104 | Progress: Reject invalid weight log | Boundary value / API | {"weight": 1000, "note": "test"} | 400; history remains empty |
| PRG-105 | Progress: Reject invalid weight log | Boundary value / API | {"weight": 80.001, "note": "test"} | 400; history remains empty |
| PRG-106 | Progress: Reject invalid weight log | Boundary value / API | {"weight": 80, "note": ""} | 400; history remains empty |
| PRG-107 | Progress: Reject invalid weight log | Boundary value / API | {"weight": 80, "note": "   "} | 400; history remains empty |
| PRG-108 | Progress: Reject invalid weight log | Boundary value / API | {"weight": 80, "note": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa… [full value in JSON] | 400; history remains empty |
| PRG-109 | Progress: Reject invalid weight log | Boundary value / API | {"weight": "eighty", "note": "test"} | 400; history remains empty |
| PRG-201 | Progress: Accept weight storage boundary | Boundary value / API | {"weight": 0.01, "note": "TM471B boundary"} | 200; value persists to two decimals |
| PRG-202 | Progress: Accept weight storage boundary | Boundary value / API | {"weight": 999.99, "note": "TM471B boundary"} | 200; value persists to two decimals |
| PRG-301 | Progress: Reject invalid history cursor/limit | Boundary value / API | {"limit": 101} | 400 |
| PRG-302 | Progress: Reject invalid history cursor/limit | Boundary value / API | {"limit": -1} | 400 |
| PRG-303 | Progress: Reject invalid history cursor/limit | Boundary value / API | {"before": -1} | 400 |
| PRG-304 | Progress: Reject invalid history cursor/limit | Boundary value / API | {"id": -1} | 400 |
| PRG-401 | Progress: Reject invalid exercise record | Boundary value / API | {"set_number": 0} | 400; no set inserted |
| PRG-402 | Progress: Reject invalid exercise record | Boundary value / API | {"reps": 0} | 400; no set inserted |
| PRG-403 | Progress: Reject invalid exercise record | Boundary value / API | {"weight": -1} | 400; no set inserted |
| PRG-404 | Progress: Reject invalid exercise record | Boundary value / API | {"weight": 10000} | 400; no set inserted |
| PRG-405 | Progress: Reject invalid exercise record | Boundary value / API | {"weight": 1.001} | 400; no set inserted |
| PRG-406 | Progress: Reject invalid exercise record | Boundary value / API | {"exercise_id": 0} | 400; no set inserted |
| PRG-407 | Progress: Reject invalid exercise record | Boundary value / API | {"workout_log_id": 0} | 400; no set inserted |
| REG-001 | Registration: Reject missing-all | Boundary value / equivalence partitioning / API | {} | 400 Register; no account created |
| REG-002 | Registration: Reject username-missing | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-003 | Registration: Reject email-missing | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-004 | Registration: Reject password-missing | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-005 | Registration: Reject email-format | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-006 | Registration: Reject email-151-bytes | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-007 | Registration: Reject weak-password | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-008 | Registration: Reject password-7 | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-009 | Registration: Reject password-73 | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-010 | Registration: Reject no-uppercase | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-011 | Registration: Reject no-lowercase | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-012 | Registration: Reject no-number | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-013 | Registration: Reject no-symbol | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-014 | Registration: Reject username-2 | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-015 | Registration: Reject username-21 | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-016 | Registration: Reject username-digit | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-017 | Registration: Reject username-space | Boundary value / equivalence partitioning / API | {"username": "[REDACTED]", "email": "[REDACTED]", "password": "[REDACTED]"} | 400 Register; no account created |
| REG-101 | Registration: Register a valid dedicated account | State transition / boundary value / API + simulated SMTP | {"workflow": "valid"} | 200 Register; mail captured in local SMTP sink |
| REG-102 | Registration: Reject an existing verified email | State transition / boundary value / API + simulated SMTP | {"workflow": "duplicate-email"} | 409 |
| REG-103 | Registration: Reject an existing verified username | State transition / boundary value / API + simulated SMTP | {"workflow": "duplicate-username"} | 409 |
| REG-104 | Registration: Accept correct six-digit verification code | State transition / boundary value / API + simulated SMTP | {"workflow": "correct"} | 201 Verify; credentials permit login |
| REG-105 | Registration: Reject an incorrect verification code | State transition / boundary value / API + simulated SMTP | {"workflow": "incorrect"} | 400 Invalid verification code; correct code remains usable |
| REG-106 | Registration: Reject verification without a pending registration | State transition / boundary value / API + simulated SMTP | {"workflow": "unknown"} | 400 No pending verification |
| REG-107 | Registration: Reject an expired verification code after real elapsed time | State transition / boundary value / API + simulated SMTP | {"workflow": "expired"} | 400 expiry/no pending; login still rejected |
| REG-108 | Registration: Reject immediate resend | State transition / boundary value / API + simulated SMTP | {"workflow": "cooldown"} | 403 Wait 30 seconds |
| REG-109 | Registration: Send replacement after cooldown | State transition / boundary value / API + simulated SMTP | {"workflow": "resend"} | 200 Resend; new verification code permits account creation |
| REG-110 | Registration: Limit incorrect verification attempts | State transition / boundary value / API + simulated SMTP | {"workflow": "attempts"} | 400 after five failures; correct code cannot bypass limit |
| REG-111 | Registration: Resend requires pending registration | State transition / boundary value / API + simulated SMTP | {"workflow": "resend-unknown"} | 400 |
| REG-112 | Registration: Accept minimum eight-byte password | State transition / boundary value / API + simulated SMTP | {"workflow": "password-8"} | 200 registration and 201 verification |
| REG-113 | Registration: Accept maximum 72-byte password | State transition / boundary value / API + simulated SMTP | {"workflow": "password-72"} | 200 registration and 201 verification |
| SEC-U001 | Security: Anonymous POST /api/logout | Equivalence partitioning / negative testing / API | {"method": "POST", "path": "/api/logout"} | 401; no protected data |
| SEC-U002 | Security: Anonymous POST /api/profile | Equivalence partitioning / negative testing / API | {"method": "POST", "path": "/api/profile"} | 401; no protected data |
| SEC-U003 | Security: Anonymous QUERY /api/profile | Equivalence partitioning / negative testing / API | {"method": "QUERY", "path": "/api/profile"} | 401; no protected data |
| SEC-U004 | Security: Anonymous QUERY /api/plan | Equivalence partitioning / negative testing / API | {"method": "QUERY", "path": "/api/plan"} | 401; no protected data |
| SEC-U005 | Security: Anonymous QUERY /api/workout/plan | Equivalence partitioning / negative testing / API | {"method": "QUERY", "path": "/api/workout/plan"} | 401; no protected data |
| SEC-U006 | Security: Anonymous QUERY /api/workout/days | Equivalence partitioning / negative testing / API | {"method": "QUERY", "path": "/api/workout/days"} | 401; no protected data |
| SEC-U007 | Security: Anonymous QUERY /api/workout/day/exercises | Equivalence partitioning / negative testing / API | {"method": "QUERY", "path": "/api/workout/day/exercises"} | 401; no protected data |
| SEC-U008 | Security: Anonymous QUERY /api/exercise | Equivalence partitioning / negative testing / API | {"method": "QUERY", "path": "/api/exercise"} | 401; no protected data |
| SEC-U009 | Security: Anonymous POST /api/logs/weight | Equivalence partitioning / negative testing / API | {"method": "POST", "path": "/api/logs/weight"} | 401; no protected data |
| SEC-U010 | Security: Anonymous QUERY /api/logs/weight | Equivalence partitioning / negative testing / API | {"method": "QUERY", "path": "/api/logs/weight"} | 401; no protected data |
| SEC-U011 | Security: Anonymous POST /api/logs/workout | Equivalence partitioning / negative testing / API | {"method": "POST", "path": "/api/logs/workout"} | 401; no protected data |
| SEC-U012 | Security: Anonymous QUERY /api/logs/workout | Equivalence partitioning / negative testing / API | {"method": "QUERY", "path": "/api/logs/workout"} | 401; no protected data |
| SEC-U013 | Security: Anonymous POST /api/logs/exercise | Equivalence partitioning / negative testing / API | {"method": "POST", "path": "/api/logs/exercise"} | 401; no protected data |
| SEC-U014 | Security: Anonymous QUERY /api/logs/exercise | Equivalence partitioning / negative testing / API | {"method": "QUERY", "path": "/api/logs/exercise"} | 401; no protected data |
| SEC-U015 | Security: Anonymous POST /api/chat | Equivalence partitioning / negative testing / API | {"method": "POST", "path": "/api/chat"} | 401; no protected data |
| SEC-U016 | Security: Anonymous QUERY /api/chat | Equivalence partitioning / negative testing / API | {"method": "QUERY", "path": "/api/chat"} | 401; no protected data |
| SEC-O001 | Security: Preflight /api/login | Positive / API | {"method": "OPTIONS", "path": "/api/login"} | 204 empty body; credentials and origin allowed |
| SEC-M001 | Security: Unsupported DELETE /api/login | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/login"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O002 | Security: Preflight /api/register | Positive / API | {"method": "OPTIONS", "path": "/api/register"} | 204 empty body; credentials and origin allowed |
| SEC-M002 | Security: Unsupported DELETE /api/register | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/register"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O003 | Security: Preflight /api/verify | Positive / API | {"method": "OPTIONS", "path": "/api/verify"} | 204 empty body; credentials and origin allowed |
| SEC-M003 | Security: Unsupported DELETE /api/verify | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/verify"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O004 | Security: Preflight /api/resend | Positive / API | {"method": "OPTIONS", "path": "/api/resend"} | 204 empty body; credentials and origin allowed |
| SEC-M004 | Security: Unsupported DELETE /api/resend | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/resend"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O005 | Security: Preflight /api/logout | Positive / API | {"method": "OPTIONS", "path": "/api/logout"} | 204 empty body; credentials and origin allowed |
| SEC-M005 | Security: Unsupported DELETE /api/logout | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/logout"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O006 | Security: Preflight /api/profile | Positive / API | {"method": "OPTIONS", "path": "/api/profile"} | 204 empty body; credentials and origin allowed |
| SEC-M006 | Security: Unsupported DELETE /api/profile | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/profile"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O007 | Security: Preflight /api/plan | Positive / API | {"method": "OPTIONS", "path": "/api/plan"} | 204 empty body; credentials and origin allowed |
| SEC-M007 | Security: Unsupported DELETE /api/plan | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/plan"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O008 | Security: Preflight /api/workout/plan | Positive / API | {"method": "OPTIONS", "path": "/api/workout/plan"} | 204 empty body; credentials and origin allowed |
| SEC-M008 | Security: Unsupported DELETE /api/workout/plan | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/workout/plan"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O009 | Security: Preflight /api/workout/days | Positive / API | {"method": "OPTIONS", "path": "/api/workout/days"} | 204 empty body; credentials and origin allowed |
| SEC-M009 | Security: Unsupported DELETE /api/workout/days | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/workout/days"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O010 | Security: Preflight /api/workout/day/exercises | Positive / API | {"method": "OPTIONS", "path": "/api/workout/day/exercises"} | 204 empty body; credentials and origin allowed |
| SEC-M010 | Security: Unsupported DELETE /api/workout/day/exercises | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/workout/day/exercises"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O011 | Security: Preflight /api/exercise | Positive / API | {"method": "OPTIONS", "path": "/api/exercise"} | 204 empty body; credentials and origin allowed |
| SEC-M011 | Security: Unsupported DELETE /api/exercise | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/exercise"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O012 | Security: Preflight /api/logs/weight | Positive / API | {"method": "OPTIONS", "path": "/api/logs/weight"} | 204 empty body; credentials and origin allowed |
| SEC-M012 | Security: Unsupported DELETE /api/logs/weight | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/logs/weight"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O013 | Security: Preflight /api/logs/workout | Positive / API | {"method": "OPTIONS", "path": "/api/logs/workout"} | 204 empty body; credentials and origin allowed |
| SEC-M013 | Security: Unsupported DELETE /api/logs/workout | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/logs/workout"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O014 | Security: Preflight /api/logs/exercise | Positive / API | {"method": "OPTIONS", "path": "/api/logs/exercise"} | 204 empty body; credentials and origin allowed |
| SEC-M014 | Security: Unsupported DELETE /api/logs/exercise | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/logs/exercise"} | 405; Allow names implemented methods and OPTIONS |
| SEC-O015 | Security: Preflight /api/chat | Positive / API | {"method": "OPTIONS", "path": "/api/chat"} | 204 empty body; credentials and origin allowed |
| SEC-M015 | Security: Unsupported DELETE /api/chat | Equivalence partitioning / negative testing / API | {"method": "DELETE", "path": "/api/chat"} | 405; Allow names implemented methods and OPTIONS |
| SEC-T001 | Security: Invalid session cookie | Boundary value / API | {"token": "[REDACTED]"} | 401; no profile |
| SEC-T002 | Security: Invalid session cookie | Boundary value / API | {"token": "[REDACTED]"} | 401; no profile |
| SEC-T003 | Security: Invalid session cookie | Boundary value / API | {"token": "[REDACTED]"} | 401; no profile |
| SEC-T004 | Security: Invalid session cookie | Boundary value / API | {"token": "[REDACTED]"} | 401; no profile |
| SEC-T005 | Security: Invalid session cookie | Boundary value / API | {"token": "[REDACTED]"} | 401; no profile |
| SEC-J001 | Security: Reject malformed/unsupported JSON | Equivalence partitioning / negative testing / API | {"raw": "{\"weight\":", "content_type": "application/json"} | 400; no record written |
| SEC-J002 | Security: Reject malformed/unsupported JSON | Equivalence partitioning / negative testing / API | {"raw": "null", "content_type": "application/json"} | 400; no record written |
| SEC-J003 | Security: Reject malformed/unsupported JSON | Equivalence partitioning / negative testing / API | {"raw": "[]", "content_type": "application/json"} | 400; no record written |
| SEC-J004 | Security: Reject malformed/unsupported JSON | Equivalence partitioning / negative testing / API | {"raw": "{} {}", "content_type": "application/json"} | 400; no record written |
| SEC-J005 | Security: Reject malformed/unsupported JSON | Equivalence partitioning / negative testing / API | {"raw": "{\"unknown\":1}", "content_type": "application/json"} | 400; no record written |
| SEC-J006 | Security: Reject malformed/unsupported JSON | Equivalence partitioning / negative testing / API | {"raw": "{}", "content_type": "text/plain"} | 415; no record written |
| SEC-J007 | Security: Reject malformed/unsupported JSON | Equivalence partitioning / negative testing / API | {"raw": "", "content_type": "application/json"} | 400; no record written |
| SEC-J008 | Security: Reject malformed/unsupported JSON | Equivalence partitioning / negative testing / API | {"raw": "{\"weight\":11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111… [full value in JSON] | 413; no record written |
| SEC-X001 | Security: Deny cross-user weight access | Decision table / authorization / API | {"owner": "account A", "caller": "account B", "resource": "weight"} | 403 for explicit resource access; caller lists exclude owner data |
| SEC-X002 | Security: Deny cross-user day access | Decision table / authorization / API | {"owner": "account A", "caller": "account B", "resource": "day"} | 403 for explicit resource access; caller lists exclude owner data |
| SEC-X003 | Security: Deny cross-user scheduled access | Decision table / authorization / API | {"owner": "account A", "caller": "account B", "resource": "scheduled"} | 403 for explicit resource access; caller lists exclude owner data |
| SEC-X004 | Security: Deny cross-user workout access | Decision table / authorization / API | {"owner": "account A", "caller": "account B", "resource": "workout"} | 403 for explicit resource access; caller lists exclude owner data |
| SEC-X005 | Security: Deny cross-user set access | Decision table / authorization / API | {"owner": "account A", "caller": "account B", "resource": "set"} | 403 for explicit resource access; caller lists exclude owner data |
| SEC-X006 | Security: Deny cross-user write-workout access | Decision table / authorization / API | {"owner": "account A", "caller": "account B", "resource": "write-workout"} | 403 for explicit resource access; caller lists exclude owner data |
| SEC-X007 | Security: Deny cross-user write-set access | Decision table / authorization / API | {"owner": "account A", "caller": "account B", "resource": "write-set"} | 403 for explicit resource access; caller lists exclude owner data |
| SEC-X008 | Security: Deny cross-user logout access | Decision table / authorization / API | {"owner": "account A", "caller": "account B", "resource": "logout"} | 403 for explicit resource access; caller lists exclude owner data |
| SEC-X009 | Security: Deny cross-user lists access | Decision table / authorization / API | {"owner": "account A", "caller": "account B", "resource": "lists"} | 403 for explicit resource access; caller lists exclude owner data |
| SEC-101 | Security: Reject untrusted browser origin | Equivalence partitioning / negative testing / API | {"Origin": "https://untrusted.example.test"} | 403 without Access-Control-Allow-Origin |
| SEC-102 | Security: Bearer authentication is unsupported | Equivalence partitioning / negative testing / API | {"Authorization": "[REDACTED]"} | 401 without session cookie |
| SEC-103 | Security: Sanitize rejected credential response | Equivalence partitioning / negative testing / API | {"username": "[REDACTED]", "password": "[REDACTED]"} | 400 without SQL, stack traces, secrets or session cookie |
| SEC-104 | Security: Missing resource returns a bounded error | Equivalence partitioning / negative testing / API | {"id": 2147483647} | 404 JSON without internal error detail |
| SEC-105 | Security: Authenticated profile cannot target another user | Equivalence partitioning / negative testing / API | {"UserID": "<other account>"} | Profile remains scoped to caller regardless of ignored QUERY body |
| SEC-106 | Security: Responses prohibit caching and content sniffing | Positive / API | {} | Cache-Control=no-store; X-Content-Type-Options=nosniff |
| WOR-001 | Workouts: Generate 0-day sedentary schedule | Decision table / positive / API | {"activity_level": "sedentary", "training_days": 0} | 201; seven schedule entries with 0 active days; valid split; exercise references resolve |
| WOR-002 | Workouts: Generate 1-day light schedule | Decision table / positive / API | {"activity_level": "light", "training_days": 1} | 201; seven schedule entries with 1 active days; valid split; exercise references resolve |
| WOR-003 | Workouts: Generate 2-day light schedule | Decision table / positive / API | {"activity_level": "light", "training_days": 2} | 201; seven schedule entries with 2 active days; valid split; exercise references resolve |
| WOR-004 | Workouts: Generate 3-day moderate schedule | Decision table / positive / API | {"activity_level": "moderate", "training_days": 3} | 201; seven schedule entries with 3 active days; valid split; exercise references resolve |
| WOR-005 | Workouts: Generate 4-day moderate schedule | Decision table / positive / API | {"activity_level": "moderate", "training_days": 4} | 201; seven schedule entries with 4 active days; valid split; exercise references resolve |
| WOR-006 | Workouts: Generate 5-day moderate schedule | Decision table / positive / API | {"activity_level": "moderate", "training_days": 5} | 201; seven schedule entries with 5 active days; valid split; exercise references resolve |
| WOR-007 | Workouts: Generate 6-day heavy schedule | Decision table / positive / API | {"activity_level": "heavy", "training_days": 6} | 201; seven schedule entries with 6 active days; valid split; exercise references resolve |
| WOR-008 | Workouts: Generate 7-day heavy schedule | Decision table / positive / API | {"activity_level": "heavy", "training_days": 7} | 201; seven schedule entries with 7 active days; valid split; exercise references resolve |
| WOR-009 | Workouts: Generate 7-day athlete schedule | Decision table / positive / API | {"activity_level": "athlete", "training_days": 7} | 201; seven schedule entries with 7 active days; valid split; exercise references resolve |
| WOR-101 | Workouts: Generate weight-gain home plan | Equivalence partitioning / API | {"goal": "weight_gain", "place": "home"} | Workout plan retains goal; scheduled catalog exercise type is home |
| WOR-102 | Workouts: Retrieve individual schedule and exercise details | Positive / API | {} | 200 with matching IDs and exercise metadata |
| WOR-103 | Workouts: Catalog uses exclusive ascending cursor | Boundary value / API | {"muscle_group": "Chest", "steps": 2} | Non-overlapping pages, ascending IDs, matching muscle group |
| WOR-104 | Workouts: Record completed workout and retrieve by ID | End-to-end / API | {"duration_minutes": 45} | 200; saved parent/day/duration accessible |
| WOR-105 | Workouts: Exercise set identical retry is idempotent | State transition / API | {"set_number": 1, "reps": 12, "weight": 0} | Both writes return 200; one stored set |
| WOR-106 | Workouts: Conflicting retry preserves original set | State transition / API | {"reps": "12 then 13"} | 409 conflict; original reps stay 12 |
| WOR-201 | Workouts: Reject invalid completed workout | Boundary value / API | {} | 400; no workout added |
| WOR-202 | Workouts: Reject invalid completed workout | Boundary value / API | {"workout_day_id": 0, "duration_minutes": 45} | 400; no workout added |
| WOR-203 | Workouts: Reject invalid completed workout | Boundary value / API | {"workout_day_id": -1, "duration_minutes": 45} | 400; no workout added |
| WOR-204 | Workouts: Reject invalid completed workout | Boundary value / API | {"duration_minutes": 0} | 400; no workout added |
| WOR-205 | Workouts: Reject invalid completed workout | Boundary value / API | {"duration_minutes": -1} | 400; no workout added |
| WOR-206 | Workouts: Reject invalid completed workout | Boundary value / API | {"duration_minutes": 2147483648} | 400; no workout added |
| WOR-207 | Workouts: Reject invalid completed workout | Boundary value / API | {"note": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa… [full value in JSON] | 400; no workout added |
| WOR-301 | Workouts: Reject invalid catalog filter | Equivalence partitioning / negative testing / API | {} | 400 |
| WOR-302 | Workouts: Reject invalid catalog filter | Equivalence partitioning / negative testing / API | {"muscle_group": "Chest", "steps": 101} | 400 |
| WOR-303 | Workouts: Reject invalid catalog filter | Equivalence partitioning / negative testing / API | {"muscle_group": "Chest", "steps": -1} | 400 |
| WOR-304 | Workouts: Reject invalid catalog filter | Equivalence partitioning / negative testing / API | {"muscle_group": "Chest", "lastId": -1} | 400 |
| WOR-305 | Workouts: Reject invalid catalog filter | Equivalence partitioning / negative testing / API | {"id": -1} | 400 |
