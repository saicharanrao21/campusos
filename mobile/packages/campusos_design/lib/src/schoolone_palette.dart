import 'package:flutter/material.dart';

/// SchoolOne visual tokens layered onto the CampusOS Material 3 system.
abstract final class SchoolOneColors {
  // Brand purple-indigo-blue gradient stops from SchoolOne APKs
  static const Color heroStart = Color(0xFF5B4BF5);
  static const Color heroMid = Color(0xFF4F46E5);
  static const Color heroEnd = Color(0xFF3B6CF6);
  static const Color brand = Color(0xFF4F46E5);
  static const Color brandSoft = Color(0xFFEEF0FF);
  static const Color bellDot = Color(0xFFFF3B5C);

  // Neutral canvas & typography (WCAG 2.2 AA)
  static const Color bg = Color(0xFFF2F6F3);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color line = Color(0xFFDCE5E0);
  static const Color ink = Color(0xFF13231B);
  static const Color muted = Color(0xFF4F6058); // Slightly darkened for AA contrast
  static const Color ruleBg = Color(0xFFF3F8FF);
  static const Color ruleBorder = Color(0xFFD6E4FF);
  static const Color ruleText = Color(0xFF1E3A8A);

  // Semantic accents
  static const Color green = Color(0xFF0B6B43);
  static const Color greenSoft = Color(0xFFE7F5EE);
  static const Color greenText = Color(0xFF07643F);
  static const Color amber = Color(0xFFD97706);
  static const Color amberBright = Color(0xFFF59E0B);
  static const Color amberSoft = Color(0xFFFFF4DC);
  static const Color amberText = Color(0xFF78350F);
  static const Color red = Color(0xFFDC2626);
  static const Color redSoft = Color(0xFFFDECEC);
  static const Color redText = Color(0xFF991B1B);
  static const Color blue = Color(0xFF2563EB);
  static const Color blueSoft = Color(0xFFE8EFFD);
  static const Color blueText = Color(0xFF1D4ED8);
  static const Color purple = Color(0xFF7C3AED);
  static const Color purpleSoft = Color(0xFFF1E9FE);
  static const Color purpleText = Color(0xFF5B21B6);

  static const LinearGradient heroGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: <Color>[heroStart, heroMid, heroEnd],
    stops: <double>[0.0, 0.45, 1.0],
  );
}

enum SchoolOneTone {
  lavender,
  peach,
  sky,
  mint,
  pink,
  yellow,
  aqua,
  lime,
  blue,
  purple,
  orange,
}

extension SchoolOneToneColors on SchoolOneTone {
  Color get background => switch (this) {
        SchoolOneTone.lavender => const Color(0xFFEFEAFF),
        SchoolOneTone.peach => const Color(0xFFFFF0E2),
        SchoolOneTone.sky => const Color(0xFFE8F1FF),
        SchoolOneTone.mint => const Color(0xFFE6F7EF),
        SchoolOneTone.pink => const Color(0xFFFFE9F1),
        SchoolOneTone.yellow => const Color(0xFFFFF7DC),
        SchoolOneTone.aqua => const Color(0xFFE4F7F7),
        SchoolOneTone.lime => const Color(0xFFEEF7E2),
        SchoolOneTone.blue => const Color(0xFFE8F0FF),
        SchoolOneTone.purple => const Color(0xFFF1E9FF),
        SchoolOneTone.orange => const Color(0xFFFFF1E6),
      };

  Color get iconBg => switch (this) {
        SchoolOneTone.lavender => const Color(0xFF6D4AFF),
        SchoolOneTone.peach => const Color(0xFFF97316),
        SchoolOneTone.sky => const Color(0xFF3B82F6),
        SchoolOneTone.mint => const Color(0xFF10B981),
        SchoolOneTone.pink => const Color(0xFFEC4899),
        SchoolOneTone.yellow => const Color(0xFFD99100),
        SchoolOneTone.aqua => const Color(0xFF14B8A6),
        SchoolOneTone.lime => const Color(0xFF65A30D),
        SchoolOneTone.blue => const Color(0xFF4F7DF7),
        SchoolOneTone.purple => const Color(0xFF8B5CF6),
        SchoolOneTone.orange => const Color(0xFFF59E0B),
      };
}

/// Unified Material 3 theme matching SchoolOne APK aesthetics & WCAG 2.2 AA.
abstract final class SchoolOneTheme {
  static ThemeData light() {
    const scheme = ColorScheme.light(
      primary: SchoolOneColors.brand,
      onPrimary: Colors.white,
      secondary: SchoolOneColors.heroEnd,
      onSecondary: Colors.white,
      error: SchoolOneColors.red,
      onError: Colors.white,
      surface: SchoolOneColors.surface,
      onSurface: SchoolOneColors.ink,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: SchoolOneColors.bg,
      fontFamily: null,
      appBarTheme: const AppBarTheme(
        backgroundColor: SchoolOneColors.heroMid,
        foregroundColor: Colors.white,
        elevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: SchoolOneColors.brand,
          foregroundColor: Colors.white,
          minimumSize: const Size(48, 48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: SchoolOneColors.ink,
          side: const BorderSide(color: SchoolOneColors.line, width: 1.2),
          minimumSize: const Size(48, 48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
        ),
      ),
      cardTheme: CardThemeData(
        color: SchoolOneColors.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: SchoolOneColors.line),
        ),
      ),
      chipTheme: const ChipThemeData(
        backgroundColor: SchoolOneColors.surface,
        selectedColor: SchoolOneColors.brandSoft,
        side: BorderSide(color: SchoolOneColors.line),
        labelStyle: TextStyle(color: SchoolOneColors.ink, fontWeight: FontWeight.w700),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: SchoolOneColors.surface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: SchoolOneColors.line),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: SchoolOneColors.line),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: SchoolOneColors.brand, width: 1.6),
        ),
      ),
    );
  }
}
