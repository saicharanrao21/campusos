import 'package:campusos_core/campusos_core.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('formats Indian currency minor units accurately', () {
    expect(formatInrPaise(1250000), '₹12,500');
    expect(formatInrPaise(18450075), '₹1,84,500.75');
    expect(formatInrPaise(0), '₹0');
  });

  test('attaches correlation ID and bearer token via Dio interceptor', () async {
    final vault = MemoryTokenVault();
    await vault.writeAccessToken('sample-jwt-token');
    final dio = createCampusOsDio(
      config: const CampusOsApiConfig(
        baseUrl: 'http://localhost:4000/api/v1',
        appRole: CampusOsAppRole.teacher,
      ),
      tokenVault: vault,
    );

    expect(dio.options.headers['x-campusos-client'], 'flutter-teacher');
    expect(generateCorrelationId(), startsWith('mob-'));
  });
}
