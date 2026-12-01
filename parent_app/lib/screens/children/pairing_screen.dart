import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../services/session.dart';
import '../../widgets/async_view.dart';

/// Shows a one-time code to type into the child app on the child's phone.
class PairingScreen extends StatelessWidget {
  const PairingScreen({super.key, required this.childId, required this.name});

  final String childId;
  final String name;

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('addPhoneFor', {'name': name}))),
      body: AsyncView<Map<String, dynamic>>(
        load: () => api.pairingCode(childId),
        builder: (context, data, reload) {
          final expires = DateFormat.Hm().format(DateTime.parse(data['expiresAt']).toLocal());
          return ListView(padding: const EdgeInsets.all(24), children: [
            Text(context.t('pairStep1', {'name': name}), style: Theme.of(context).textTheme.bodyLarge),
            const SizedBox(height: 8),
            Text(context.t('pairStep2'), style: Theme.of(context).textTheme.bodyLarge),
            const SizedBox(height: 32),
            Center(
              child: SelectableText(
                data['code'],
                style: Theme.of(context).textTheme.displayMedium?.copyWith(letterSpacing: 8, fontWeight: FontWeight.bold),
              ),
            ),
            const SizedBox(height: 8),
            Center(child: Text(context.t('codeExpiresAt', {'time': expires}))),
            const SizedBox(height: 24),
            Text(context.t('pairStep3')),
            const SizedBox(height: 24),
            OutlinedButton(onPressed: reload, child: Text(context.t('newCode'))),
          ]);
        },
      ),
    );
  }
}
