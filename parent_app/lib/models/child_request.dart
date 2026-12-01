/// A child's request for more time or to unblock an app or site.
class ChildRequest {
  ChildRequest.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        childId = j['childId'],
        childName = (j['child'] as Map<String, dynamic>?)?['name'] ?? '',
        type = j['type'],
        minutes = j['minutes'],
        target = j['target'],
        note = j['note'],
        status = j['status'],
        createdAt = DateTime.parse(j['createdAt']);

  final String id;
  final String childId;
  final String childName;

  /// more_time | unblock_app | unblock_site
  final String type;
  final int? minutes;
  final String? target;
  final String? note;

  /// pending | approved | denied
  final String status;
  final DateTime createdAt;

  bool get pending => status == 'pending';
}
