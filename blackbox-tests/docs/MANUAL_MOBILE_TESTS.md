# Manual mobile checks — not executed by the API suite

All cases below are **Not executed / manual required**. They are excluded from API test counts. Existing Jest journeys with controlled network responses do not constitute physical-device evidence. Use a disposable local backend and dedicated users; never enter real credentials in screenshots.

| ID | Workflow and inputs | Expected observable behavior | Evidence to capture when actually executed |
| --- | --- | --- | --- |
| MOB-001 | Open Expo app; register dedicated account; verify delivered code; log in | Navigation reaches profile creation; validation errors remain readable | Device/OS/build/date, observed steps and result; redact code and credentials |
| MOB-002 | Complete four profile steps; moderate activity with three training days | Home and Plan show saved nutrition and weekly schedule | Actual navigation, scroll and displayed values |
| MOB-003 | Choose active day; inspect exercise; open video; close sheet | Correct metadata, external video handoff, accessible close/back controls | Video handoff and sheet behavior |
| MOB-004 | Save workout; choose saved session; add bodyweight set; retry conflicting reps | Completion and set visible; conflict preserves original set | Saved IDs with no personal identifiers and actual UI feedback |
| MOB-005 | Add 79.25 kg check-in; switch 7/30/90-day progress; open older history | Chart, filters and history reflect saved entry | Actual dates, chart interaction and pagination |
| MOB-006 | Switch weight/workout/set history tabs and details repeatedly | Correct record type, no stale details, close/back controls work | Device gestures and observed state |
| MOB-007 | Send coach question; open keyboard; paginate older history | Readable reply, correct keyboard positioning and visible send controls | Clearly state simulated/live provider mode |
| MOB-008 | Sign out; use back gesture; relaunch | Private screens cannot be reached after logout; login flow works | Actual device navigation |
| MOB-009 | Rotate/narrow screen; enable large fonts and screen reader | Controls remain reachable, text legible, forms and charts accessible | Device settings and observed accessibility outcomes |
| MOB-010 | Lose local network during read/write; restore connectivity | Error feedback; no automatic duplicate workout/check-in; safe recovery | Actual transport interruption and subsequent history |

A separate 24-hour session-lifetime check is recorded as AUTH-013 (Skip) in the automated inventory. A physical device/emulator, Expo runtime, permission to use the isolated backend from that device and a 24-hour observation window are needed for their respective checks. This task does not claim screenshots, user evaluation or mobile rendering measurements.
