import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../services/session.dart';
import '../../widgets/errors.dart';
import 'members_screen.dart';
import 'premium_screen.dart';

/// Plan, family, language, alert quiet hours and sign-out.
class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  Future<void> _quietHours(BuildContext context) async {
    final from = await showTimePicker(context: context, initialTime: const TimeOfDay(hour: 22, minute: 0), helpText: context.tr('quietFrom'));
    if (from == null || !context.mounted) return;
    final to = await showTimePicker(context: context, initialTime: const TimeOfDay(hour: 6, minute: 30), helpText: context.tr('quietTo'));
    if (to == null || !context.mounted) return;
    String hhmm(TimeOfDay t) => '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';
    await runAction(
      context,
      () => context.read<Session>().api.updateMe({'quietStart': hhmm(from), 'quietEnd': hhmm(to)}),
      success: context.tr('quietSaved', {'from': hhmm(from), 'to': hhmm(to)}),
    );
  }

  @override
  Widget build(BuildContext context) {
    final session = context.watch<Session>();
    void open(Widget screen) => Navigator.push(context, MaterialPageRoute(builder: (_) => screen));
    return Scaffold(
      appBar: AppBar(title: Text(context.t('tabSettings'))),
      body: ListView(children: [
        ListTile(
          leading: const Icon(Icons.workspace_premium),
          title: Text(context.t('plan')),
          subtitle: Text(session.isPremium ? context.t('premium') : context.t('free')),
          onTap: () => open(const PremiumScreen()),
        ),
        ListTile(
          leading: const Icon(Icons.group_outlined),
          title: Text(context.t('familyMembers')),
          onTap: () => open(const MembersScreen()),
        ),
        ListTile(
          leading: const Icon(Icons.translate),
          title: Text(context.t('language')),
          subtitle: Text(session.language == 'am' ? 'አማርኛ' : 'English'),
          onTap: () => session.setLanguage(session.language == 'am' ? 'en' : 'am'),
        ),
        ListTile(
          leading: const Icon(Icons.bedtime_outlined),
          title: Text(context.t('quietHours')),
          subtitle: Text(context.t('quietHoursHint')),
          onTap: () => _quietHours(context),
        ),
        const Divider(),
        ListTile(
          leading: const Icon(Icons.logout),
          title: Text(context.t('signOut')),
          onTap: session.signOut,
        ),
      ]),
    );
  }
}
