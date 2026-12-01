import 'package:flutter/material.dart';

import '../../l10n/l10n.dart';
import '../../widgets/section_card.dart';

/// The list of what Premium adds, shown on the plan screen.
class PremiumFeatures extends StatelessWidget {
  const PremiumFeatures({super.key});

  static const _keys = [
    'featAlerts',
    'featTamper',
    'featHistory',
    'featChildren',
    'featLimits',
    'featSchedules',
    'featReports',
    'featCoparent',
  ];

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      title: context.t('premiumAdds'),
      child: Column(children: [
        for (final k in _keys)
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.check_circle, color: Colors.green),
            title: Text(context.t(k)),
          ),
      ]),
    );
  }
}
