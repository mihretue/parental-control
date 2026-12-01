import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../api/api_error.dart';
import '../../l10n/l10n.dart';
import '../../services/session.dart';
import '../../widgets/async_view.dart';
import 'premium_banner.dart';

/// Sites visited on the child's Android phone (Premium). Site names only, not pages.
class HistoryScreen extends StatelessWidget {
  const HistoryScreen({super.key, required this.childId});

  final String childId;

  /// Null means the family is on Free.
  Future<List<Map<String, dynamic>>?> _load(BuildContext context) async {
    try {
      return await context.read<Session>().api.history(childId);
    } on ApiError catch (e) {
      if (e.needsPremium) return null;
      rethrow;
    }
  }

  @override
  Widget build(BuildContext context) {
    final time = DateFormat('MMM d, HH:mm');
    return Scaffold(
      appBar: AppBar(title: Text(context.t('browsingHistory'))),
      body: AsyncView<List<Map<String, dynamic>>?>(
        load: () => _load(context),
        builder: (context, items, reload) {
          if (items == null) return ListView(children: [PremiumBanner(text: context.t('historyPremiumHint'))]);
          return ListView(children: [
            Padding(padding: const EdgeInsets.all(16), child: Text(context.t('historyHint'))),
            if (items.isEmpty) Padding(padding: const EdgeInsets.all(16), child: Text(context.t('nothingYet'))),
            for (final v in items)
              ListTile(
                leading: const Icon(Icons.public),
                title: Text(v['domain']),
                subtitle: Text(time.format(DateTime.parse(v['occurredAt']).toLocal())),
              ),
          ]);
        },
      ),
    );
  }
}
