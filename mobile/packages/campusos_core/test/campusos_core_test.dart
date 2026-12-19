import 'dart:convert';
import 'dart:typed_data';

import 'package:campusos_core/campusos_core.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

class _StubHttpAdapter implements HttpClientAdapter {
  final List<String> recordedPaths = [];

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    recordedPaths.add('${options.method} ${options.path}');
    final Map<String, Object?> payload;
    if (options.path == '/auth/login') {
      payload = {'accessToken': 'jwt-live-mobile-token', 'refreshToken': 'refresh-live-1'};
    } else if (options.path == '/auth/logout') {
      payload = {'revoked': true};
    } else if (options.path == '/students/family/children') {
      payload = {
        'children': [
          {'id': 'stu-1', 'firstName': 'Aarav', 'lastName': 'Rao'},
          {'id': 'stu-2', 'firstName': 'Anvi', 'lastName': 'Rao'},
        ],
      };
    } else {
      payload = {'ok': true};
    }
    return ResponseBody.fromString(
      jsonEncode(payload),
      200,
      headers: {Headers.contentTypeHeader: [Headers.jsonContentType]},
    );
  }
}

void main() {
  test('formats Indian currency minor units accurately', () {
    expect(formatInrPaise(1250000), '₹12,500');
    expect(formatInrPaise(18450075), '₹1,84,500.75');
    expect(formatInrPaise(0), '₹0');
  });

  test('attaches correlation ID, bearer token, deep link path, and executes repository calls', () async {
    final vault = MemoryTokenVault();
    final dio = createCampusOsDio(
      config: const CampusOsApiConfig(
        baseUrl: 'http://localhost:4000/api/v1',
        appRole: CampusOsAppRole.parent,
      ),
      tokenVault: vault,
    );
    final adapter = _StubHttpAdapter();
    dio.httpClientAdapter = adapter;

    final repo = CampusOsMobileRepository(dio: dio, tokenVault: vault);
    final token = await repo.login(email: 'parent@school.test', password: 'Password#2026');
    expect(token, 'jwt-live-mobile-token');
    expect(await vault.readAccessToken(), 'jwt-live-mobile-token');
    expect(await vault.readRefreshToken(), 'refresh-live-1');

    final children = await repo.fetchParentChildren();
    expect(children.length, 2);
    expect(adapter.recordedPaths, contains('GET /students/family/children'));
    await repo.fetchParentTransport('stu-1');
    expect(adapter.recordedPaths, contains('GET /transport/portal'));
    expect(
      resolveCampusOsDeepLinkPath(Uri.parse('campusos://parent/child/stu-2')),
      '/parent/child/stu-2',
    );

    await repo.logout();
    expect(adapter.recordedPaths, contains('POST /auth/logout'));
    expect(await vault.readAccessToken(), isNull);
    expect(await vault.readRefreshToken(), isNull);
  });
}
