/// GET /family: the family's plan and what it allows.
class Family {
  Family.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        name = j['name'],
        timezone = j['timezone'],
        isPremium = j['effectivePlan'] == 'premium',
        planExpiresAt = j['planExpiresAt'] == null ? null : DateTime.parse(j['planExpiresAt']),
        planSource = j['planSource'],
        trialUsed = j['trialUsed'] ?? false,
        isOwner = j['role'] == 'owner',
        maxChildren = j['entitlements']['maxChildren'],
        maxSchedules = j['entitlements']['maxSchedules'],
        maxBlockedApps = j['entitlements']['maxBlockedApps'],
        perAppLimits = j['entitlements']['perAppAndCategoryLimits'],
        childCount = j['childCount'] ?? 0;

  final String id;
  final String name;
  final String timezone;
  final bool isPremium;
  final DateTime? planExpiresAt;
  final String? planSource;
  final bool trialUsed;
  final bool isOwner;
  final int maxChildren;
  final int maxSchedules;
  final int maxBlockedApps;
  final bool perAppLimits;
  final int childCount;
}
