/// Build-time settings, passed with --dart-define:
///   flutter run --dart-define=API_URL=https://api.example.com --dart-define=REVENUECAT_KEY=goog_xxx
class AppConfig {
  /// Backend base URL. The default reaches a backend on your computer from the Android emulator.
  static const apiUrl = String.fromEnvironment('API_URL', defaultValue: 'http://10.0.2.2:3000');

  /// RevenueCat public SDK key. Empty = store subscriptions are hidden (trial and codes still work).
  static const revenueCatKey = String.fromEnvironment('REVENUECAT_KEY');
}
