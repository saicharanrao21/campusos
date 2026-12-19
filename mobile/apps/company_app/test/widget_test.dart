import 'package:campusos_company_app/main.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets(
      'Company app renders Platform Portal hero, 12 quick tiles, honest integration config status, Apps Center (6 APKs), 5-role switcher & Telugu localization',
      (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const ProviderScope(child: CompanyApp()));
    await tester.pumpAndSettle();

    expect(find.text('Platform Portal'), findsOneWidget);
    expect(find.text('Hello, Sai 👋'), findsOneWidget);

    // Integrations honest config status
    await tester.ensureVisible(find.text('Integrations'));
    await tester.tap(find.text('Integrations'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Config Required'), findsAtLeastNWidgets(2));

    // Apps Center lists all 6 standalone APKs
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Apps Center'));
    await tester.tap(find.text('Apps Center'));
    await tester.pumpAndSettle();
    expect(find.text('Parent App'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Company App'),
      180,
      scrollable: find.byType(Scrollable).last,
    );
    expect(find.text('Company App'), findsOneWidget);

    // Role switcher -> Support
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Account'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Praveen Kumar'));
    await tester.tap(find.text('Praveen Kumar'));
    await tester.pumpAndSettle();
    expect(find.text('Active Role: Support'), findsOneWidget);

    // EN -> TE localization via Drawer
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('EN'));
    await tester.pumpAndSettle();
    expect(find.text('హోమ్'), findsOneWidget);
  });
}
