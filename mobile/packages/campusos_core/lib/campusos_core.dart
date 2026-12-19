import 'dart:math';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

enum CampusOsAppRole { parent, student, teacher, driver }

class CampusOsApiConfig {
  const CampusOsApiConfig({
    required this.baseUrl,
    required this.appRole,
  });

  final String baseUrl;
  final CampusOsAppRole appRole;
}

abstract interface class TokenVault {
  Future<String?> readAccessToken();
  Future<void> writeAccessToken(String token);
  Future<String?> readRefreshToken() async => null;
  Future<void> writeRefreshToken(String token) async {}
  Future<void> writeTokens({required String accessToken, String? refreshToken}) async {
    await writeAccessToken(accessToken);
    if (refreshToken != null && refreshToken.isNotEmpty) {
      await writeRefreshToken(refreshToken);
    }
  }
  Future<void> clear();
}

class SecureTokenVault implements TokenVault {
  SecureTokenVault({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  final FlutterSecureStorage _storage;
  static const _accessKey = 'campusos_access_token';
  static const _refreshKey = 'campusos_refresh_token';

  @override
  Future<String?> readAccessToken() => _storage.read(key: _accessKey);

  @override
  Future<void> writeAccessToken(String token) =>
      _storage.write(key: _accessKey, value: token);

  @override
  Future<String?> readRefreshToken() => _storage.read(key: _refreshKey);

  @override
  Future<void> writeRefreshToken(String token) =>
      _storage.write(key: _refreshKey, value: token);

  @override
  Future<void> writeTokens({required String accessToken, String? refreshToken}) async {
    await _storage.write(key: _accessKey, value: accessToken);
    if (refreshToken != null && refreshToken.isNotEmpty) {
      await _storage.write(key: _refreshKey, value: refreshToken);
    }
  }

  @override
  Future<void> clear() async {
    await _storage.delete(key: _accessKey);
    await _storage.delete(key: _refreshKey);
  }
}

/// Hardware-keystore-backed secret KV adapter compatible with campusos_offline's
/// EncryptedKeyValueQueueStore (Android Keystore / iOS Keychain).
class FlutterSecureKvBackend {
  FlutterSecureKvBackend({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  final FlutterSecureStorage _storage;

  Future<String?> read(String key) => _storage.read(key: key);
  Future<void> write(String key, String value) => _storage.write(key: key, value: value);
  Future<void> delete(String key) => _storage.delete(key: key);
}

class MemoryTokenVault implements TokenVault {
  String? _token;
  String? _refreshToken;

  @override
  Future<String?> readAccessToken() async => _token;

  @override
  Future<void> writeAccessToken(String token) async {
    _token = token;
  }

  @override
  Future<String?> readRefreshToken() async => _refreshToken;

  @override
  Future<void> writeRefreshToken(String token) async {
    _refreshToken = token;
  }

  @override
  Future<void> writeTokens({required String accessToken, String? refreshToken}) async {
    _token = accessToken;
    if (refreshToken != null && refreshToken.isNotEmpty) {
      _refreshToken = refreshToken;
    }
  }

  @override
  Future<void> clear() async {
    _token = null;
    _refreshToken = null;
  }
}

String generateCorrelationId() {
  final rnd = Random.secure();
  final ts = DateTime.now().toUtc().millisecondsSinceEpoch;
  final suffix = List.generate(8, (_) => rnd.nextInt(16).toRadixString(16)).join();
  return 'mob-$ts-$suffix';
}

Dio createCampusOsDio({
  required CampusOsApiConfig config,
  required TokenVault tokenVault,
  void Function()? onSessionExpired,
}) {
  final dio = Dio(
    BaseOptions(
      baseUrl: config.baseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 15),
      headers: <String, String>{
        'x-campusos-client': 'flutter-${config.appRole.name}',
      },
    ),
  );

  bool refreshing = false;

  dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (options, handler) async {
        options.headers['x-correlation-id'] = generateCorrelationId();
        final token = await tokenVault.readAccessToken();
        if (token != null && token.isNotEmpty) {
          options.headers['authorization'] = 'Bearer $token';
        }
        handler.next(options);
      },
      onError: (err, handler) async {
        final status = err.response?.statusCode;
        final path = err.requestOptions.path;
        final canRefresh = status == 401 &&
            !refreshing &&
            !path.contains('/auth/login') &&
            !path.contains('/auth/refresh');
        if (!canRefresh) {
          handler.next(err);
          return;
        }
        final refresh = await tokenVault.readRefreshToken();
        if (refresh == null || refresh.isEmpty) {
          await tokenVault.clear();
          onSessionExpired?.call();
          handler.next(err);
          return;
        }
        refreshing = true;
        try {
          final refreshRes = await Dio(BaseOptions(baseUrl: config.baseUrl)).post<Map<String, dynamic>>(
            '/auth/refresh',
            data: <String, dynamic>{'refreshToken': refresh},
          );
          final newAccess = refreshRes.data?['accessToken'] as String?;
          final newRefresh = refreshRes.data?['refreshToken'] as String?;
          if (newAccess == null || newAccess.isEmpty) {
            await tokenVault.clear();
            onSessionExpired?.call();
            handler.next(err);
            return;
          }
          await tokenVault.writeTokens(accessToken: newAccess, refreshToken: newRefresh ?? refresh);
          final retryOpts = err.requestOptions;
          retryOpts.headers['authorization'] = 'Bearer $newAccess';
          final retried = await dio.fetch<dynamic>(retryOpts);
          handler.resolve(retried);
        } catch (_) {
          await tokenVault.clear();
          onSessionExpired?.call();
          handler.next(err);
        } finally {
          refreshing = false;
        }
      },
    ),
  );

  return dio;
}

class MobileChildSummary {
  const MobileChildSummary({
    required this.id,
    required this.admissionNumber,
    required this.fullName,
    required this.sectionLabel,
    required this.duesPaise,
    required this.attendancePercent,
    required this.busEtaMinutes,
    required this.routeName,
    required this.transportConsentGranted,
  });

  final String id;
  final String admissionNumber;
  final String fullName;
  final String sectionLabel;
  final int duesPaise;
  final int attendancePercent;
  final int busEtaMinutes;
  final String routeName;
  final bool transportConsentGranted;

  MobileChildSummary copyWith({
    int? duesPaise,
    bool? transportConsentGranted,
  }) {
    return MobileChildSummary(
      id: id,
      admissionNumber: admissionNumber,
      fullName: fullName,
      sectionLabel: sectionLabel,
      duesPaise: duesPaise ?? this.duesPaise,
      attendancePercent: attendancePercent,
      busEtaMinutes: busEtaMinutes,
      routeName: routeName,
      transportConsentGranted:
          transportConsentGranted ?? this.transportConsentGranted,
    );
  }
}

class MobileAssignmentSummary {
  const MobileAssignmentSummary({
    required this.id,
    required this.title,
    required this.subjectName,
    required this.dueLabel,
    required this.isWindowLocked,
    required this.submitted,
  });

  final String id;
  final String title;
  final String subjectName;
  final String dueLabel;
  final bool isWindowLocked;
  final bool submitted;

  MobileAssignmentSummary copyWith({bool? submitted}) {
    return MobileAssignmentSummary(
      id: id,
      title: title,
      subjectName: subjectName,
      dueLabel: dueLabel,
      isWindowLocked: isWindowLocked,
      submitted: submitted ?? this.submitted,
    );
  }
}

class CampusOsMobileRepository {
  CampusOsMobileRepository({
    required this.dio,
    required this.tokenVault,
  });

  final Dio dio;
  final TokenVault tokenVault;

  Future<String> login({
    required String email,
    required String password,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/auth/login',
      data: <String, Object?>{'email': email, 'password': password},
    );
    final token = (res.data?['accessToken'] as String?) ?? '';
    final refresh = res.data?['refreshToken'] as String?;
    if (token.isNotEmpty) {
      await tokenVault.writeTokens(accessToken: token, refreshToken: refresh);
    }
    return token;
  }

  Future<List<Map<String, dynamic>>> fetchParentChildren() async {
    final res = await dio.get<Map<String, dynamic>>('/students/family/children');
    final raw = res.data?['children'];
    if (raw is List) {
      return raw.cast<Map<String, dynamic>>();
    }
    return <Map<String, dynamic>>[];
  }

  Future<Map<String, dynamic>> fetchParentTransport([String? studentId]) async {
    final res = await dio.get<Map<String, dynamic>>(
      '/transport/portal',
      queryParameters: (studentId != null && studentId.isNotEmpty)
          ? <String, Object?>{'studentId': studentId}
          : null,
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> acknowledgeInboxMessage(String messageId) async {
    final res = await dio.post<Map<String, dynamic>>('/communication/inbox/$messageId/ack');
    return res.data ?? <String, dynamic>{};
  }

  Future<void> registerPushDevice({
    required String platform,
    required String deviceToken,
  }) async {
    await dio.post<Map<String, dynamic>>(
      '/communication/push-devices',
      data: <String, Object?>{
        'platform': platform,
        'deviceToken': deviceToken,
      },
    );
  }

  Future<Map<String, dynamic>> fetchLmsOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/lms/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> submitAssignment({
    required String assignmentId,
    required String studentId,
    required String contentText,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/lms/assignments/$assignmentId/submissions',
      data: <String, Object?>{
        'studentId': studentId,
        'contentText': contentText,
      },
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> syncTeacherAttendance({
    required String sectionId,
    required String date,
    required List<Map<String, Object?>> records,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/academics/attendance/sync',
      data: <String, Object?>{
        'sectionId': sectionId,
        'date': date,
        'records': records,
      },
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> startDriverTrip({
    required String routeId,
    required String tripDate,
    required bool precheckPassed,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/transport/trips/start',
      data: <String, Object?>{
        'routeId': routeId,
        'tripDate': tripDate,
        'tripType': 'morning_pickup',
        'precheckPassed': precheckPassed,
      },
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> recordDriverBoarding({
    required String tripId,
    required String studentId,
    required String eventType,
    required String verificationMethod,
    required String clientOperationId,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/transport/trips/$tripId/boarding',
      data: <String, Object?>{
        'studentId': studentId,
        'eventType': eventType,
        'verificationMethod': verificationMethod,
        'clientOperationId': clientOperationId,
      },
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchFinanceOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/finance/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchCommunicationInbox() async {
    final res = await dio.get<Map<String, dynamic>>('/communication/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchExamsOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/exams/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchAcademicsOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/academics/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchTransportOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/transport/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> recordDriverGps({
    required String tripId,
    required int latMicrodeg,
    required int lngMicrodeg,
    int speedKmh = 35,
    int headingDeg = 0,
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/transport/trips/$tripId/gps',
      data: <String, Object?>{
        'latMicrodeg': latMicrodeg,
        'lngMicrodeg': lngMicrodeg,
        'speedKmh': speedKmh,
        'headingDeg': headingDeg,
      },
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> completeDriverTrip(String tripId) async {
    final res = await dio.post<Map<String, dynamic>>('/transport/trips/$tripId/complete');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> triggerTransportSos({
    required String tripId,
    required String description,
    String incidentType = 'sos_emergency',
    String severity = 'critical',
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/transport/incidents',
      data: <String, Object?>{
        'tripId': tripId,
        'incidentType': incidentType,
        'severity': severity,
        'description': description,
      },
    );
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchSetupOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/setup/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchStudentsOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/students/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchAdmissionsOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/admissions/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchHrOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/hr/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchOperationsOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/operations/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchAnalyticsOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/analytics/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchIntegrationsOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/integrations/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> fetchComplianceOverview() async {
    final res = await dio.get<Map<String, dynamic>>('/compliance/overview');
    return res.data ?? <String, dynamic>{};
  }

  Future<List<Map<String, dynamic>>> fetchAuditEvents({int limit = 20}) async {
    final res = await dio.get<Map<String, dynamic>>(
      '/audit/events',
      queryParameters: <String, Object?>{'limit': limit},
    );
    final raw = res.data?['events'];
    if (raw is List) {
      return raw.cast<Map<String, dynamic>>();
    }
    return const <Map<String, dynamic>>[];
  }

  Future<List<Map<String, dynamic>>> fetchSupportTickets() async {
    final res = await dio.get<Map<String, dynamic>>('/support/tickets');
    final raw = res.data?['tickets'];
    if (raw is List) {
      return raw.cast<Map<String, dynamic>>();
    }
    return const <Map<String, dynamic>>[];
  }

  Future<List<Map<String, dynamic>>> fetchPlatformOrganizations() async {
    final res = await dio.get<Map<String, dynamic>>('/super-admin/overview');
    final raw = res.data?['organizations'];
    if (raw is List) {
      return raw.cast<Map<String, dynamic>>();
    }
    return const <Map<String, dynamic>>[];
  }

  Future<void> logout() async {
    try {
      await dio.post<void>('/auth/logout');
    } catch (_) {
      // Clear local session regardless of network state.
    }
    await tokenVault.clear();
  }

  Future<List<Map<String, dynamic>>> fetchKnowledgeBase({String locale = 'en'}) async {
    final res = await dio.get<List<dynamic>>(
      '/extensions/kb',
      queryParameters: <String, Object?>{'locale': locale},
    );
    return (res.data ?? const <dynamic>[]).cast<Map<String, dynamic>>();
  }

  Future<List<Map<String, dynamic>>> fetchPtmAppointments() async {
    final res = await dio.get<List<dynamic>>('/extensions/ptm');
    return (res.data ?? const <dynamic>[]).cast<Map<String, dynamic>>();
  }

  Future<Map<String, dynamic>> fetchSurveys() async {
    final res = await dio.get<Map<String, dynamic>>('/extensions/surveys');
    return res.data ?? const <String, dynamic>{};
  }

  Future<Map<String, dynamic>> submitSurveyResponse(
    String surveyId,
    Map<String, Object?> answers,
  ) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/extensions/surveys/$surveyId/responses',
      data: <String, dynamic>{'answers': answers},
    );
    return res.data ?? const <String, dynamic>{};
  }

  Future<Map<String, dynamic>> createSupportTicket({
    required String subject,
    required String description,
    String severity = 'P3',
  }) async {
    final res = await dio.post<Map<String, dynamic>>(
      '/support/tickets',
      data: <String, dynamic>{
        'subject': subject,
        'description': description,
        'severity': severity,
        'workflowArea': 'mobile',
      },
    );
    return res.data ?? const <String, dynamic>{};
  }
}

String resolveCampusOsDeepLinkPath(Uri deepLink) {
  if (deepLink.scheme != 'campusos') return '/';
  final segments = [deepLink.host, ...deepLink.pathSegments.where((s) => s.isNotEmpty)];
  if (segments.isEmpty) return '/';
  return '/${segments.join('/')}';
}

String formatInrPaise(int amountPaise) {
  final isNegative = amountPaise < 0;
  final absPaise = amountPaise.abs();
  final rupees = absPaise ~/ 100;
  final paise = absPaise % 100;
  final formattedRupees = _formatIndianGrouping(rupees.toString());
  final prefix = isNegative ? '-₹' : '₹';
  if (paise == 0) {
    return '$prefix$formattedRupees';
  }
  return '$prefix$formattedRupees.${paise.toString().padLeft(2, '0')}';
}

String _formatIndianGrouping(String digits) {
  if (digits.length <= 3) return digits;
  final lastThree = digits.substring(digits.length - 3);
  var rest = digits.substring(0, digits.length - 3);
  final parts = <String>[];
  while (rest.length > 2) {
    parts.insert(0, rest.substring(rest.length - 2));
    rest = rest.substring(0, rest.length - 2);
  }
  if (rest.isNotEmpty) {
    parts.insert(0, rest);
  }
  return '${parts.join(',')},$lastThree';
}
