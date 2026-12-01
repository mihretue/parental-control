import 'package:flutter/material.dart';

import '../../l10n/l10n.dart';
import '../settings/premium_screen.dart';

/// An inline "this needs Premium" note with a button to the plans.
class PremiumBanner extends StatelessWidget {
  const PremiumBanner({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.all(16),
      color: Theme.of(context).colorScheme.primaryContainer,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(text),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PremiumScreen())),
            child: Text(context.t('seePremium')),
          ),
        ]),
      ),
    );
  }
}
