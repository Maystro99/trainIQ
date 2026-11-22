# Device execution and manual unblocking

The full runner uses Python assertions plus Android's actual UIAutomator accessibility hierarchy through the persistent uiautomator2 instrumentation service and adb input controls. It starts a new temporary AVD from installed system-image/hardware metadata; personal AVD user data, snapshots and accounts are never copied. It installs matching Expo Go, launches a temporary copy of the actual app and changes only that copy's API_URL to the owned backend. Production source stays unchanged. `adb reverse` connects emulator localhost to the owned backend and Metro.

Run:

```sh
python3 testing/run_all.py
```

Requirements: `ANDROID_SDK_ROOT` (default `$HOME/Android/Sdk`), working `platform-tools/adb`, `emulator/emulator`, an installed x86_64 image, usable KVM and an existing AVD configuration template. The template is read for hardware/image metadata only. First use downloads an SDK-58-compatible Expo Go APK from the URL returned by Expo's version metadata. Set `TRAINIQ_EXPO_GO_APK` to a previously downloaded matching APK for offline installation. Android UI cases are BLOCKED if these prerequisites or actual app rendering fail.

Exact setup when blocked:

1. Install Android Studio and SDK Platform Tools, Emulator and a matching Google APIs x86_64 system image through SDK Manager.
2. Create a fresh AVD in Device Manager; verify `$ANDROID_SDK_ROOT/emulator/emulator -accel-check` reports usable acceleration.
3. Export `ANDROID_SDK_ROOT`, allow the current user access to `/dev/kvm`, and verify the image path in the AVD's config exists.
4. Supply a matching Expo Go APK with `TRAINIQ_EXPO_GO_APK` if Expo/GitHub downloads are unavailable. Do not downgrade application dependencies to conceal incompatibility.
5. Run the full command again. Inspect `TEST_RESULTS.json` bootstrap reason and sanitized last UI hierarchy if a label/runtime does not render.

The six real UI scenarios cover the requested registration/workout journey, weight restart persistence, simulated KITO success/failure, invalid auth forms backend-link disconnect/retry and the exercise library/guide screen. API-only account setup for selected scenarios is identified as a prerequisite and is not counted as UI interaction. UI evidence never claims live AI accuracy or internet mail delivery. Actual device hierarchy observations and action sequences are retained; no screenshots are fabricated.

For iOS: use macOS with compatible Xcode and an iOS simulator or physical device. Install frontend dependencies, configure a dedicated test backend URL in a local test build, run `npx expo start --ios`, and execute the manual checklist against that isolated environment. Check registration/verification, four profile steps, keyboard/safe-area behavior, video handoff, workout/set saving, progress/history, KITO error recovery, force-stop/relaunch, logout and VoiceOver/font scaling. Record actual device/OS/build/date and outcomes. Linux cannot establish iOS simulator behavior.

Optional live AI requires `--live-ai`, a test-only `TRAINIQ_BLACKBOX_OPENAI_KEY`, a positive maximum dollar budget and current verified per-million input/output prices passed to the runner. One paid request at most is forwarded; a conservative byte/token and output-token bound is checked before sending. Generic permission does not bypass the explicit opt-in/budget guard. Prompt content is synthetic, no key/private prompt is retained, and provider success is not a quality certification.

## Remaining long-running or unsupported checks

Natural session expiry requires leaving an isolated environment alive for a real day. After the normal runner installs dependencies, execute:

```sh
blackbox-tests/.venv/bin/python testing/check_natural_expiry.py
```

Keep the workstation, Docker and process running for at least 86,402 seconds. This creates its own synthetic user/database, verifies a protected read, waits the real lifetime, explicitly replays the original cookie (bypassing client-side expiry) and requires server-side 401. Ctrl-C cleans up and records BLOCKED. This long-running command was provided but was not executed during the current report; the separate 25-hour database-timestamp integration check did execute.

Profile editing and weight update/deletion cannot be unblocked by credentials or hardware because those operations are absent. They require separately scoped application feature work and new contract tests. The existing Go 24-scenario paid coaching evaluation was excluded from the one-request live budget; plan a separate budgeted quality evaluation before enabling it. One successful live reply does not certify coaching accuracy.
