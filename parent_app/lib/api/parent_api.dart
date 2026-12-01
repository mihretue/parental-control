import '../models/alert.dart';
import '../models/child.dart';
import '../models/child_request.dart';
import '../models/dashboard.dart';
import '../models/family.dart';
import '../models/installed_app.dart';
import '../models/rules.dart';
import '../models/usage_report.dart';
import 'api_client.dart';

/// Typed calls for the parent app. One method per backend endpoint.
class ParentApi {
  ParentApi(this.client);

  final ApiClient client;

  // Account
  Future<Map<String, dynamic>> requestOtp({String? phone, String? email, required String language}) async =>
      await client.post('/auth/otp/request', {if (phone != null) 'phone': phone, if (email != null) 'email': email, 'language': language});

  Future<Map<String, dynamic>> verifyOtp({String? phone, String? email, required String code, String? name}) async =>
      await client.post('/auth/otp/verify', {if (phone != null) 'phone': phone, if (email != null) 'email': email, 'code': code, if (name != null) 'name': name});

  Future<Map<String, dynamic>> me() async => await client.get('/me');
  Future<void> updateMe(Map<String, dynamic> changes) => client.patch('/me', changes);
  Future<void> addPushToken(String token, String platform) =>
      client.post('/me/push-tokens', {'token': token, 'platform': platform});
  Future<Family> family() async => Family.fromJson(await client.get('/family'));

  // Children
  Future<List<Child>> children() async => (await client.get('/children') as List).map((j) => Child.fromJson(j)).toList();
  Future<Child> addChild(String name, int? birthYear) async =>
      Child.fromJson(await client.post('/children', {'name': name, if (birthYear != null) 'birthYear': birthYear}));
  Future<void> deleteChild(String id) => client.delete('/children/$id');
  Future<Map<String, dynamic>> pairingCode(String childId) async => await client.post('/children/$childId/pairing-code');
  Future<void> unpair(String deviceId) => client.delete('/children/devices/$deviceId');

  // Dashboard and reports
  Future<Dashboard> dashboard(String childId) async => Dashboard.fromJson(await client.get('/children/$childId/dashboard'));
  Future<UsageReport> usage(String childId, String from, String to) async =>
      UsageReport.fromJson(await client.get('/children/$childId/usage', query: {'from': from, 'to': to}));
  Future<List<Map<String, dynamic>>> history(String childId) async =>
      ((await client.get('/children/$childId/history'))['items'] as List).cast<Map<String, dynamic>>();
  Future<List<InstalledApp>> apps(String childId) async =>
      (await client.get('/children/$childId/apps') as List).map((j) => InstalledApp.fromJson(j)).toList();

  // Rules and quick actions
  Future<RulesState> rules(String childId) async => RulesState.fromJson(await client.get('/children/$childId/rules'));
  Future<void> updateRules(String childId, Map<String, dynamic> changes) => client.patch('/children/$childId/rules', changes);
  Future<void> lock(String childId) => client.post('/children/$childId/lock');
  Future<void> unlock(String childId) => client.post('/children/$childId/unlock');
  Future<void> addTime(String childId, int minutes) => client.post('/children/$childId/add-time', {'minutes': minutes});

  // Alerts and requests
  Future<List<AlertItem>> alerts({String? childId}) async =>
      (await client.get('/alerts', query: {if (childId != null) 'childId': childId}) as List).map((j) => AlertItem.fromJson(j)).toList();
  Future<void> markAlertsRead() => client.post('/alerts/read');
  Future<List<ChildRequest>> requests({String? status}) async =>
      (await client.get('/requests', query: {if (status != null) 'status': status}) as List).map((j) => ChildRequest.fromJson(j)).toList();
  Future<void> approve(String id, {int? minutes}) => client.post('/requests/$id/approve', {if (minutes != null) 'minutes': minutes});
  Future<void> deny(String id) => client.post('/requests/$id/deny');

  // Billing and family members
  Future<void> startTrial() => client.post('/billing/trial');
  Future<void> redeem(String code) => client.post('/billing/redeem', {'code': code});
  Future<List<Map<String, dynamic>>> members() async => (await client.get('/family/members') as List).cast();
  Future<Map<String, dynamic>> createInvite() async => await client.post('/family/invites');
  Future<void> acceptInvite(String code) => client.post('/family/invites/accept', {'code': code});
  Future<void> removeMember(String userId) => client.delete('/family/members/$userId');
}
