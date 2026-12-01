import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../l10n/l10n.dart';
import '../../models/dashboard.dart';
import '../../widgets/section_card.dart';

/// The most-used apps today, with bars relative to the top app.
class TopAppsCard extends StatelessWidget {
  const TopAppsCard({super.key, required this.apps});

  final List<AppMinutes> apps;

  @override
  Widget build(BuildContext context) {
    final top = apps.isEmpty ? 1 : math.max(1, apps.first.minutes);
    return SectionCard(
      title: context.t('topApps'),
      child: apps.isEmpty
          ? Text(context.t('noUsageYet'))
          : Column(children: [
              for (final a in apps)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Expanded(child: Text(a.label)),
                      Text(formatMinutes(context, a.minutes)),
                    ]),
                    const SizedBox(height: 4),
                    LinearProgressIndicator(value: a.minutes / top, minHeight: 6, borderRadius: BorderRadius.circular(3)),
                  ]),
                ),
            ]),
    );
  }
}
