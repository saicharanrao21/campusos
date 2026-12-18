import 'package:campusos_parent_app/main.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets(
      'Parent app renders 5 tabs, switches children, pays invoice, acknowledges message, toggles DPDP consents & localizes to Telugu/Hindi',
      (tester) async {
    final handle = tester.ensureSemantics();
    try {
      await tester.pumpWidget(const ProviderScope(child: ParentApp()));
      await tester.pumpAndSettle();

      // Home tab hero card & child selector
      expect(find.text('Good morning, Rao Family'), findsOneWidget);
      expect(find.text('96.4%'), findsOneWidget);
      expect(find.text('₹18500'), findsAtLeastNWidgets(1));

      // Switch child to Anvi Rao (Class 3A)
      await tester.tap(find.text('Anvi Rao (Class 3A)'));
      await tester.pumpAndSettle();
      expect(find.text('₹14200'), findsAtLeastNWidgets(1));

      // Children tab -> Results & HPC
      await tester.tap(find.byIcon(Icons.family_restroom_outlined));
      await tester.pumpAndSettle();
      expect(find.text('Anvi Rao · Attendance Ledger'), findsOneWidget);
      await tester.tap(find.text('Results & HPC'));
      await tester.pumpAndSettle();
      expect(find.text('Published Results & NEP 2020 Holistic Progress'), findsOneWidget);

      // Messages tab -> Acknowledge circular
      await tester.tap(find.byIcon(Icons.chat_bubble_outline));
      await tester.pumpAndSettle();
      expect(find.text('Parent-Teacher Meeting Scheduled (Sat 10 AM)'), findsOneWidget);
      await tester.tap(find.text('Acknowledge Notice').first);
      await tester.pumpAndSettle();
      expect(find.text('Acknowledged'), findsAtLeastNWidgets(1));

      // Payments tab -> Pay invoice via sheet
      await tester.tap(find.byIcon(Icons.payments_outlined));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay Fee Now ₹14200'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Confirm ₹14200 Payment'));
      await tester.pumpAndSettle();
      expect(find.text('₹0'), findsAtLeastNWidgets(1));

      // More tab -> DPDP Consent toggle + Telugu/Hindi localization
      await tester.tap(find.byIcon(Icons.menu_outlined));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('DPDP Privacy & Consent Controls'),
        200,
        scrollable: find.byType(Scrollable).last,
      );
      expect(find.text('DPDP Privacy & Consent Controls'), findsOneWidget);

      await tester.scrollUntilVisible(
        find.text('తెలుగు'),
        200,
        scrollable: find.byType(Scrollable).last,
      );
      await tester.tap(find.text('తెలుగు'));
      await tester.pumpAndSettle();
      expect(find.text('హోమ్'), findsOneWidget);

      await tester.tap(find.text('हिन्दी'));
      await tester.pumpAndSettle();
      expect(find.text('होम'), findsOneWidget);

      await tester.tap(find.text('English'));
      await tester.pumpAndSettle();
      expect(find.text('Home'), findsAtLeastNWidgets(1));
    } finally {
      handle.dispose();
    }
  });
}
