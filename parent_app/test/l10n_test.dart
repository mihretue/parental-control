import 'package:flutter_test/flutter_test.dart';
import 'package:parent_app/l10n/am.dart';
import 'package:parent_app/l10n/en.dart';
import 'package:parent_app/l10n/l10n.dart';

void main() {
  test('Amharic and English have the same keys', () {
    expect(am.keys.toSet(), en.keys.toSet());
  });

  test('placeholders are filled and unknown keys fall back', () {
    expect(translate('en', 'hoursMinutes', {'h': 2, 'm': 5}), '2 h 5 min');
    expect(translate('am', 'minutesShort', {'m': 30}), '30 ደቂቃ');
    expect(translate('am', 'no.such.key'), 'no.such.key');
  });

  test('each language uses the same placeholders', () {
    final placeholder = RegExp(r'\{(\w+)\}');
    for (final key in en.keys) {
      final inEn = placeholder.allMatches(en[key]!).map((m) => m.group(1)).toSet();
      final inAm = placeholder.allMatches(am[key]!).map((m) => m.group(1)).toSet();
      expect(inAm, inEn, reason: key);
    }
  });
}
