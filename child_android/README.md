# Child app (Android)

Kotlin app installed on the child's phone. It enforces the rules the parent sets and reports back
to the backend. Minimum Android 8.0 (API 26), target API 35.

## Build

Open this folder in Android Studio (Ladybug or newer) and run, or:

```bash
./gradlew assembleDebug                                      # backend at http://10.0.2.2:3000 (emulator → your PC)
./gradlew assembleRelease -PapiUrl=https://api.example.com   # real backend
./gradlew test                                               # core unit tests
```

For push notifications, put your Firebase project's `google-services.json` in `app/`. Without it the
app still works, but it syncs every 5–15 minutes instead of right away when the parent locks the phone.

## How it works

| Part | Folder | What it does |
| --- | --- | --- |
| Core logic (plain Kotlin, unit-tested) | `core/` | DNS packets, SafeSearch, block-list matching, schedules and the block decision |
| Web filter | `vpn/` | A local, DNS-only VPN. Blocked sites get "no such domain"; Google, Bing and YouTube get SafeSearch / Restricted Mode |
| Enforcement | `enforce/` | Foreground service that checks the app in front every 1.5 s and shows the block screen |
| Sync | `sync/` | Config, commands, block lists, events, usage, installed apps and heartbeat, every 15 min, every 5 min from the service, and right away on push |
| Data | `data/` | API client, stored settings, the offline event queue, downloaded block lists |
| System | `system/` | Device admin (uninstall protection), boot restart, push, tamper reports, notifications |
| Screens | `ui/` | Pairing, setup checklist, child home screen, block screen |

**First run:** the parent creates a code in the parent app ("Add phone"), types it here, then goes
through the setup checklist with the child: VPN, usage access, display over other apps, device admin,
notifications, no battery limits, and always-on VPN.

**Unlock** from the parent clears a lock and pauses schedules and the daily limit for 1 hour.
App blocks still apply.

## Limits to know

- **Browsing is seen at the site level only** (e.g. `youtube.com`, not the video), because of HTTPS.
- **Telegram and other apps:** their content isn't visible. Time limits and app blocks cover them.
- **Private DNS / DNS-over-HTTPS:** if the child sets Android "Private DNS" to a specific provider, or a
  browser uses its own secure DNS, lookups can bypass the filter. Always-on VPN with "Block connections
  without VPN" helps. Consider device-owner provisioning for stronger control.
- **Google Play policy:** monitoring apps must be clearly disclosed and show a persistent notification
  (done). Fill in Play's declarations for the VPN service and usage access when publishing.
- **Not built or tested on a device here.** The build environment couldn't download the Android SDK,
  so the first build and on-device testing happen in Android Studio. The `core/` logic was compiled and
  its unit tests pass.
