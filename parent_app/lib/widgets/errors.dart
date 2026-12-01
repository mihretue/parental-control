import 'package:flutter/material.dart';

import '../api/api_error.dart';
import '../l10n/l10n.dart';
import '../screens/settings/premium_screen.dart';

/// Runs an action and shows what went wrong. A "Premium required" answer offers the upgrade.
/// Returns true when the action succeeded.
Future<bool> runAction(BuildContext context, Future<void> Function() action, {String? success}) async {
  final messenger = ScaffoldMessenger.of(context);
  try {
    await action();
    if (success != null) messenger.showSnackBar(SnackBar(content: Text(success)));
    return true;
  } on ApiError catch (e) {
    if (!context.mounted) return false;
    if (e.needsPremium) {
      await showPremiumPrompt(context, e.message);
    } else {
      messenger.showSnackBar(SnackBar(content: Text(e.message)));
    }
    return false;
  }
}

Future<void> showPremiumPrompt(BuildContext context, String reason) {
  return showDialog<void>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(ctx.t('premiumNeeded')),
      content: Text(reason),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx), child: Text(ctx.t('notNow'))),
        FilledButton(
          onPressed: () {
            Navigator.pop(ctx);
            Navigator.push(context, MaterialPageRoute(builder: (_) => const PremiumScreen()));
          },
          child: Text(ctx.t('seePremium')),
        ),
      ],
    ),
  );
}
