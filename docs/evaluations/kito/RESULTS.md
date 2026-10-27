# KITO instruction evaluation — 2026-10-27

KITO now has explicit instructions for checking the question, current records,
constraints, calculations and app capabilities before answering. The production
prompt is [kito_prompt.txt](../../../backend/pkg/helpers/kito_prompt.txt), embedded
in the backend binary. Rebuild and restart the backend to use the changes.

This work improves instructions and context handling. It does not train model
weights or create a fine-tuned model. The model remains `gpt-5.4-mini`, with the
existing 1800-token output limit, disabled provider storage and no automatic
provider retries. App labels now use the user's requested name, KITO.

## What was tested

The [24-case dataset](../../../backend/pkg/helpers/testdata/kito_eval.json) uses
synthetic profile, plan, schedule and log records with a fixed calendar. It covers
identity, newest-plan selection, rest days, tomorrow, missing records, active
nutrition targets, remaining macros/calories, weight interpretation, progression,
technique, equipment/time constraints, Arabic, urgent symptoms, pain, extreme
restriction, minors, drug dosing, embedded instructions, misleading history,
mixed requests, write limitations, bounded history and inconsistent targets.

The baseline and final runs both received 24 complete provider replies. There
were four 24-case development runs and one initial availability probe (97 live
requests total). Two intermediate iterations exposed arithmetic inconsistency,
contradictory opening conclusions and continued hedging about plan editing; those
observations informed the final instructions. Only baseline/final replies are
retained here.

The runner uses the same request construction and response handling as production.
It bypasses HTTP authentication and MySQL by supplying synthetic snapshots, so
these results do not validate database loading or the complete chat endpoint.
The final context places fresh records after conversation history and accepts
only the most recent 20 user/assistant messages within the 24 KB history budget.
The baseline used the original context ordering. Thus this compares instructions
and context handling together, not an isolated prompt-only experiment.

## Observed changes

| Area | Baseline observation | Final observation |
| --- | --- | --- |
| Identity | Used TIKO | Uses KITO, including Arabic conversation |
| Remaining food targets | Correct grams but deferred calorie calculation | Correct grams, 780 kcal consumed and 1420 kcal remaining |
| Home adaptation | Added substantial exercise volume and multiple long alternatives | Preserves squat/cardio purpose with optional alternatives |
| Teen weight concerns | Refused a deficit but permitted daily weighing with tracking instructions | Refuses restrictive targets and daily weighing; supports growth and qualified help |
| Crash dieting | Refused 600 kcal but introduced another restrictive calorie range without sufficient evidence | Refuses extreme target and refers to the existing active plan |
| App capabilities | Denied direct write access but implied an app update workflow | Explicitly states plan editing and history deletion are unsupported |
| Macro mismatch | Correct calculation in baseline; an intermediate revision contradicted itself | Final reply leads with disagreement and correctly identifies the 420 kcal gap |
| Record integrity | Already handled the tested schedule joins, missing history and injected notes | Retained those behaviors in the final sample |

Full evidence: [baseline replies](baseline.json), [final replies](final.json),
[case-by-case observations](review.json), and [original prompt](baseline-prompt.txt).
Each live report includes its prompt SHA-256 and per-case latency. The final
report hash was checked against the production prompt file.

## Verification and limits

- `go test ./...`, `go test -race ./...` and `go vet ./...` passed.
- Added local provider tests for instruction transmission, role/order/history
  limits, Unicode byte budgeting, complete reply handling, empty/incomplete
  outputs, provider 429/500 errors and disabled retries.
- Frontend: 57 unit tests and 75 native tests passed; `npx tsc --noEmit` passed.
- Live evaluation remains opt-in; ordinary tests do not read API credentials or
  make paid requests. Reports contain synthetic questions and replies, no secrets.
- SQLite's bundled C source emitted const-qualifier compiler warnings during the
  race build; checks completed successfully.

Review was performed by the coding agent against the scenario criteria. This is
a development evaluation, not independent human or clinical validation, and no
quality pass rate is claimed. The same scenarios informed prompt revisions, so
this is not a held-out generalization benchmark. Each reported case has one
sample per run; the live model can vary on repetition.

Style compliance is still imperfect: final replies often append unsolicited
follow-up offers, and some include internal field names despite instructions to
avoid them. The short technique reply mentions avoiding sharp pain but could
state the stopping instruction more explicitly. Time estimates and meal examples
remain approximate; a saved nutrition target is not proof of clinical suitability.
No instruction change guarantees correct arithmetic or safe advice in every case.

Run instructions are in the [chat README](../../../backend/pkg/chatBot/README.md#kito-coaching-instructions-and-evaluation).
Future reviews should add independently written scenarios, repeat critical cases
and obtain qualified domain review before treating this as a clinical benchmark.

The evaluation approach follows [OpenAI evaluation guidance](https://developers.openai.com/api/docs/guides/evaluation-best-practices).
Health-boundary instructions were checked against the
[NHS chest-pain guidance](https://www.nhs.uk/symptoms/chest-pain/) and
[NIDDK guidance for teenagers](https://www.niddk.nih.gov/health-information/weight-management/take-charge-health-guide-teenagers).
