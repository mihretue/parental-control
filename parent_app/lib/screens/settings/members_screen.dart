import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../services/session.dart';
import '../../widgets/async_view.dart';
import '../../widgets/errors.dart';

/// Parents in the family. The owner invites a co-parent with a code (Premium);
/// the other parent enters it here on their phone.
class MembersScreen extends StatefulWidget {
  const MembersScreen({super.key});

  @override
  State<MembersScreen> createState() => _MembersScreenState();
}

class _MembersScreenState extends State<MembersScreen> {
  Key _key = UniqueKey();

  Future<void> _invite() async {
    final api = context.read<Session>().api;
    Map<String, dynamic>? invite;
    if (!await runAction(context, () async => invite = await api.createInvite()) || !mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(ctx.t('inviteCode')),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          SelectableText(invite!['code'], style: Theme.of(ctx).textTheme.headlineMedium),
          const SizedBox(height: 8),
          Text(ctx.t('inviteHint')),
        ]),
        actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: Text(ctx.t('done')))],
      ),
    );
  }

  Future<void> _join() async {
    final input = TextEditingController();
    final code = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(ctx.t('joinFamily')),
        content: TextField(controller: input, decoration: const InputDecoration(hintText: 'ABCD2345')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: Text(ctx.t('cancel'))),
          FilledButton(onPressed: () => Navigator.pop(ctx, input.text.trim()), child: Text(ctx.t('join'))),
        ],
      ),
    );
    if (code == null || code.isEmpty || !mounted) return;
    final session = context.read<Session>();
    if (await runAction(context, () => session.api.acceptInvite(code), success: context.tr('joined'))) {
      await session.refresh().catchError((_) {});
      setState(() => _key = UniqueKey());
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = context.watch<Session>();
    final isOwner = session.family?.isOwner ?? false;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('familyMembers'))),
      body: AsyncView<List<Map<String, dynamic>>>(
        key: _key,
        load: session.api.members,
        builder: (context, members, reload) => ListView(children: [
          for (final m in members)
            ListTile(
              leading: Icon(m['role'] == 'owner' ? Icons.star : Icons.person),
              title: Text(m['name'] ?? m['phone'] ?? m['email'] ?? ''),
              subtitle: Text(m['role'] == 'owner' ? context.t('owner') : context.t('coParent')),
              trailing: isOwner && m['role'] != 'owner'
                  ? IconButton(
                      icon: const Icon(Icons.person_remove_outlined),
                      onPressed: () async {
                        if (await runAction(context, () => session.api.removeMember(m['userId']))) await reload();
                      },
                    )
                  : null,
            ),
          const Divider(),
          if (isOwner) ListTile(leading: const Icon(Icons.person_add), title: Text(context.t('inviteParent')), onTap: _invite),
          ListTile(leading: const Icon(Icons.login), title: Text(context.t('joinFamily')), onTap: _join),
        ]),
      ),
    );
  }
}
