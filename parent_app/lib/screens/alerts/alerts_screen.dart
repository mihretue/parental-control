import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../models/alert.dart';
import '../../services/session.dart';
import '../../widgets/async_view.dart';

/// All alerts for the family, newest first. Opening the tab marks them read.
class AlertsScreen extends StatefulWidget {
  const AlertsScreen({super.key});

  @override
  State<AlertsScreen> createState() => _AlertsScreenState();
}

class _AlertsScreenState extends State<AlertsScreen> {
  Key _key = UniqueKey();

  static const _icons = {
    'blocked_site': Icons.block,
    'tamper': Icons.warning_amber,
    'limit_reached': Icons.timer_off_outlined,
    'request': Icons.inbox_outlined,
  };

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    final time = DateFormat('MMM d, HH:mm');
    return Scaffold(
      appBar: AppBar(title: Text(context.t('tabAlerts')), actions: [
        IconButton(
          icon: const Icon(Icons.done_all),
          tooltip: context.t('markAllRead'),
          onPressed: () async {
            await api.markAlertsRead().catchError((_) {});
            setState(() => _key = UniqueKey());
          },
        ),
      ]),
      body: AsyncView<List<AlertItem>>(
        key: _key,
        load: () => api.alerts(),
        builder: (context, alerts, reload) => ListView(children: [
          if (alerts.isEmpty) Padding(padding: const EdgeInsets.all(32), child: Text(context.t('noAlerts'), textAlign: TextAlign.center)),
          for (final a in alerts)
            ListTile(
              leading: Icon(_icons[a.type] ?? Icons.notifications, color: a.type == 'tamper' ? Colors.orange : null),
              title: Text(a.title, style: TextStyle(fontWeight: a.read ? FontWeight.normal : FontWeight.bold)),
              subtitle: Text('${a.body}\n${time.format(a.lastAt.toLocal())}'),
              isThreeLine: true,
            ),
        ]),
      ),
    );
  }
}
