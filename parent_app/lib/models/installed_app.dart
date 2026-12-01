/// An app on the child's phone, for choosing what to block or limit.
class InstalledApp {
  InstalledApp.fromJson(Map<String, dynamic> j)
      : appId = j['appId'],
        label = j['label'],
        category = j['category'] ?? 'other';

  final String appId;
  final String label;
  final String category;
}
