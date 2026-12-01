/// A paired phone, as shown to the parent.
class DeviceInfo {
  DeviceInfo.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        platform = j['platform'],
        model = j['model'],
        online = j['online'] ?? false,
        batteryLevel = j['batteryLevel'],
        isLocked = j['isLocked'] ?? false,
        filterActive = j['filterActive'] ?? true,
        lastSeenAt = j['lastSeenAt'] == null ? null : DateTime.parse(j['lastSeenAt']);

  final String id;
  final String platform;
  final String? model;
  final bool online;
  final int? batteryLevel;
  final bool isLocked;
  final bool filterActive;
  final DateTime? lastSeenAt;
}

class Child {
  Child.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        name = j['name'],
        birthYear = j['birthYear'],
        devices = ((j['devices'] ?? []) as List).map((d) => DeviceInfo.fromJson(d)).toList();

  final String id;
  final String name;
  final int? birthYear;
  final List<DeviceInfo> devices;
}
