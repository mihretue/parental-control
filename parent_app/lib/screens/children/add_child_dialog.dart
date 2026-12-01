import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../services/session.dart';
import '../../widgets/errors.dart';

/// Asks for the child's name and birth year. Returns true when a child was added.
Future<bool> showAddChildDialog(BuildContext context) async {
  final name = TextEditingController();
  final year = TextEditingController();
  final added = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(ctx.t('addChild')),
      content: Column(mainAxisSize: MainAxisSize.min, children: [
        TextField(controller: name, decoration: InputDecoration(labelText: ctx.t('childName')), autofocus: true),
        TextField(
          controller: year,
          keyboardType: TextInputType.number,
          decoration: InputDecoration(labelText: ctx.t('birthYearOptional')),
        ),
      ]),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(ctx.t('cancel'))),
        FilledButton(
          onPressed: () async {
            if (name.text.trim().isEmpty) return;
            final ok = await runAction(
              ctx,
              () => ctx.read<Session>().api.addChild(name.text.trim(), int.tryParse(year.text.trim())),
            );
            if (ok && ctx.mounted) Navigator.pop(ctx, true);
          },
          child: Text(ctx.t('add')),
        ),
      ],
    ),
  );
  return added ?? false;
}
