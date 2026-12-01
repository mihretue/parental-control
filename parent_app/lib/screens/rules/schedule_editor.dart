import 'package:flutter/material.dart';

import '../../l10n/l10n.dart';
import '../../models/rules.dart';

/// Short day names, Sunday first, in the app's language.
String dayNames(BuildContext context, Set<int> days) {
  if (days.length == 7) return context.tr('everyDay');
  final sorted = days.toList()..sort();
  return sorted.map((d) => context.tr('day$d')).join(', ');
}

/// Create or change one schedule. Pops with the edited schedule.
class ScheduleEditor extends StatefulWidget {
  const ScheduleEditor({super.key, this.schedule});

  final Schedule? schedule;

  @override
  State<ScheduleEditor> createState() => _ScheduleEditorState();
}

class _ScheduleEditorState extends State<ScheduleEditor> {
  late final _name = TextEditingController(text: widget.schedule?.name ?? '');
  late Set<int> _days = Set.of(widget.schedule?.days ?? {0, 1, 2, 3, 4});
  late String _start = widget.schedule?.start ?? '21:00';
  late String _end = widget.schedule?.end ?? '06:00';

  Future<void> _pick(bool start) async {
    final parts = (start ? _start : _end).split(':');
    final t = await showTimePicker(context: context, initialTime: TimeOfDay(hour: int.parse(parts[0]), minute: int.parse(parts[1])));
    if (t == null) return;
    final value = '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';
    setState(() => start ? _start = value : _end = value);
  }

  void _done() {
    if (_name.text.trim().isEmpty || _days.isEmpty || _start == _end) return;
    final id = widget.schedule?.id ?? 's${DateTime.now().millisecondsSinceEpoch}';
    Navigator.pop(context, Schedule(id: id, name: _name.text.trim(), days: _days, start: _start, end: _end));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(context.t('schedule')), actions: [TextButton(onPressed: _done, child: Text(context.t('save')))]),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        TextField(controller: _name, decoration: InputDecoration(labelText: context.t('scheduleName'), hintText: context.t('bedtime'))),
        const SizedBox(height: 16),
        Row(children: [
          Expanded(child: OutlinedButton(onPressed: () => _pick(true), child: Text('${context.t('from')} $_start'))),
          const SizedBox(width: 8),
          Expanded(child: OutlinedButton(onPressed: () => _pick(false), child: Text('${context.t('to')} $_end'))),
        ]),
        const SizedBox(height: 16),
        Wrap(spacing: 6, children: [
          for (var d = 0; d < 7; d++)
            FilterChip(
              label: Text(context.t('day$d')),
              selected: _days.contains(d),
              onSelected: (on) => setState(() => _days = on ? ({..._days, d}) : (_days.difference({d}))),
            ),
        ]),
        const SizedBox(height: 16),
        Text(context.t('overnightHint')),
      ]),
    );
  }
}
