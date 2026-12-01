/// A recurring time when the phone is locked (bedtime, school).
class Schedule {
  Schedule({required this.id, required this.name, required this.days, required this.start, required this.end});

  Schedule.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        name = j['name'],
        days = (j['days'] as List).cast<int>().toSet(),
        start = j['start'],
        end = j['end'];

  final String id;
  String name;

  /// 0 = Sunday … 6 = Saturday
  Set<int> days;

  /// "HH:mm"
  String start;
  String end;

  Map<String, dynamic> toJson() => {'id': id, 'name': name, 'days': days.toList()..sort(), 'start': start, 'end': end};
}

class AppRule {
  AppRule({required this.appId, this.label, required this.mode, this.dailyLimitMinutes});

  AppRule.fromJson(Map<String, dynamic> j)
      : appId = j['appId'],
        label = j['label'],
        mode = j['mode'],
        dailyLimitMinutes = j['dailyLimitMinutes'];

  final String appId;
  final String? label;

  /// block | allow | limit
  String mode;
  int? dailyLimitMinutes;

  Map<String, dynamic> toJson() => {
        'appId': appId,
        if (label != null) 'label': label,
        'mode': mode,
        if (mode == 'limit') 'dailyLimitMinutes': dailyLimitMinutes,
      };
}

/// The child's saved rules (GET /children/:id/rules → rules).
class Rules {
  Rules.fromJson(Map<String, dynamic> j)
      : dailyLimitMinutes = j['dailyLimitMinutes'],
        schedules = (j['schedules'] as List).map((s) => Schedule.fromJson(s)).toList(),
        appRules = (j['appRules'] as List).map((a) => AppRule.fromJson(a)).toList(),
        blockAdult = j['blockAdult'],
        blockGambling = j['blockGambling'],
        safeSearch = j['safeSearch'],
        customBlockedDomains = (j['customBlockedDomains'] as List).cast<String>(),
        customAllowedDomains = (j['customAllowedDomains'] as List).cast<String>();

  int? dailyLimitMinutes;
  List<Schedule> schedules;
  List<AppRule> appRules;
  bool blockAdult;
  bool blockGambling;
  bool safeSearch;
  List<String> customBlockedDomains;
  List<String> customAllowedDomains;
}

class RulesState {
  RulesState.fromJson(Map<String, dynamic> j)
      : rules = Rules.fromJson(j['rules']),
        maxSchedules = j['entitlements']['maxSchedules'],
        maxBlockedApps = j['entitlements']['maxBlockedApps'],
        perAppLimits = j['entitlements']['perAppAndCategoryLimits'];

  final Rules rules;
  final int maxSchedules;
  final int maxBlockedApps;
  final bool perAppLimits;
}
