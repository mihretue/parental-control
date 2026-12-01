import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../models/rules.dart';
import '../../services/session.dart';
import '../../widgets/async_view.dart';
import 'apps_rules_screen.dart';
import 'daily_limit_dialog.dart';
import 'schedules_screen.dart';
import 'web_rules_screen.dart';

/// Overview of a child's rules; each row opens its editor.
class RulesScreen extends StatefulWidget {
  const RulesScreen({super.key, required this.childId, required this.name});

  final String childId;
  final String name;

  @override
  State<RulesScreen> createState() => _RulesScreenState();
}

class _RulesScreenState extends State<RulesScreen> {
  Key _key = UniqueKey();

  Future<void> _open(Widget screen) async {
    await Navigator.push(context, MaterialPageRoute(builder: (_) => screen));
    setState(() => _key = UniqueKey());
  }

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('rulesFor', {'name': widget.name}))),
      body: AsyncView<RulesState>(
        key: _key,
        load: () => api.rules(widget.childId),
        builder: (context, state, reload) {
          final r = state.rules;
          final blockedApps = r.appRules.where((a) => a.mode == 'block').length;
          final limitedApps = r.appRules.where((a) => a.mode == 'limit').length;
          return ListView(children: [
            ListTile(
              leading: const Icon(Icons.timer_outlined),
              title: Text(context.t('dailyLimit')),
              subtitle: Text(r.dailyLimitMinutes == null ? context.t('noLimit') : formatMinutes(context, r.dailyLimitMinutes!)),
              onTap: () async {
                if (await showDailyLimitDialog(context, widget.childId, r.dailyLimitMinutes)) await reload();
              },
            ),
            ListTile(
              leading: const Icon(Icons.bedtime_outlined),
              title: Text(context.t('schedules')),
              subtitle: Text(r.schedules.isEmpty ? context.t('none') : r.schedules.map((s) => s.name).join(', ')),
              onTap: () => _open(SchedulesScreen(childId: widget.childId, state: state)),
            ),
            ListTile(
              leading: const Icon(Icons.apps),
              title: Text(context.t('apps')),
              subtitle: Text(context.t('appsSummary', {'blocked': blockedApps, 'limited': limitedApps})),
              onTap: () => _open(AppsRulesScreen(childId: widget.childId, state: state)),
            ),
            ListTile(
              leading: const Icon(Icons.public),
              title: Text(context.t('websites')),
              subtitle: Text(context.t('websitesSummary', {'count': r.customBlockedDomains.length})),
              onTap: () => _open(WebRulesScreen(childId: widget.childId, rules: r)),
            ),
          ]);
        },
      ),
    );
  }
}
