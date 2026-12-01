import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import '../api/parent_api.dart';

/// Registers this phone for alert pushes. Skipped quietly when Firebase isn't configured
/// (no google-services.json / GoogleService-Info.plist), so the app still runs in development.
class PushSetup {
  static bool _ready = false;

  static Future<void> init() async {
    try {
      await Firebase.initializeApp();
      _ready = true;
    } catch (e) {
      debugPrint('Push disabled: $e');
    }
  }

  static Future<void> register(ParentApi api) async {
    if (!_ready) return;
    final messaging = FirebaseMessaging.instance;
    await messaging.requestPermission();
    final token = await messaging.getToken();
    if (token != null) await api.addPushToken(token, Platform.isIOS ? 'ios' : 'android');
    messaging.onTokenRefresh.listen((t) => api.addPushToken(t, Platform.isIOS ? 'ios' : 'android'));
  }
}
