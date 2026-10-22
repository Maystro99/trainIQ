# Native app test results

Test date: 2026-10-22. Target: the React Native iPhone app.

## Automated results

- **126 tests pass:** 57 unit/API-contract tests and 69 native component/navigation tests.
- All **10 registered app screens** are exercised through the actual app navigator.
- Native journeys exercise all **20 user-facing method/route combinations** across the backend's 15 paths. A test verifies this inventory.
- TypeScript validation and the iOS production JavaScript/Hermes export pass.
- Route tests fail on unexpected API access, missing session credentials, or unexpected console errors.
- Native-test statement coverage is **88.5%**, with **78.9% branch coverage**. Unit tests run separately from this coverage measurement; neither figure represents device or live-server coverage.

The native tests render `App` with React Native Testing Library. The app's router,
navigation ref, screens, forms, and API adapters run together. Native screen hosts
and safe-area measurements are substituted for the test environment. Network
responses are controlled in memory; these journeys do not create live accounts,
send verification emails, or call the AI provider.

## Screen coverage

| Screen | Tested behavior |
| --- | --- |
| Login | Initial route, rejected credentials, connection errors, retry, pending controls and repeated-submit protection |
| Register | Invalid inputs, Unicode/byte limits, normalized username/email, valid submit and Verify navigation |
| Verify | Code sanitization, invalid codes, resend cooldown, successful resend/verification, expired registration and missing-email recovery |
| CreateProfile | Four-step validation, selectors, activity-dependent training days, back navigation, preserved values, numeric payload, rejected save/retry, session expiry and generated-plan navigation |
| Home | Loading, backend summaries, quick actions, profile navigation, weight check-in, partial/total read failures, malformed data and retry |
| Plan | Weekly day selection, rest days, missing/failed plans, workout details, prescribed exercise guide, video success/failure and navigation to TIKO/library |
| Exercises | Muscle filters, ascending pagination, empty groups, loading failure/retry, stale-response protection, missing instructions/video and return to Plan |
| Progress | 7/30/90-day ranges, empty/partial states, interactive/accessibility chart selection, history, weight logging and refreshed data |
| AICoach (TIKO) | Ten-message initial history, automatic older pages, exhaustion, suggestions, Unicode/length validation, formatted replies, current UTC offset, quota rejection, uncertain sends, failed reconciliation/retry and keyboard show/hide state |
| Profile | All personal/training details, failed reads/retry, missing-profile recovery, failed logout/retry and successful navigation reset |

Shared flows also cover completed-workout recording, selection of the actual saved
session ID, bodyweight sets, conflicting set numbers, sets outside the schedule,
deleted schedules, saved writes followed by failed reads, all three activity
history tabs, paging beyond 90 days, individual saved records and parent sessions.
Expiry is exercised during protected screen reads, library/workout reads, workout
saves, set saves, weight saves, chat sends, profile creation and logout.

Modal tests verify that header controls are outside the content ScrollView,
dismissal is blocked while saving, and switching modal content preserves draft
state. Chart tests cover no records, a single point, tapping points and accessible
adjustment boundaries.

## Issues fixed during testing

- Activity-history and workout-detail close buttons dismiss the dialog from every detail view; explicit Back controls navigate within it. Six additional native tests distinguish closing from going back. History-tab controls now wrap within narrow dialogs instead of extending beyond the header.
- Switching between loaded activity-history tabs no longer renders the previous tab's records as the new type. This reproduced date/weight formatting crashes; each history type/day now has a separate list lifecycle. Eight regression tests cover all six tab transitions, delayed pagination and opening workout/set details. The full Progress navigation test also waits for each history list to load before switching tabs.
- Non-JSON HTTP error responses now retain their status in `APIError`, preserving session-expiry and other status-specific recovery.
- An uncertain weight-check-in response now asks the user to inspect saved history before resubmitting. Rejected requests remain retryable; writes are never automatically retried.
- Expired sessions during weight logging or profile creation return to Login and clear the private navigation state.
- Malformed Home sections are marked unavailable with retry while valid sections remain visible, instead of crashing or appearing as empty history.
- Expo's patch version is aligned with its compatibility check.

## Dependency checks

Expo compatibility passes with Expo **57.0.31**. Compatible dependency updates
were also applied for the dependency audit, including the flagged `shell-quote`
version. The critical advisory is no longer reported.

The online compatibility check passed after the Expo patch update. A later online
recheck timed out; the final check against installed SDK metadata passed with
`EXPO_OFFLINE=1 npx expo install --check`.

`npm audit` still exits with findings: **47 affected-package entries (5 moderate,
42 high)** in the dependency tree, including the Expo/React Native and test tooling
chains. These are package advisories, not demonstrated exploits of the app. They
remain unresolved; framework/toolchain upgrades need a separate compatibility
review. Forced version changes were not applied.

## Run again

From `frontend`:

```sh
npm ci
npm test
npm run test:native:coverage
npx tsc --noEmit
npx expo install --check
npm audit
npx expo export --platform ios --output-dir /tmp/trainiq-ios-check
```

`npm test` runs both the unit tests and the native tests. Native tests can be run
separately with `npm run test:native`. Coverage includes app logic and components;
it does not include device rendering or live-provider behavior.

## Device and integration limits

The workspace is Linux, with no Xcode or iPhone simulator. The iOS export verifies
bundling; it is not an Xcode build, installation, or physical-device test. Keyboard
events are simulated. Actual keyboard positioning, scrolling/gestures, safe areas,
font scaling and external video handoff still need an iPhone check.

The configured backend answered an unauthenticated profile request with HTTP 401.
That verifies connectivity from this workstation only. Authenticated live-server
journeys, email delivery and AI response quality were not exercised by this suite.
