import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../services/session.dart';
import '../../widgets/errors.dart';

const _choices = <int?>[null, 60, 90, 120, 180, 240, 300];

/// Pick the device-wide daily limit. Returns true when it changed.
Future<bool> showDailyLimitDialog(BuildContext context, String childId, int? current) async {
  final picked = await showDialog<Object>(
    context: context,
    builder: (ctx) => SimpleDialog(
      title: Text(ctx.t('dailyLimit')),
      children: [
        for (final m in _choices)
          SimpleDialogOption(
            onPressed: () => Navigator.pop(ctx, m ?? 'none'),
            child: Row(children: [
              Icon(m == current ? Icons.radio_button_checked : Icons.radio_button_off, size: 20),
              const SizedBox(width: 12),
              Text(m == null ? ctx.t('noLimit') : formatMinutes(ctx, m)),
            ]),
          ),
      ],
    ),
  );
  if (picked == null || !context.mounted) return false;
  final minutes = picked == 'none' ? null : picked as int;
  if (minutes == current) return false;
  return runAction(
    context,
    () => context.read<Session>().api.updateRules(childId, {'dailyLimitMinutes': minutes}),
    success: context.tr('saved'),
  );
}
