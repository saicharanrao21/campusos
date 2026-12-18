import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('Supports English, Telugu, and Hindi locales across all Phase 15 strings', () {
    expect(CampusOsStrings.supportedLocales.length, 3);
    for (final code in ['en', 'te', 'hi']) {
      final s = CampusOsStrings.of(Locale(code));
      expect(s.markAllPresent, isNotEmpty);
      expect(s.syncNow, isNotEmpty);
      expect(s.timetableLabel, isNotEmpty);
      expect(s.homeworkLabel, isNotEmpty);
      expect(s.resultsLabel, isNotEmpty);
      expect(s.transportEtaLabel, isNotEmpty);
      expect(s.windowLockedLabel, isNotEmpty);
      expect(s.startTripLabel, isNotEmpty);
    }
  });
}
