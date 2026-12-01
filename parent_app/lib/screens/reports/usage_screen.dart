import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../models/usage_report.dart';
import '../../services/session.dart';
import '../../widgets/async_view.dart';
import '../../widgets/section_card.dart';
import '../dashboard/top_apps_card.dart';
import 'premium_banner.dart';

/// The last 7 days of screen time and the apps used most. Free shows today only.
class UsageScreen extends StatelessWidget {
  const UsageScreen({super.key, required this.childId});

  final String childId;

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    final fmt = DateFormat('yyyy-MM-dd');
    final today = DateTime.now();
    return Scaffold(
      appBar: AppBar(title: Text(context.t('reports'))),
      body: AsyncView<UsageReport>(
        load: () => api.usage(childId, fmt.format(today.subtract(const Duration(days: 6))), fmt.format(today)),
        builder: (context, report, reload) => ListView(children: [
          if (report.limitedByPlan) PremiumBanner(text: context.t('reportsPremiumHint')),
          SectionCard(title: context.t('last7Days'), child: _DayBars(days: report.days)),
          TopAppsCard(apps: report.apps.take(10).toList()),
        ]),
      ),
    );
  }
}

class _DayBars extends StatelessWidget {
  const _DayBars({required this.days});

  final List<DayMinutes> days;

  @override
  Widget build(BuildContext context) {
    final max = days.fold<int>(1, (m, d) => d.minutes > m ? d.minutes : m);
    return SizedBox(
      height: 160,
      child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
        for (final d in days)
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: Column(mainAxisAlignment: MainAxisAlignment.end, children: [
                Text(formatMinutes(context, d.minutes), style: const TextStyle(fontSize: 10)),
                const SizedBox(height: 4),
                Container(
                  height: 110 * d.minutes / max,
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.primary,
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
                const SizedBox(height: 4),
                Text(context.t('day${DateTime.parse(d.date).weekday % 7}'), style: const TextStyle(fontSize: 11)),
              ]),
            ),
          ),
      ]),
    );
  }
}
