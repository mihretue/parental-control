import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../services/session.dart';

/// Toggle between Amharic and English.
class LanguageSwitch extends StatelessWidget {
  const LanguageSwitch({super.key});

  @override
  Widget build(BuildContext context) {
    final session = context.watch<Session>();
    final next = session.language == 'am' ? 'en' : 'am';
    return TextButton(
      onPressed: () => session.setLanguage(next),
      child: Text(next == 'am' ? 'አማርኛ' : 'English'),
    );
  }
}
