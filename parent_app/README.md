# Parent app (Flutter)

The app parents use: add children, link their phones, set limits and schedules, block apps and
sites, get alerts, answer requests, and manage Premium. Amharic and English.

## First-time setup

The Android and iOS project folders aren't in the repo yet. Generate them once (this keeps `lib/`):

```bash
cd parent_app
flutter create --platforms=android,ios --org com.parentalcontrol --project-name parent_app .
flutter pub get
```

Then:

1. **Internet permission (Android release builds):** add
   `<uses-permission android:name="android.permission.INTERNET"/>` to `android/app/src/main/AndroidManifest.xml`.
   For a local `http://` backend during development, also add `android:usesCleartextTraffic="true"` to `<application>`.
2. **Push alerts:** create a Firebase project, then add `android/app/google-services.json` and
   `ios/Runner/GoogleService-Info.plist` (or run `flutterfire configure`). Without them the app runs
   and simply doesn't receive pushes.
3. **Store subscriptions:** create the Premium products in Play Console / App Store Connect and in RevenueCat,
   with an entitlement called `premium`. Pass the RevenueCat public key at build time.

## Run

```bash
flutter run --dart-define=API_URL=http://10.0.2.2:3000                       # Android emulator → local backend
flutter run --dart-define=API_URL=https://api.example.com --dart-define=REVENUECAT_KEY=goog_xxx
flutter test                                                                  # language file checks
```

## Code layout

| Folder | What's in it |
| --- | --- |
| `lib/api/` | HTTP client and one typed method per backend endpoint |
| `lib/models/` | Data classes for children, dashboard, rules, alerts, requests, family |
| `lib/services/` | Sign-in session, push registration, store billing |
| `lib/l10n/` | Amharic (`am.dart`) and English (`en.dart`) text |
| `lib/widgets/` | Shared pieces: loading/error view, error and Premium prompts, cards |
| `lib/screens/` | One folder per area: auth, children, dashboard, rules, reports, alerts, requests, settings |

Actions that need Premium get a 402 from the server; the app then offers the Premium screen.

**Not compiled here.** The build environment couldn't download the Flutter SDK, so run `flutter analyze`
and a first build after the setup above. The Amharic text should be reviewed by a native speaker.
