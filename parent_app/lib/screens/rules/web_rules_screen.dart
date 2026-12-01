import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../models/rules.dart';
import '../../services/session.dart';
import '../../widgets/errors.dart';
import 'domain_list.dart';

/// Website filtering: categories, SafeSearch, and the parent's own block and allow lists.
class WebRulesScreen extends StatefulWidget {
  const WebRulesScreen({super.key, required this.childId, required this.rules});

  final String childId;
  final Rules rules;

  @override
  State<WebRulesScreen> createState() => _WebRulesScreenState();
}

class _WebRulesScreenState extends State<WebRulesScreen> {
  late final Rules _r = widget.rules;

  Future<bool> _save(Map<String, dynamic> changes) => runAction(
        context,
        () => context.read<Session>().api.updateRules(widget.childId, changes),
        success: context.tr('saved'),
      );

  Future<void> _toggle(String field, bool value, void Function(bool) apply) async {
    if (await _save({field: value})) setState(() => apply(value));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(context.t('websites'))),
      body: ListView(children: [
        SwitchListTile(
          title: Text(context.t('blockAdult')),
          value: _r.blockAdult,
          onChanged: (v) => _toggle('blockAdult', v, (x) => _r.blockAdult = x),
        ),
        SwitchListTile(
          title: Text(context.t('blockGambling')),
          value: _r.blockGambling,
          onChanged: (v) => _toggle('blockGambling', v, (x) => _r.blockGambling = x),
        ),
        SwitchListTile(
          title: Text(context.t('safeSearch')),
          subtitle: Text(context.t('safeSearchHint')),
          value: _r.safeSearch,
          onChanged: (v) => _toggle('safeSearch', v, (x) => _r.safeSearch = x),
        ),
        const Divider(),
        DomainList(
          title: context.t('alsoBlock'),
          domains: _r.customBlockedDomains,
          onChanged: (list) async {
            if (await _save({'customBlockedDomains': list})) setState(() => _r.customBlockedDomains = list);
          },
        ),
        DomainList(
          title: context.t('alwaysAllow'),
          domains: _r.customAllowedDomains,
          onChanged: (list) async {
            if (await _save({'customAllowedDomains': list})) setState(() => _r.customAllowedDomains = list);
          },
        ),
      ]),
    );
  }
}
