import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../models/child_request.dart';
import '../../services/session.dart';
import '../../widgets/async_view.dart';
import '../../widgets/errors.dart';

/// Children's requests waiting for a decision.
class RequestsScreen extends StatefulWidget {
  const RequestsScreen({super.key});

  @override
  State<RequestsScreen> createState() => _RequestsScreenState();
}

class _RequestsScreenState extends State<RequestsScreen> {
  String _describe(ChildRequest r) => switch (r.type) {
        'more_time' => context.t('asksMoreTime', {'name': r.childName, 'm': r.minutes ?? 0}),
        'unblock_app' => context.t('asksUnblockApp', {'name': r.childName, 'target': r.target ?? ''}),
        _ => context.t('asksUnblockSite', {'name': r.childName, 'target': r.target ?? ''}),
      };

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('tabRequests'))),
      body: AsyncView<List<ChildRequest>>(
        load: () => api.requests(status: 'pending'),
        builder: (context, items, reload) => ListView(children: [
          if (items.isEmpty) Padding(padding: const EdgeInsets.all(32), child: Text(context.t('noRequests'), textAlign: TextAlign.center)),
          for (final r in items)
            Card(
              margin: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(_describe(r), style: Theme.of(context).textTheme.titleSmall),
                  if (r.note != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text('"${r.note}"')),
                  const SizedBox(height: 8),
                  Row(mainAxisAlignment: MainAxisAlignment.end, children: [
                    TextButton(
                      onPressed: () async {
                        if (await runAction(context, () => api.deny(r.id))) await reload();
                      },
                      child: Text(context.t('deny')),
                    ),
                    const SizedBox(width: 8),
                    FilledButton(
                      onPressed: () async {
                        if (await runAction(context, () => api.approve(r.id), success: context.tr('approved'))) await reload();
                      },
                      child: Text(context.t('approve')),
                    ),
                  ]),
                ]),
              ),
            ),
        ]),
      ),
    );
  }
}
