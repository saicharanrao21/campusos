import 'package:flutter/material.dart';

abstract final class CampusOsColors {
  static const Color ink = Color(0xFF14213D);
  static const Color boardGreen = Color(0xFF1F6F5C);
  static const Color boardGreenDark = Color(0xFF165244);
  static const Color boardGreenTint = Color(0xFFE6F0EC);
  static const Color chalk = Color(0xFFF7FAF9);
  static const Color card = Color(0xFFFFFFFF);
  static const Color line = Color(0xFFDBE5E1);
  static const Color muted = Color(0xFF4B5563);
  static const Color marigold = Color(0xFFF2A900);
  static const Color marigoldBg = Color(0xFFFFF3D1);
  static const Color marigoldText = Color(0xFF664300);
  static const Color alert = Color(0xFFB3261E);
  static const Color alertBg = Color(0xFFFCE8E6);
}

abstract final class CampusOsMotion {
  static const Duration standard = Duration(milliseconds: 200);

  static Duration effectiveDuration(BuildContext context) {
    final disableAnimations = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    return disableAnimations ? Duration.zero : standard;
  }
}

abstract final class CampusOsTheme {
  static ThemeData light() {
    const scheme = ColorScheme.light(
      primary: CampusOsColors.boardGreen,
      onPrimary: Colors.white,
      secondary: CampusOsColors.marigold,
      onSecondary: CampusOsColors.ink,
      error: CampusOsColors.alert,
      onError: Colors.white,
      surface: CampusOsColors.card,
      onSurface: CampusOsColors.ink,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: CampusOsColors.chalk,
      appBarTheme: const AppBarTheme(
        backgroundColor: CampusOsColors.card,
        foregroundColor: CampusOsColors.ink,
        elevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size(48, 48),
          shape: const StadiumBorder(),
          textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(48, 48),
          shape: const StadiumBorder(),
        ),
      ),
      cardTheme: CardThemeData(
        color: CampusOsColors.card,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: CampusOsColors.line),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: CampusOsColors.card,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: CampusOsColors.line),
        ),
      ),
    );
  }
}

enum CampusOsBadgeTone { success, warning, danger, neutral }

class CampusOsStatusBadge extends StatelessWidget {
  const CampusOsStatusBadge({
    super.key,
    required this.label,
    this.tone = CampusOsBadgeTone.neutral,
  });

  final String label;
  final CampusOsBadgeTone tone;

  @override
  Widget build(BuildContext context) {
    final (Color bg, Color fg, IconData icon) = switch (tone) {
      CampusOsBadgeTone.success => (
          CampusOsColors.boardGreenTint,
          CampusOsColors.boardGreenDark,
          Icons.check_circle_outline,
        ),
      CampusOsBadgeTone.warning => (
          CampusOsColors.marigoldBg,
          CampusOsColors.marigoldText,
          Icons.schedule,
        ),
      CampusOsBadgeTone.danger => (
          CampusOsColors.alertBg,
          CampusOsColors.alert,
          Icons.error_outline,
        ),
      CampusOsBadgeTone.neutral => (
          const Color(0xFFEEF2F1),
          CampusOsColors.ink,
          Icons.info_outline,
        ),
    };

    return Semantics(
      label: label,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 16, color: fg),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                color: fg,
                fontWeight: FontWeight.w600,
                fontSize: 13,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class CampusOsKpiCard extends StatelessWidget {
  const CampusOsKpiCard({
    super.key,
    required this.title,
    required this.value,
    required this.semanticsLabel,
    this.badge,
  });

  final String title;
  final String value;
  final String semanticsLabel;
  final Widget? badge;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      label: semanticsLabel,
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        color: CampusOsColors.muted,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      value,
                      style: const TextStyle(
                        color: CampusOsColors.ink,
                        fontSize: 20,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
              ?badge,
            ],
          ),
        ),
      ),
    );
  }
}

enum OfflineQueueVisualState { queued, syncing, synced, conflict }

class CampusOsOfflineIndicator extends StatelessWidget {
  const CampusOsOfflineIndicator({
    super.key,
    required this.state,
    this.queuedCount = 0,
  });

  final OfflineQueueVisualState state;
  final int queuedCount;

  @override
  Widget build(BuildContext context) {
    final (String text, CampusOsBadgeTone tone) = switch (state) {
      OfflineQueueVisualState.queued => (
          'Queued offline ($queuedCount)',
          CampusOsBadgeTone.warning,
        ),
      OfflineQueueVisualState.syncing => (
          'Syncing ($queuedCount)',
          CampusOsBadgeTone.neutral,
        ),
      OfflineQueueVisualState.synced => (
          'Synced with server',
          CampusOsBadgeTone.success,
        ),
      OfflineQueueVisualState.conflict => (
          'Conflict needs review ($queuedCount)',
          CampusOsBadgeTone.danger,
        ),
    };
    return CampusOsStatusBadge(label: text, tone: tone);
  }
}
