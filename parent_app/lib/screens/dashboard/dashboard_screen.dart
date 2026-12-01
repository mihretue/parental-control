import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../models/dashboard.dart';
import '../../services/session.dart';
import '../../widgets/async_view.dart';
import '../../widgets/errors.dart';
import '../children/pairing_screen.dart';
import '../reports/history_screen.dart';
import '../reports/usage_screen.dart';
import '../rules/rules_screen.dart';
import 'devices_card.dart';
import 'quick_actions.dart';
import 'top_apps_card.dart';
import 'usage_card.dart';

/// One child at a glance: time used, quick actions, phones and top apps.
class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key, required this.childId, required this.name});

  final String childId;
  final String name;

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    return Scaffold(
      appBar: AppBar(title: Text(name), actions: [_Menu(childId: childId, name: name)]),
      body: AsyncView<Dashboard>(
        load: () => api.dashboard(childId),
        builder: (context, d, reload) => ListView(padding: const EdgeInsets.only(bottom: 24), children: [
          UsageCard(dashboard: d),
          QuickActions(childId: childId, locked: d.anyLocked, onDone: reload),
          _Shortcuts(childId: childId, name: name),
          DevicesCard(childId: childId, name: name, devices: d.devices, onChanged: reload),
          TopAppsCard(apps: d.topApps),
        ]),
      ),
    );
  }
}

class _Shortcuts extends StatelessWidget {
  const _Shortcuts({required this.childId, required this.name});

  final String childId;
  final String name;

  @override
  Widget build(BuildContext context) {
    void open(Widget screen) => Navigator.push(context, MaterialPageRoute(builder: (_) => screen));
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Wrap(spacing: 8, runSpacing: 8, children: [
        ActionChip(avatar: const Icon(Icons.rule, size: 18), label: Text(context.t('rules')), onPressed: () => open(RulesScreen(childId: childId, name: name))),
        ActionChip(avatar: const Icon(Icons.bar_chart, size: 18), label: Text(context.t('reports')), onPressed: () => open(UsageScreen(childId: childId))),
        ActionChip(avatar: const Icon(Icons.history, size: 18), label: Text(context.t('browsingHistory')), onPressed: () => open(HistoryScreen(childId: childId))),
      ]),
    );
  }
}

class _Menu extends StatelessWidget {
  const _Menu({required this.childId, required this.name});

  final String childId;
  final String name;

  @override
  Widget build(BuildContext context) {
    return PopupMenuButton<String>(
      onSelected: (v) async {
        if (v == 'pair') {
          Navigator.push(context, MaterialPageRoute(builder: (_) => PairingScreen(childId: childId, name: name)));
        } else if (v == 'delete') {
          final sure = await showDialog<bool>(
            context: context,
            builder: (ctx) => AlertDialog(
              title: Text(ctx.t('removeChildTitle', {'name': name})),
              content: Text(ctx.t('removeChildBody')),
              actions: [
                TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(ctx.t('cancel'))),
                FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(ctx.t('remove'))),
              ],
            ),
          );
          if (sure != true || !context.mounted) return;
          final ok = await runAction(context, () => context.read<Session>().api.deleteChild(childId));
          if (ok && context.mounted) Navigator.pop(context);
        }
      },
      itemBuilder: (ctx) => [
        PopupMenuItem(value: 'pair', child: Text(ctx.t('addPhone'))),
        PopupMenuItem(value: 'delete', child: Text(ctx.t('removeChild'))),
      ],
    );
  }
}
