# Claude Code prompt: refine TrainIQ's frontend without changing its identity or backend

Copy the prompt below into Claude Code while it is open at the TrainIQ repository root. This prompt asks Claude to implement the frontend upgrade. The research that informed it is in `docs/research/fitness-app-ui-ux-study.md`.

---

You are a senior React Native frontend developer and product UI/UX designer. Upgrade TrainIQ's frontend across **all existing screens and supporting dialogs**. Deliver working code and verify it. Preserve the backend, every base color, and the existing visual identity exactly.

The objective is a more polished, useful, accessible fitness app: make daily actions easier to find, workout recording easier to follow, progress easier to understand, and forms easier to complete. Preserve the familiar clean blue-and-white, rounded-card style. This is a refinement of TrainIQ, not a rebrand or a competitor clone.

## 1. Non-negotiable boundaries

1. **Never modify anything under `backend/`.** Do not change routes, handlers, authentication, cookies, database/schema, migrations, plan generation, AI configuration/prompts, server behavior, or backend dependencies. Reading existing documentation/contracts is allowed. Do not start or reconfigure the real backend for visual testing.
2. **Freeze the frontend integration and business-rule files:** `frontend/pkg/api/**`, `frontend/pkg/global/variables.ts`, `frontend/pkg/validators/**`, `frontend/pkg/errors/**`, and the domain helpers/types in `frontend/pkg/global/{activity,coach,exercise,home,plan,progress}.ts`. Reuse their exported functions. Do not rewrite transport, data calculations, validation rules, caches, rate-limit spacing, pagination, payloads, or error semantics. If an idea cannot be implemented within these boundaries, omit that idea and document it as deferred; continue the rest of the upgrade.
3. **Keep the entire exported `colors` object in `frontend/pkg/css/theme.ts` unchanged**, including keys and exact values:

   ```ts
   export const colors = {
     background: "#f3f6fa",
     surface: "#ffffff",
     primary: "#2563eb",
     primarySoft: "#eff6ff",
     text: "#111827",
     secondary: "#4b5563",
     muted: "#6b7280",
     border: "#e5e7eb",
     inputBorder: "#cbd5e1",
     success: "#166534",
     successSoft: "#f0fdf4",
     error: "#b91c1c",
   };
   ```

   Preserve the existing supplemental shades and overlays too, such as `#dbeafe`, `#dbe2eb`, `#374151`, `#991b1b`, and the current white/dark alpha overlays. Reuse existing colors for their current semantic purposes. Do not introduce a new accent palette, change theme colors for contrast, or replace an existing shade with a nearby one while centralizing styles. Non-color spacing, typography, and radius tokens may be added separately.
4. **Preserve the current style and branding:** TrainIQ, TIKO, system/native typography, pale background, white surfaces, blue primary actions and hero panels, fine borders, restrained line icons, and rounded cards. Refine hierarchy, spacing, density, alignment, controls, feedback, and responsive behavior. No dark-mode redesign, glass effects, neon gradients, oversized marketing artwork, new font family, or new mascot/logo. Keep the small native icon approach unless a clear defect requires a local correction.
5. Keep every existing feature, route, valid input, data field, recovery path, accessibility behavior, and supported backend operation reachable. Do not remove behavior to make a cleaner screenshot. Do not silently tighten valid numeric bounds or make currently optional notes required.
6. Do not introduce unsupported controls: profile/plan editing, record edit/delete, food logging, consumed/remaining calories, water/steps, scanners, meal photos, wearables, push notifications, social feeds, subscriptions, custom routines, adaptive planning, PR/recovery/health predictions, or fake live-workout persistence. Do not show fake statistics, progress, charts, testimonials, availability badges, thumbnails, or user details.
7. Limit implementation to presentation files in `frontend/`: pages, components, CSS styles, and the visual rendering in context providers. `App.tsx` and `global/navigation.ts` may change only if needed for presentation/navigation correctness; preserve route names, session-expiry routing, and logout history reset. Relevant frontend tests and documentation may change. Do not replace the navigation architecture, add a state-management framework, upgrade Expo/React, or churn dependencies/lockfiles. Prefer installed packages and native primitives.
8. Preserve pre-existing user changes. Do not reset files, discard unrelated work, commit, push, publish, or deploy. Complete the authorized frontend work without pausing for routine design decisions.

## 2. Understand this repository before editing

Read applicable repository instructions and inspect the actual files. The current app is Expo/React Native with TypeScript, React Navigation native stack, React Native Web, and safe-area context; it is not a Next.js or Tailwind project.

Start with:

- `frontend/package.json`, `frontend/App.tsx`, and `frontend/pkg/css/theme.ts`.
- `frontend/pkg/components/Screen.tsx`, `BottomBar.tsx`, `ActionButton.tsx`, `AuthScreen.tsx`, `Sheet.tsx`, and `Icon.tsx`.
- All `frontend/pkg/pages/*.tsx` and their associated CSS files.
- Workout, weight, chart, exercise, activity-history, and coach-reply components.
- `frontend/BACKEND_COVERAGE.md` and the existing frontend/native tests.
- The protected API and domain modules as read-only context.
- `docs/research/fitness-app-ui-ux-study.md` and its baseline image, if available.

Record the initial working-tree status and a baseline of the protected files so final verification can show they were not changed by your work. Inspect the running frontend if tooling is available. For authenticated visual checks, adapt the existing in-memory fixture in a temporary browser/test harness and intercept every API request. Do not use real credentials or send real registration, verification-email, log, or AI requests. Keep fake data outside production app code. Do not change the API URL to make previews work.

Briefly state your implementation plan, then execute it. Do not stop at an audit or a proposed design.

## 3. Research principles to apply

The benchmark included official screenshots and product/help documentation for these ten well-known apps. It is a design comparison, not a global popularity ranking or a request to copy their branding.

| Reference | Apply this principle to TrainIQ |
| --- | --- |
| [MyFitnessPal](https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718) | Prioritize today's task; group nutrition values and clearly label their meaning. TrainIQ displays targets only. |
| [Strava](https://apps.apple.com/us/app/strava-run-bike-walk/id426826309) | Pair a few date-scoped metrics with readable trends and inspectable activity history. |
| [Nike Training Club](https://apps.apple.com/us/app/nike-training-club/id301521403) | Make exercise discovery and instruction easy to scan using clear titles and concise metadata. |
| [Fitbod](https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543) | Keep prescribed work, exercise detail, and recording context close together without inventing recommendations. |
| [Hevy](https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350) | Use compact, aligned set/weight/reps rows and unambiguous saved states. |
| [Strong](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577) | Keep frequent recording tasks focused; remove repeated explanation and decorative interruptions. |
| [Freeletics](https://apps.apple.com/us/app/freeletics-workouts-fitness/id654810212) | Connect the week to the selected daily session and give it one clear next action. |
| [Peloton](https://apps.apple.com/us/app/peloton-fitness-workouts/id792750948) | Establish hierarchy between overview, today's plan, and secondary discovery. |
| [Cronometer](https://apps.apple.com/us/app/cronometer-calorie-counter/id1145935738) | Use precise labels, units, ranges, and chart details; distinguish unavailable from zero. |
| [Lose It!](https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629) | Present a concise summary and reveal secondary detail without flooding the screen. |

These are design interpretations, not evidence that a specific pattern guarantees better engagement. Adapt them to TrainIQ's real capabilities and current aesthetic.

## 4. Shared presentation foundations

Create or refine a small, coherent set of reusable native presentation components only where duplication warrants it: screen/section header, card, statistic, status badge, field/helper/error, primary/secondary/text action, segmented control, empty/error/loading state, and sheet header/footer. Prefer composition and simple props over a new design framework.

- Standardize a compact spacing scale, consistent label/value alignment, card padding, and title/body/caption hierarchy. Start from the existing 16–18px card radii and 48px controls; consistency and readability matter more than making everything larger.
- Preserve the blue hero-panel family, but use it for useful task or summary content. Reduce repeated slogans, large empty areas, duplicate page introductions, and extra cards containing only one short line.
- Give each view one obvious primary action; render secondary navigation with proportionate emphasis.
- Keep numeric units visually secondary but explicit. Where supported, use stable/tabular numeric alignment. Let long values and text wrap without overlap.
- Provide consistent pressed, focused, selected, disabled, busy, error, and success states using the existing colors. Focus must remain visible; disabled states must not rely on color alone.
- Keep tap targets at least 44 × 44 logical pixels and prefer 48px for primary controls. Improve the current 10px bottom-bar labels without hiding them or breaking narrow screens.
- Keep the current five main tabs: Home, Plan, Progress, TIKO, Profile. Highlight the active label and icon together, with a restrained selected treatment from the existing palette. Preserve selected semantics. Exercises remains part of Plan; tapping Plan from Exercises must return to Plan.
- Maintain bounded, centered content on large screens. Use a modest two-column composition only where it helps wide layouts and retains sensible reading order; a phone remains a clear single column. Never make the main app behave like a desktop marketing website.
- Shared sheets must retain a fixed title, back/close controls, safe-area/keyboard handling, and a scrolling body. Consider a bounded bottom-aligned sheet for compact forms on phones and a taller sheet for long recording flows, while retaining centered dialogs on wide screens and the same rounded white-surface style. Never turn these into nested scrolling/modal traps. Block dismissal while saving as currently required; return focus appropriately on web.
- Improve toasts and error fallback visuals using the same component language. Keep feedback readable and dismissible without covering essential form/navigation controls. Preserve the existing error service, messages' meaning, recovery actions, and auth routing.

## 5. Improve every route and supporting flow

### Home — `frontend/pkg/pages/Home.tsx`

The current ordering places a generic promotional hero, summary cards, nutrition, goal progress, and quick actions before today's workout. Make this a useful daily starting point.

- Keep a compact TrainIQ header/date/profile shortcut.
- Reuse the existing blue hero for **today's actual workout or rest state**. Show the real focus/day and a clear “View workout” action when supported. Preserve completed-today, rest-day, no-plan, and unavailable states. Do not label an action “Start workout” if it merely opens details or records a completed session.
- Place compact quick actions immediately after the main task: log weight, view plan, ask TIKO. Give workout and check-in actions enough prominence to find without substantial scrolling.
- Bring weekly consistency into a concise readable section. Distinguish today, completed, rest/upcoming where data supports them, and unavailable states with text/shape as well as color.
- Group daily calorie and macro targets; keep weight/goal information concise with access to the existing deeper Progress view. Do not replace targets with fake consumption rings or progress bars.
- At 390 × 844 with default text sizing and loaded data, today's workout/rest state and its relevant action should be visible in the initial viewport. Do not meet this by shrinking text or tap targets.
- Preserve pull-to-refresh, partial-data recovery, check-in feedback, and existing weight/workout detail behavior.

### Plan — `frontend/pkg/pages/Plan.tsx`

- Compress the existing blue split/goal/training-location summary so it supports the schedule.
- Bring the week selector and selected-day details together. Make today, selected day, workout day, rest day, and unavailable schedule distinguishable. Keep date context and the UTC convention accurate.
- Make the selected day's real workout and “View workout” action the primary focus; exercise-library browsing is secondary.
- Improve the daily nutrition section with strong calorie hierarchy and aligned Protein/Carbs/Fats values, labeled as targets with correct units.
- Keep “Made for your goals” and TIKO guidance reachable but visually secondary. Do not add plan regeneration/editing, drag-to-reschedule, or invented workout duration/equipment summaries.
- Preserve missing-plan versus failed-request distinctions and retry behavior.

### Workout details, completed-workout form, saved sessions, and sets

Files include `WorkoutDetails.tsx`, `WorkoutLogForm.tsx`, `WorkoutSession.tsx`, `ActivityHistory.tsx`, and `ActivityHistoryList.tsx`.

- In workout details, give the real day/focus, ordered exercise list, prescribed sets/reps or minutes, and rest times a clear hierarchy. Preserve `exercisePrescription` behavior for cardio versus strength; do not invent rep prescriptions for timed work.
- Keep movement instruction access obvious and secondary history easy to find. Improve the “Log completed workout” flow while keeping its completed-session meaning explicit.
- The completed-workout form must preserve duration/note rules and explain that the server assigns today's UTC date. Keep the save action reachable with the keyboard open. Do not ask for or submit a historical date.
- After saving a workout, the backend returns **no new ID**. Keep a concise success state and show the real filtered saved-session list for the user to select. Do not automatically assume the latest record is the one just created, synthesize an ID, or attach sets before a real record is selected. Distinguish same-day sessions using available duration, timestamp, and note.
- Inside a selected saved session, promote exercise selection and the next-set entry area. Show the chosen exercise and align the set number, reps, and kg fields into a compact form that stacks gracefully on narrow screens. Group existing saved sets by exercise below or in a clearly secondary section.
- Default the next set number from the existing helper. Preserve bodyweight at 0kg, all existing numeric bounds, optional notes, 409 conflict messaging, successful-save/failed-refresh distinction, and explicit reload recovery.
- Saved sets are read-only. Do not put edit/delete controls on them or use checkboxes that imply reversible persistence. Each new set is submitted through the existing adapter; no automatic POST retries.
- Do not prefill fictional previous performance, create a live timer/workout lifecycle, or claim drafts persist across tabs/restarts unless that behavior already exists.
- Preserve history access for weights, workouts, and exercise sets; exclusive pagination; old sessions whose schedule was deleted; missing catalog metadata fallbacks; and the ability to choose a valid catalog exercise outside the original schedule.

### Progress — `frontend/pkg/pages/Progress.tsx` and `WeightTrend.tsx`

- Keep the existing 7/30/90-day selector clear and close to the summary and chart.
- Compress the blue goal summary and move the weight trend above secondary workout metrics. At 390 × 844 with default text sizing and populated data, the first viewport should show a meaningful portion of the plot, not just its section heading.
- Improve selected-point value/date presentation, axis readability, units, and chart spacing. Preserve the true date spacing, values, latest-entry-per-day rule, goal calculations, accessibility increment/decrement actions, and tap inspection. Handle zero, one, and flat-value series honestly. Do not smooth, fabricate, or interpolate values as though they were recorded check-ins.
- Show the existing weight target clearly. If adding a target line, scale and label it accurately; do not imply the current chart already plots a target line or distort the data to make progress dramatic. A clear textual target is sufficient.
- Keep “Log weight” near the chart. Preserve check-in success refresh and range changes without presenting a previous range as current.
- Place workout totals/minutes, this-week context, recent history, and full history access below the trend. Keep each metric's date scope explicit and preserve existing completion-count versus saved-session distinctions.
- Empty or unavailable data must never appear as zero progress or a fabricated chart. Give an appropriate action and preserve available sections on partial failure.

### Weight check-in — `WeightCheckIn.tsx`

- Make the number and kg unit clear, note optional, validation near the field, and save feedback unambiguous.
- Keep the action above the keyboard where possible; preserve the entered value and note after rejection.
- Preserve numeric validation, duplicate-submit guard, busy dismissal lock, auth expiry behavior, and uncertain-delivery warning. Do not automatically retry a POST or imply unsaved data was saved.

### Exercises — `frontend/pkg/pages/Exercises.tsx` and `ExerciseBrowser.tsx`

- Improve the title/back hierarchy and access to all existing muscle groups. Avoid making users discover a long hidden horizontal category strip without an affordance.
- Use compact scannable exercise rows with real name, equipment, difficulty, and home/gym type where supplied. Keep fallback text honest and preserve catalog IDs and selection behavior.
- If adding name filtering, label it **“Filter loaded exercises”** and make the current muscle group and loaded-record scope explicit. Keep “Load more” available even when the filtered loaded list has no matches. Distinguish “No matches in loaded exercises” from an empty muscle group. Do not claim global search or eagerly download the entire catalog.
- Retain existing paging, manual retry, loading states, current-group race protection, and request-cache/throttle behavior. Do not change the protected adapters to add server filters.
- Avoid fabricated thumbnails or external stock exercise photos.

### Exercise guide — `ExerciseGuide.tsx`

- Group real muscle, equipment, difficulty, and any actual prescribed work into a concise readable header area.
- Keep instructions selectable and comfortably readable. Structure them only where the actual text supports it; do not rewrite exercise technique, add medical advice, or invent steps.
- Lead the video section with a clear “Watch exercise video” external-link action, then provide the selectable URL as secondary fallback. Preserve URL validation, external launching, missing-video state, and launch-error recovery.
- Keep standalone catalog guides distinct from scheduled guides: a catalog exercise must not display invented sets/reps/rest.

### TIKO / AI Coach — `frontend/pkg/pages/AICoach.tsx` and `CoachReply.tsx`

- Keep the identity compact and clearly identify TIKO as an AI fitness coach. Refine the welcome state and existing four suggestion categories; chips populate the draft and require an intentional send.
- Improve message spacing, long reply readability, date separators, sender/time hierarchy, and multiline composer sizing. Preserve selectable text and the existing heading/list/bold rendering.
- Keep the composer reachable with keyboard and safe-area insets. Preserve the existing keyboard-driven bottom-bar behavior. A compact fixed conversation header is acceptable if it does not interfere with paging or scroll anchoring.
- Preserve history pagination, prepend anchoring, scrolling while reading older messages, draft recovery, request guards, 2,000 Unicode-code-point limit, rate-limit recovery, per-send timezone offset, uncertain-send reconciliation, and the rule that sends stay blocked until uncertain history is synced.
- Do not add voice/image attachments, fake streaming, auto-sent suggestions, live/human availability claims, auto-retry POSTs, or changes to AI prompts/response data.

### Profile — `frontend/pkg/pages/Profile.tsx`

- Create a concise profile overview from existing data only. Improve grouped rows for personal details, measurements, goal, and training preferences.
- Keep starting weight clearly labeled as starting weight. Do not present it as the latest check-in or invent a user name/avatar from a profile response that lacks them.
- Keep all fields accessible and sign out easy to locate with proportionate emphasis. No unsupported edit/preferences/account-delete controls.
- Preserve loading/retry, `Profile.UserID` logout payload, busy handling, failed-logout recovery, missing-profile redirect, and successful logout clearing private navigation history.

### Login and Register — `frontend/pkg/pages/Login.tsx`, `Register.tsx`, `AuthScreen.tsx`

- Refine the existing branded heading and form card; reduce redundant native/page header treatment while retaining correct back behavior.
- Improve label/helper spacing, focus states, autofill, keyboard type, next/done behavior, and primary versus secondary action hierarchy.
- Add an accessible show/hide-password control that preserves the typed password, cursor/usability, autofill semantics, and a sufficiently large tap target.
- Add concise inline guidance and validation using the existing exported validators. Registration username is letters only and 3–20 **UTF-8 bytes**. Password is 8–72 UTF-8 bytes and requires uppercase, lowercase, a digit, and punctuation/symbol. Preserve normalization and exact valid-input behavior; do not substitute character counts for bytes or apply registration password rules to login.
- Preserve submit guards, busy states, server errors, email verification routing, and rejected-input recovery. Do not add social login, remember-me persistence, or password reset without existing support.

### Verify — `frontend/pkg/pages/Verify.tsx`

- Make the destination email, six-digit code entry, primary verification action, resend state, and help/recovery easy to understand.
- Keep a single accessible code input with paste/one-time-code autofill. It may look segmented only if that preserves the single-input behavior; do not create six fragile independent focus targets.
- Preserve six-digit numeric handling, existing 30-second resend countdown and background-time accuracy, separate verify/resend guards, server-rejection recovery, expired-registration recovery, and missing-email recovery.
- Keep the existing successful-verification destination; do not silently change account/session behavior or auto-submit on every sixth digit.

### CreateProfile — `frontend/pkg/pages/CreateProfile.tsx`

- Retain the existing four steps: About you, Measurements, Goal, Training. Improve progress hierarchy and make the current step, required fields, and next action clear.
- Use accessible selection cards or segmented choices for short lists where helpful, while retaining every current enum value. Longer selections may use the shared sheet pattern.
- Show numeric units next to fields, keep placeholders as examples, and place validation beside the relevant field. Body fat remains required; do not add an “unknown” option that the backend cannot store.
- Preserve all input values between steps, existing numeric bounds, activity-level/training-day dependency, valid zero-training-day options, keyboard dismissal/offset behavior, rejected-save recovery, final validation, one POST on submit, and success navigation.
- Use truthful loading copy during plan creation; do not simulate staged completion or display invented AI progress percentages.

### Errors, loading, and edge states

- Apply consistent visuals to initial loading, refreshing, empty, partial failure, total failure, validation, offline/network failure, expired session, busy, success, and ErrorBoundary fallback states.
- Use lightweight static placeholders where they help show structure; preserve accessibility loading/status announcements and respect reduced motion if animating. Do not impose fake loading delays.
- Do not replace known unavailable sections with zeros or hide usable data after one section fails. Keep retries intentional and use the existing callbacks.
- Improve toast placement/readability and dismissal without changing the protected error service or allowing overlapping controls to be activated during a save.

## 6. Data integrity requirements during the UI work

The current contract uses custom HTTP `QUERY` reads, JSON bodies/envelopes, and session cookies. Preserve it exactly through the existing adapters. In particular:

- Keep wire spellings and shapes such as `Protien`, `WorkoutPlans`, `WorkoutDayExercises`, and `Chatbot`; user-visible “Protein” is correct.
- Keep server-assigned UTC date buckets for check-ins/workouts; do not silently convert to local dates. Keep years and available times in history. Coach timestamps/timezone behavior may differ; preserve its existing behavior.
- Keep descending exclusive `before` cursors for activity/chat and ascending exclusive `lastId` for the catalog.
- Never guess a newly created workout ID. Sets require a real selected saved workout record.
- Never overwrite an existing set, convert uncertain delivery into automatic retries, or report success before it is confirmed.
- Preserve 401/404 navigation behavior, duplicate-write protections, stale-response protection, chat reconciliation, and historical-session fallbacks while reorganizing components.

## 7. Implementation order

1. Record the baseline and protected-file boundary; inspect the current UI.
2. Refine shared visual tokens/components, navigation selection, forms, and sheet structure.
3. Improve Home, Plan, workout details/recording/session/set entry, and Progress.
4. Improve Exercises/guides, TIKO, Profile, Login/Register/Verify, and all four profile steps.
5. Review every loading/error/empty/partial/busy/success state and narrow/wide layout.
6. Run checks, fix regressions, verify protected files, and produce a concise completion report.

Make the work cohesive across every route. Do not finish after improving only Home, applying a new theme, or creating unused generic components.

## 8. Validation and acceptance criteria

Run the existing checks from `frontend/` using the installed toolchain:

```sh
npx tsc --noEmit
npm run test:unit
npm run test:native
npx expo export --platform web --output-dir /tmp/trainiq-ui-web-check
npx expo export --platform ios --output-dir /tmp/trainiq-ui-ios-check
npx expo export --platform android --output-dir /tmp/trainiq-ui-android-check
```

Do not upgrade packages to run these. Keep generated bundles/screenshots in temporary or ignored artifact directories. Establish whether any failure predates your changes before describing it as introduced or fixed. No backend test/build or server change is needed for this frontend-only task.

Use existing tests and the in-memory fixture for meaningful behavioral regression checks. Add or adjust tests only when needed for changed interactions, such as password visibility, scoped filtering, selected navigation, or reorganized session entry. Preserve payload, ID-selection, pagination, conflict, uncertain-send, and auth tests. If visible labels legitimately change, update the corresponding assertions carefully; do not remove tests, relax unrelated checks, or assert only that the new component exists.

Check layout at approximately 320px, 390px, and 430px phone widths, 768px tablet, and 1280px web. Test longer text and increased font size; avoid clipped labels, off-screen actions, horizontal page overflow, or content hidden behind the bottom bar. Verify keyboard visibility for password, OTP, profile measurements, weight check-in, workout/set entry, and TIKO. Check VoiceOver/TalkBack/keyboard behavior where available, and explicitly state which platforms were actually exercised. Native bundle export is not a substitute for device testing.

The upgrade is complete when:

- All ten routes and key supporting sheets/history/session states have coherent, recognizable TrainIQ visuals.
- Home surfaces the daily task and Progress surfaces the real chart within the initial typical-phone viewport under the stated default-size conditions.
- Set entry is easier to scan and reach while retaining explicit saved-session selection and immutable saved rows.
- Navigation, inputs, feedback, and focus/selection states are consistent and accessible.
- All data is real application data or clearly isolated test-fixture data; no fake product functionality or unsupported actions have been added.
- Existing functionality and relevant automated checks pass, or remaining environmental/pre-existing failures are precisely documented.
- A before/after comparison confirms refinement of the existing style, not replacement of the blue/white rounded-card identity.
- `git diff` and the recorded baseline confirm **no edits made by this task to `backend/`, protected frontend integration/business-rule files, or any existing color value**. Audit CSS literals too; checking only the theme file is insufficient.

At the end, report: what changed by major flow, key files, verification actually performed, remaining limitations, and an explicit confirmation that the backend, API contracts/business rules, existing palette, and visual identity were preserved. Include representative before/after screenshots when available. Do not claim superiority over competitors or unmeasured usability gains; demonstrate the concrete improvements.

Implement the complete frontend refinement now.
