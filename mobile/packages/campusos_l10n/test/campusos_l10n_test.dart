import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('Supports English, Telugu, and Hindi locales', () {
    expect(CampusOsStrings.supportedLocales.length, 3);
    expect(CampusOsStrings.of(const Locale('en')).markAllPresent, 'Mark all present');
    expect(CampusOsStrings.of(const Locale('te')).markAllPresent, isNotEmpty);
    expect(CampusOsStrings.of(const Locale('hi')).markAllPresent, isNotEmpty);
  });
}
