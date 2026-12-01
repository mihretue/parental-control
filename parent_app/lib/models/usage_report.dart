import 'dashboard.dart';

class DayMinutes {
  DayMinutes.fromJson(Map<String, dynamic> j)
      : date = j['date'],
        minutes = j['minutes'];

  final String date;
  final int minutes;
}

/// GET /children/:id/usage
class UsageReport {
  UsageReport.fromJson(Map<String, dynamic> j)
      : limitedByPlan = j['limitedByPlan'] ?? false,
        days = (j['days'] as List).map((d) => DayMinutes.fromJson(d)).toList(),
        apps = (j['apps'] as List).map((a) => AppMinutes.fromJson(a)).toList();

  /// True when Free only allowed part of the asked range.
  final bool limitedByPlan;
  final List<DayMinutes> days;
  final List<AppMinutes> apps;
}
