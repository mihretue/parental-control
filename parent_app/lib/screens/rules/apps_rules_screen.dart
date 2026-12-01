import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../models/installed_app.dart';
import '../../models/rules.dart';
import '../../services/session.dart';
import '../../widgets/async_view.dart';
import '../../widgets/errors.dart';

/// Block an app, limit it per day (Premium), or leave it allowed.
class AppsRulesScreen extends StatefulWidget {
  const AppsRulesScreen({super.key, required this.childId, required this.state});

  final String childId;
  final RulesState state;

  @override
  State<AppsRulesScreen> createState() => _AppsRulesScreenState();
}

class _AppsRulesScreenState extends State<AppsRulesScreen> {
  late final Map<String, AppRule> _rules = {for (final r in widget.state.rules.appRules) r.appId: r};

  Future<void> _set(InstalledApp app, String? mode) async {
    int? minutes;
    if (mode == 'limit') {
      minutes = await _askMinutes();
      if (minutes == null) return;
    }
    final next = Map.of(_rules);
    if (mode == null) {
      next.remove(app.appId);
    } else {
      next[app.appId] = AppRule(appId: app.appId, label: app.label, mode: mode, dailyLimitMinutes: minutes);
    }
    if (!mounted) return;
    final ok = await runAction(
      context,
      () => context.read<Session>().api.updateRules(widget.childId, {'appRules': next.values.map((r) => r.toJson()).toList()}),
    );
    if (ok) setState(() => _rules..clear()..addAll(next));
  }

  Future<int?> _askMinutes() => showDialog<int>(
        context: context,
        builder: (ctx) => SimpleDialog(title: Text(ctx.t('limitPerDay')), children: [
          for (final m in const [15, 30, 60, 90, 120])
            SimpleDialogOption(onPressed: () => Navigator.pop(ctx, m), child: Text(formatMinutes(ctx, m))),
        ]),
      );

  String _status(AppRule? r) => switch (r?.mode) {
        'block' => context.t('blocked'),
        'limit' => context.t('limitedTo', {'time': formatMinutes(context, r!.dailyLimitMinutes ?? 0)}),
        _ => context.t('allowed'),
      };

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('apps'))),
      body: AsyncView<List<InstalledApp>>(
        load: () => api.apps(widget.childId),
        builder: (context, apps, reload) {
          if (apps.isEmpty) return ListView(children: [Padding(padding: const EdgeInsets.all(24), child: Text(context.t('noAppsYet')))]);
          return ListView(children: [
            for (final app in apps)
              ListTile(
                title: Text(app.label),
                subtitle: Text(_status(_rules[app.appId])),
                trailing: PopupMenuButton<String>(
                  onSelected: (v) => _set(app, v == 'allow' ? null : v),
                  itemBuilder: (ctx) => [
                    PopupMenuItem(value: 'allow', child: Text(ctx.t('allow'))),
                    PopupMenuItem(value: 'block', child: Text(ctx.t('block'))),
                    PopupMenuItem(value: 'limit', child: Text(ctx.t('limitPerDay'))),
                  ],
                ),
              ),
          ]);
        },
      ),
    );
  }
}
