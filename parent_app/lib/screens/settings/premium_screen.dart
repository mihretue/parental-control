import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:purchases_flutter/purchases_flutter.dart';

import '../../l10n/l10n.dart';
import '../../services/session.dart';
import '../../services/store_billing.dart';
import '../../widgets/errors.dart';
import '../../widgets/section_card.dart';
import 'premium_features.dart';

/// What Premium adds, and the ways to get it: free trial, store subscription, activation code.
class PremiumScreen extends StatefulWidget {
  const PremiumScreen({super.key});

  @override
  State<PremiumScreen> createState() => _PremiumScreenState();
}

class _PremiumScreenState extends State<PremiumScreen> {
  final _code = TextEditingController();
  late final Future<List<Package>> _packages = StoreBilling.packages();

  Future<void> _after(Future<void> Function() action, String message) async {
    final session = context.read<Session>();
    if (await runAction(context, action, success: message)) await session.refresh().catchError((_) {});
  }

  @override
  Widget build(BuildContext context) {
    final session = context.watch<Session>();
    final family = session.family;
    final until = family?.planExpiresAt;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('premium'))),
      body: ListView(children: [
        SectionCard(
          title: session.isPremium ? context.t('premiumActive') : context.t('youAreOnFree'),
          child: Text(session.isPremium && until != null
              ? context.t('premiumUntil', {'date': DateFormat.yMMMd().format(until.toLocal())})
              : context.t('freeIncludes')),
        ),
        const PremiumFeatures(),
        if (!session.isPremium && family != null && !family.trialUsed && family.isOwner)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: FilledButton(
              onPressed: () => _after(session.api.startTrial, context.tr('trialStarted')),
              child: Text(context.t('startTrial')),
            ),
          ),
        if (StoreBilling.available)
          FutureBuilder<List<Package>>(
            future: _packages,
            builder: (context, snap) => Column(children: [
              for (final p in snap.data ?? const <Package>[])
                ListTile(
                  title: Text(p.storeProduct.title),
                  subtitle: Text(p.storeProduct.priceString),
                  trailing: FilledButton(
                    onPressed: () => _after(() async {
                      await StoreBilling.buy(p);
                      // RevenueCat tells the server; give the webhook a moment before refreshing.
                      await Future<void>.delayed(const Duration(seconds: 3));
                    }, context.tr('thanks')),
                    child: Text(context.t('subscribe')),
                  ),
                ),
            ]),
          ),
        SectionCard(
          title: context.t('haveCode'),
          child: Row(children: [
            Expanded(child: TextField(controller: _code, decoration: const InputDecoration(hintText: 'ABCD-EFGH'))),
            const SizedBox(width: 8),
            FilledButton(
              onPressed: () => _after(() => session.api.redeem(_code.text.trim()), context.tr('codeRedeemed')),
              child: Text(context.t('redeem')),
            ),
          ]),
        ),
      ]),
    );
  }
}
