import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:purchases_flutter/purchases_flutter.dart';

import '../config.dart';

/// App Store / Play Store subscriptions through RevenueCat. The backend learns about purchases
/// from RevenueCat's webhook, keyed by the family id used as the RevenueCat user id.
class StoreBilling {
  static bool get available => AppConfig.revenueCatKey.isNotEmpty;
  static bool _configured = false;

  static Future<void> configure(String familyId) async {
    if (!available || _configured) return;
    await Purchases.configure(PurchasesConfiguration(AppConfig.revenueCatKey)..appUserID = familyId);
    _configured = true;
  }

  /// The packages (monthly, yearly) of the current offering, with store prices.
  static Future<List<Package>> packages() async {
    if (!_configured) return [];
    try {
      final offerings = await Purchases.getOfferings();
      return offerings.current?.availablePackages ?? [];
    } catch (e) {
      debugPrint('Offerings failed: $e');
      return [];
    }
  }

  /// Returns true when the purchase went through (false if the parent cancelled).
  static Future<bool> buy(Package package) async {
    try {
      await Purchases.purchasePackage(package);
      return true;
    } on PlatformException catch (e) {
      if (PurchasesErrorHelper.getErrorCode(e) == PurchasesErrorCode.purchaseCancelledError) return false;
      rethrow;
    }
  }
}
