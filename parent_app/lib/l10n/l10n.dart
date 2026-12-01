import 'package:flutter/widgets.dart';
import 'package:provider/provider.dart';

import '../services/session.dart';
import 'am.dart';
import 'en.dart';

/// Looks up text in the parent's language (Amharic or English), falling back to English.
/// Placeholders are written {name} in the text and filled from [args].
String translate(String language, String key, [Map<String, Object>? args]) {
  var text = (language == 'am' ? am[key] : null) ?? en[key] ?? key;
  args?.forEach((k, v) => text = text.replaceAll('{$k}', '$v'));
  return text;
}

extension L10nContext on BuildContext {
  String t(String key, [Map<String, Object>? args]) => translate(this.watch<Session>().language, key, args);

  /// For callbacks outside build (no rebuild subscription).
  String tr(String key, [Map<String, Object>? args]) => translate(this.read<Session>().language, key, args);
}

/// "2 h 5 min" / "45 min"
String formatMinutes(BuildContext context, int minutes) => minutes >= 60
    ? context.tr('hoursMinutes', {'h': minutes ~/ 60, 'm': minutes % 60})
    : context.tr('minutesShort', {'m': minutes});
