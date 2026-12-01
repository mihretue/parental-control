class AlertItem {
  AlertItem.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        childId = j['childId'],
        type = j['type'],
        category = j['category'],
        title = j['title'],
        body = j['body'],
        count = j['count'] ?? 1,
        lastAt = DateTime.parse(j['lastAt']),
        read = j['readAt'] != null;

  final String id;
  final String childId;

  /// blocked_site | tamper | limit_reached | request
  final String type;
  final String? category;
  final String title;
  final String body;
  final int count;
  final DateTime lastAt;
  final bool read;
}
