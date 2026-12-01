import 'package:flutter/material.dart';

import '../../l10n/l10n.dart';
import '../../models/dashboard.dart';
import '../../widgets/section_card.dart';

/// Today's screen time against the daily limit, as a ring.
class UsageCard extends StatelessWidget {
  const UsageCard({super.key, required this.dashboard});

  final Dashboard dashboard;

  @override
  Widget build(BuildContext context) {
    final d = dashboard;
    final limit = d.limitMinutes;
    final double progress = limit == null || limit == 0 ? 0.0 : (d.usedMinutes / limit).clamp(0.0, 1.0).toDouble();
    final over = limit != null && d.usedMinutes >= limit;
    return SectionCard(
      title: context.t('today'),
      child: Row(children: [
        SizedBox(
          width: 96,
          height: 96,
          child: Stack(fit: StackFit.expand, children: [
            CircularProgressIndicator(
              value: progress,
              strokeWidth: 10,
              backgroundColor: Colors.grey.shade200,
              color: over ? Colors.red : Theme.of(context).colorScheme.primary,
            ),
            Center(child: Text(formatMinutes(context, d.usedMinutes), style: const TextStyle(fontWeight: FontWeight.bold))),
          ]),
        ),
        const SizedBox(width: 20),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(limit == null ? context.t('noDailyLimit') : context.t('limitIs', {'limit': formatMinutes(context, limit)})),
            if (d.remainingMinutes != null)
              Text(context.t('remaining', {'time': formatMinutes(context, d.remainingMinutes!)}),
                  style: Theme.of(context).textTheme.titleMedium),
            if (d.bonusMinutesToday > 0) Text(context.t('bonusToday', {'time': formatMinutes(context, d.bonusMinutesToday)})),
          ]),
        ),
      ]),
    );
  }
}
