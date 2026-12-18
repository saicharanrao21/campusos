import 'package:campusos_parent_app/main.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Parent app switches between linked children, routes tabs, acknowledges notice, and exposes TalkBack Semantics (TST-021)',
      (tester) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(const ProviderScope(child: ParentApp()));

    expect(find.text('Aarav Rao'), findsOneWidget);
    expect(find.text('₹12,500'), findsOneWidget);

    await tester.tap(find.text('Anvi (3A)'));
    await tester.pumpAndSettle();
    expect(find.text('Anvi Rao'), findsOneWidget);
    expect(find.text('₹0'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.directions_bus_outlined));
    await tester.pumpAndSettle();
    expect(find.text('6 min away'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.notifications_outlined));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Acknowledge Notice'));
    await tester.pumpAndSettle();
    expect(find.text('Acknowledged'), findsOneWidget);

    expect(find.bySemanticsLabel('Switch linked child'), findsOneWidget);
    handle.dispose();
  });
}
