import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../services/session.dart';
import '../../widgets/errors.dart';

/// Lock now, unlock (pauses limits for an hour), and +15 minutes.
class QuickActions extends StatelessWidget {
  const QuickActions({super.key, required this.childId, required this.locked, required this.onDone});

  final String childId;
  final bool locked;
  final Future<void> Function() onDone;

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    Future<void> act(Future<void> Function() call, String message) async {
      if (await runAction(context, call, success: message)) await onDone();
    }

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Row(children: [
        Expanded(
          child: locked
              ? FilledButton.icon(
                  icon: const Icon(Icons.lock_open),
                  label: Text(context.t('unlock')),
                  onPressed: () => act(() => api.unlock(childId), context.tr('unlockSent')),
                )
              : FilledButton.icon(
                  style: FilledButton.styleFrom(backgroundColor: Colors.red.shade600),
                  icon: const Icon(Icons.lock),
                  label: Text(context.t('lockNow')),
                  onPressed: () => act(() => api.lock(childId), context.tr('lockSent')),
                ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: OutlinedButton.icon(
            icon: const Icon(Icons.more_time),
            label: Text(context.t('plus15')),
            onPressed: () => act(() => api.addTime(childId, 15), context.tr('timeAdded', {'m': 15})),
          ),
        ),
      ]),
    );
  }
}
