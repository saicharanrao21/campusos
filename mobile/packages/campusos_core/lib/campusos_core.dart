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
  Future<void> clear();
}

class SecureTokenVault implements TokenVault {
  SecureTokenVault({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  final FlutterSecureStorage _storage;
  static const _accessKey = 'campusos_access_token';

  @override
  Future<String?> readAccessToken() => _storage.read(key: _accessKey);

  @override
  Future<void> writeAccessToken(String token) =>
      _storage.write(key: _accessKey, value: token);

  @override
  Future<void> clear() => _storage.delete(key: _accessKey);
}

class MemoryTokenVault implements TokenVault {
  String? _token;

  @override
  Future<String?> readAccessToken() async => _token;

  @override
  Future<void> writeAccessToken(String token) async {
    _token = token;
  }

  @override
  Future<void> clear() async {
    _token = null;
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
    ),
  );

  return dio;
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
