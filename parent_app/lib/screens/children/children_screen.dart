import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../models/child.dart';
import '../../services/session.dart';
import '../../widgets/async_view.dart';
import '../dashboard/dashboard_screen.dart';
import 'add_child_dialog.dart';

/// List of children with their phones' status. Tap a child to open the dashboard.
class ChildrenScreen extends StatefulWidget {
  const ChildrenScreen({super.key});

  @override
  State<ChildrenScreen> createState() => _ChildrenScreenState();
}

class _ChildrenScreenState extends State<ChildrenScreen> {
  Key _key = UniqueKey();

  void _reload() => setState(() => _key = UniqueKey());

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('tabChildren'))),
      floatingActionButton: FloatingActionButton.extended(
        icon: const Icon(Icons.person_add),
        label: Text(context.t('addChild')),
        onPressed: () async {
          if (await showAddChildDialog(context)) _reload();
        },
      ),
      body: AsyncView<List<Child>>(
        key: _key,
        load: api.children,
        builder: (context, children, reload) {
          if (children.isEmpty) {
            return ListView(children: [
              Padding(padding: const EdgeInsets.all(32), child: Text(context.t('noChildren'), textAlign: TextAlign.center)),
            ]);
          }
          return ListView(children: [for (final c in children) _ChildTile(child: c, onChanged: reload)]);
        },
      ),
    );
  }
}

class _ChildTile extends StatelessWidget {
  const _ChildTile({required this.child, required this.onChanged});

  final Child child;
  final Future<void> Function() onChanged;

  @override
  Widget build(BuildContext context) {
    final online = child.devices.any((d) => d.online);
    final status = child.devices.isEmpty
        ? context.t('noPhoneYet')
        : online
            ? context.t('online')
            : context.t('offline');
    return Card(
      margin: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: ListTile(
        leading: CircleAvatar(child: Text(child.name.characters.first)),
        title: Text(child.name),
        subtitle: Text(status),
        trailing: const Icon(Icons.chevron_right),
        onTap: () async {
          await Navigator.push(context, MaterialPageRoute(builder: (_) => DashboardScreen(childId: child.id, name: child.name)));
          await onChanged();
        },
      ),
    );
  }
}
