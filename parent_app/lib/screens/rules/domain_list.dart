import 'package:flutter/material.dart';

import '../../l10n/l10n.dart';

/// An editable list of websites (add with a dialog, remove with ×).
class DomainList extends StatelessWidget {
  const DomainList({super.key, required this.title, required this.domains, required this.onChanged});

  final String title;
  final List<String> domains;
  final Future<void> Function(List<String>) onChanged;

  Future<void> _add(BuildContext context) async {
    final input = TextEditingController();
    final site = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title),
        content: TextField(
          controller: input,
          autofocus: true,
          keyboardType: TextInputType.url,
          decoration: const InputDecoration(hintText: 'example.com'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: Text(ctx.t('cancel'))),
          FilledButton(onPressed: () => Navigator.pop(ctx, input.text.trim()), child: Text(ctx.t('add'))),
        ],
      ),
    );
    if (site == null || site.isEmpty) return;
    await onChanged([...domains, site]);
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text(title, style: Theme.of(context).textTheme.titleSmall)),
          TextButton.icon(onPressed: () => _add(context), icon: const Icon(Icons.add), label: Text(context.t('add'))),
        ]),
        Wrap(spacing: 6, runSpacing: 6, children: [
          for (final d in domains)
            InputChip(label: Text(d), onDeleted: () => onChanged(domains.where((x) => x != d).toList())),
          if (domains.isEmpty) Text(context.t('none'), style: TextStyle(color: Colors.grey.shade600)),
        ]),
      ]),
    );
  }
}
