import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api/api_client.dart';
import '../api/parent_api.dart';
import '../models/family.dart';

/// Who is signed in, their language and the family's plan. Persisted across app starts.
class Session extends ChangeNotifier {
  Session(this.api) {
    api.client.onUnauthorized = signOut;
  }

  final ParentApi api;
  String language = 'am';
  String? userId;
  String? name;
  Family? family;

  bool get signedIn => api.client.token != null;
  bool get isPremium => family?.isPremium ?? false;

  Future<void> restore() async {
    final prefs = await SharedPreferences.getInstance();
    language = prefs.getString('language') ?? 'am';
    api.client.token = prefs.getString('token');
    if (signedIn) await refresh().catchError((_) {});
    notifyListeners();
  }

  Future<void> signIn(String token, Map<String, dynamic> user) async {
    api.client.token = token;
    userId = user['id'];
    name = user['name'];
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('token', token);
    await refresh();
  }

  /// Reload the user and the family's plan (after a purchase, trial or code).
  Future<void> refresh() async {
    final me = await api.me();
    userId = me['user']['id'];
    name = me['user']['name'];
    family = await api.family();
    notifyListeners();
  }

  Future<void> setLanguage(String value) async {
    language = value;
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('language', value);
    if (signedIn) await api.updateMe({'language': value}).catchError((_) {});
  }

  Future<void> signOut() async {
    api.client.token = null;
    userId = null;
    family = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('token');
    notifyListeners();
  }

  static Session create() => Session(ParentApi(ApiClient()));
}
