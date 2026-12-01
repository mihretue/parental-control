import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../services/push_setup.dart';
import '../../services/session.dart';
import '../../services/store_billing.dart';
import '../alerts/alerts_screen.dart';
import '../children/children_screen.dart';
import '../requests/requests_screen.dart';
import '../settings/settings_screen.dart';

/// The four main tabs.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    final session = context.read<Session>();
    PushSetup.register(session.api).catchError((_) {});
    final familyId = session.family?.id;
    if (familyId != null) StoreBilling.configure(familyId).catchError((_) {});
  }

  @override
  Widget build(BuildContext context) {
    const pages = [ChildrenScreen(), AlertsScreen(), RequestsScreen(), SettingsScreen()];
    return Scaffold(
      body: SafeArea(child: IndexedStack(index: _tab, children: pages)),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: [
          NavigationDestination(icon: const Icon(Icons.family_restroom), label: context.t('tabChildren')),
          NavigationDestination(icon: const Icon(Icons.notifications_outlined), label: context.t('tabAlerts')),
          NavigationDestination(icon: const Icon(Icons.inbox_outlined), label: context.t('tabRequests')),
          NavigationDestination(icon: const Icon(Icons.settings_outlined), label: context.t('tabSettings')),
        ],
      ),
    );
  }
}
