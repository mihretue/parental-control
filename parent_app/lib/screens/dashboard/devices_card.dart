import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../l10n/l10n.dart';
import '../../models/child.dart';
import '../../services/session.dart';
import '../../widgets/errors.dart';
import '../../widgets/section_card.dart';
import '../children/pairing_screen.dart';

/// The child's phones: online, battery, web filter on/off; add or remove a phone.
class DevicesCard extends StatelessWidget {
  const DevicesCard({super.key, required this.childId, required this.name, required this.devices, required this.onChanged});

  final String childId;
  final String name;
  final List<DeviceInfo> devices;
  final Future<void> Function() onChanged;

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      title: context.t('phones'),
      trailing: TextButton(
        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => PairingScreen(childId: childId, name: name))),
        child: Text(context.t('addPhone')),
      ),
      child: devices.isEmpty
          ? Text(context.t('noPhoneHint'))
          : Column(children: [for (final d in devices) _DeviceRow(device: d, onRemoved: onChanged)]),
    );
  }
}

class _DeviceRow extends StatelessWidget {
  const _DeviceRow({required this.device, required this.onRemoved});

  final DeviceInfo device;
  final Future<void> Function() onRemoved;

  @override
  Widget build(BuildContext context) {
    final d = device;
    final details = [
      d.online ? context.t('online') : context.t('offline'),
      if (d.batteryLevel != null) '${d.batteryLevel}%',
      d.filterActive ? context.t('filterOn') : context.t('filterOff'),
    ].join(' · ');
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: Icon(d.platform == 'ios' ? Icons.phone_iphone : Icons.phone_android, color: d.online ? Colors.green : Colors.grey),
      title: Text(d.model ?? d.platform),
      subtitle: Text(details, style: TextStyle(color: d.filterActive ? null : Colors.red)),
      trailing: IconButton(
        icon: const Icon(Icons.link_off),
        tooltip: context.t('removePhone'),
        onPressed: () async {
          final ok = await runAction(context, () => context.read<Session>().api.unpair(d.id));
          if (ok) await onRemoved();
        },
      ),
    );
  }
}
