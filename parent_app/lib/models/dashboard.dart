import 'alert.dart';
import 'child.dart';

class AppMinutes {
  AppMinutes.fromJson(Map<String, dynamic> j)
      : appId = j['appId'],
        label = j['label'] ?? j['appId'],
        category = j['category'] ?? 'other',
        minutes = j['minutes'] ?? 0;

  final String appId;
  final String label;
  final String category;
  final int minutes;
}

/// GET /children/:id/dashboard
class Dashboard {
  Dashboard.fromJson(Map<String, dynamic> j)
      : childName = j['child']['name'],
        usedMinutes = j['usedMinutes'] ?? 0,
        limitMinutes = j['limitMinutes'],
        remainingMinutes = j['remainingMinutes'],
        bonusMinutesToday = j['bonusMinutesToday'] ?? 0,
        topApps = (j['topApps'] as List).map((a) => AppMinutes.fromJson(a)).toList(),
        devices = (j['devices'] as List).map((d) => DeviceInfo.fromJson(d)).toList(),
        recentAlerts = (j['recentAlerts'] as List).map((a) => AlertItem.fromJson(a)).toList(),
        pendingRequests = j['pendingRequests'] ?? 0;

  final String childName;
  final int usedMinutes;
  final int? limitMinutes;
  final int? remainingMinutes;
  final int bonusMinutesToday;
  final List<AppMinutes> topApps;
  final List<DeviceInfo> devices;
  final List<AlertItem> recentAlerts;
  final int pendingRequests;

  bool get anyLocked => devices.any((d) => d.isLocked);
}
