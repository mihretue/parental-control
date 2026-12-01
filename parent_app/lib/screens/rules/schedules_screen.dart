import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../models/rules.dart';
import '../../services/session.dart';
import '../../widgets/errors.dart';
import 'schedule_editor.dart';

/// Times when the phone is locked, like bedtime and school hours.
class SchedulesScreen extends StatefulWidget {
  const SchedulesScreen({super.key, required this.childId, required this.state});

  final String childId;
  final RulesState state;

  @override
  State<SchedulesScreen> createState() => _SchedulesScreenState();
}

class _SchedulesScreenState extends State<SchedulesScreen> {
  late List<Schedule> _items = List.of(widget.state.rules.schedules);

  Future<void> _save(List<Schedule> next) async {
    final ok = await runAction(
      context,
      () => context.read<Session>().api.updateRules(widget.childId, {'schedules': next.map((s) => s.toJson()).toList()}),
      success: context.tr('saved'),
    );
    if (ok) setState(() => _items = next);
  }

  Future<void> _edit([Schedule? existing]) async {
    final result = await Navigator.push<Schedule>(
      context,
      MaterialPageRoute(builder: (_) => ScheduleEditor(schedule: existing)),
    );
    if (result == null) return;
    final next = [for (final s in _items) if (s.id != result.id) s, result];
    await _save(next);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(context.t('schedules'))),
      floatingActionButton: FloatingActionButton(onPressed: () => _edit(), child: const Icon(Icons.add)),
      body: ListView(children: [
        Padding(padding: const EdgeInsets.all(16), child: Text(context.t('schedulesHint'))),
        for (final s in _items)
          ListTile(
            title: Text(s.name),
            subtitle: Text('${s.start} – ${s.end} · ${dayNames(context, s.days)}'),
            onTap: () => _edit(s),
            trailing: IconButton(
              icon: const Icon(Icons.delete_outline),
              onPressed: () => _save([for (final x in _items) if (x.id != s.id) x]),
            ),
          ),
      ]),
    );
  }
}
