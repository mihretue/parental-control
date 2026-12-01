/// An error response from the backend.
class ApiError implements Exception {
  ApiError(this.status, this.message, {this.code, this.feature});

  final int status;
  final String message;

  /// "PREMIUM_REQUIRED" when the action needs Premium (HTTP 402).
  final String? code;
  final String? feature;

  bool get needsPremium => status == 402;
  bool get unauthorized => status == 401;

  @override
  String toString() => message;

  static ApiError fromBody(int status, Object? body) {
    if (body is Map<String, dynamic>) {
      final msg = body['message'];
      return ApiError(
        status,
        msg is List ? msg.join(', ') : (msg?.toString() ?? 'Request failed ($status)'),
        code: body['code'] as String?,
        feature: body['feature'] as String?,
      );
    }
    return ApiError(status, 'Request failed ($status)');
  }
}
