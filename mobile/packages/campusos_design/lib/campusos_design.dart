import 'package:flutter/material.dart';

export 'src/schoolone_bus_map.dart';
export 'src/schoolone_common_screens.dart';
export 'src/schoolone_palette.dart';
export 'src/schoolone_shell.dart';
export 'src/schoolone_widgets.dart';

abstract final class CampusOsColors {
  // Primary UI Pack Semantic Palette (UI-1)
  static const Color brand950 = Color(0xFF101B35);
  static const Color brand900 = Color(0xFF17264A);
  static const Color brand700 = Color(0xFF2949A6);
  static const Color brand600 = Color(0xFF365FE5);
  static const Color brand100 = Color(0xFFEAF0FF);
  static const Color canvas = Color(0xFFF5F7FB);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color border = Color(0xFFE3E8F1);
  static const Color textPrimary = Color(0xFF172033);
  static const Color textSecondary = Color(0xFF546072);
  static const Color success = Color(0xFF159B62);
  static const Color successBg = Color(0xFFE7F7EF);
  static const Color successText = Color(0xFF0D6E45);
  static const Color warning = Color(0xFFD99118);
  static const Color warningBg = Color(0xFFFFF3D1);
  static const Color warningText = Color(0xFF6B4500);
  static const Color danger = Color(0xFFC42E2E);
  static const Color dangerBg = Color(0xFFFCE8E6);
  static const Color dangerText = Color(0xFF991B1B);
  static const Color info = Color(0xFF2584C7);
  static const Color violet = Color(0xFF8055D9);

  // Backward-compatible semantic aliases
  static const Color ink = textPrimary;
  static const Color boardGreen = brand700;
  static const Color boardGreenDark = brand900;
  static const Color boardGreenTint = brand100;
  static const Color chalk = canvas;
  static const Color card = surface;
  static const Color line = border;
  static const Color muted = textSecondary;
  static const Color marigold = warning;
  static const Color marigoldBg = warningBg;
  static const Color marigoldText = warningText;
  static const Color alert = danger;
  static const Color alertBg = dangerBg;
}

@immutable
class CampusOsSemanticColors extends ThemeExtension<CampusOsSemanticColors> {
  const CampusOsSemanticColors({
    required this.brand950,
    required this.brand900,
    required this.brand700,
    required this.brand600,
    required this.brand100,
    required this.canvas,
    required this.surface,
    required this.border,
    required this.textPrimary,
    required this.textSecondary,
    required this.success,
    required this.warning,
    required this.danger,
    required this.info,
    required this.violet,
  });

  final Color brand950;
  final Color brand900;
  final Color brand700;
  final Color brand600;
  final Color brand100;
  final Color canvas;
  final Color surface;
  final Color border;
  final Color textPrimary;
  final Color textSecondary;
  final Color success;
  final Color warning;
  final Color danger;
  final Color info;
  final Color violet;

  static const light = CampusOsSemanticColors(
    brand950: CampusOsColors.brand950,
    brand900: CampusOsColors.brand900,
    brand700: CampusOsColors.brand700,
    brand600: CampusOsColors.brand600,
    brand100: CampusOsColors.brand100,
    canvas: CampusOsColors.canvas,
    surface: CampusOsColors.surface,
    border: CampusOsColors.border,
    textPrimary: CampusOsColors.textPrimary,
    textSecondary: CampusOsColors.textSecondary,
    success: CampusOsColors.success,
    warning: CampusOsColors.warning,
    danger: CampusOsColors.danger,
    info: CampusOsColors.info,
    violet: CampusOsColors.violet,
  );

  @override
  CampusOsSemanticColors copyWith({
    Color? brand950,
    Color? brand900,
    Color? brand700,
    Color? brand600,
    Color? brand100,
    Color? canvas,
    Color? surface,
    Color? border,
    Color? textPrimary,
    Color? textSecondary,
    Color? success,
    Color? warning,
    Color? danger,
    Color? info,
    Color? violet,
  }) {
    return CampusOsSemanticColors(
      brand950: brand950 ?? this.brand950,
      brand900: brand900 ?? this.brand900,
      brand700: brand700 ?? this.brand700,
      brand600: brand600 ?? this.brand600,
      brand100: brand100 ?? this.brand100,
      canvas: canvas ?? this.canvas,
      surface: surface ?? this.surface,
      border: border ?? this.border,
      textPrimary: textPrimary ?? this.textPrimary,
      textSecondary: textSecondary ?? this.textSecondary,
      success: success ?? this.success,
      warning: warning ?? this.warning,
      danger: danger ?? this.danger,
      info: info ?? this.info,
      violet: violet ?? this.violet,
    );
  }

  @override
  CampusOsSemanticColors lerp(covariant CampusOsSemanticColors? other, double t) {
    if (other is! CampusOsSemanticColors) return this;
    return CampusOsSemanticColors(
      brand950: Color.lerp(brand950, other.brand950, t) ?? brand950,
      brand900: Color.lerp(brand900, other.brand900, t) ?? brand900,
      brand700: Color.lerp(brand700, other.brand700, t) ?? brand700,
      brand600: Color.lerp(brand600, other.brand600, t) ?? brand600,
      brand100: Color.lerp(brand100, other.brand100, t) ?? brand100,
      canvas: Color.lerp(canvas, other.canvas, t) ?? canvas,
      surface: Color.lerp(surface, other.surface, t) ?? surface,
      border: Color.lerp(border, other.border, t) ?? border,
      textPrimary: Color.lerp(textPrimary, other.textPrimary, t) ?? textPrimary,
      textSecondary: Color.lerp(textSecondary, other.textSecondary, t) ?? textSecondary,
      success: Color.lerp(success, other.success, t) ?? success,
      warning: Color.lerp(warning, other.warning, t) ?? warning,
      danger: Color.lerp(danger, other.danger, t) ?? danger,
      info: Color.lerp(info, other.info, t) ?? info,
      violet: Color.lerp(violet, other.violet, t) ?? violet,
    );
  }
}

abstract final class CampusOsMotion {
  static const Duration standard = Duration(milliseconds: 180);

  static Duration effectiveDuration(BuildContext context) {
    final disableAnimations = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    return disableAnimations ? Duration.zero : standard;
  }
}

abstract final class CampusOsTheme {
  static ThemeData light() {
    const scheme = ColorScheme.light(
      primary: CampusOsColors.brand700,
      onPrimary: Colors.white,
      secondary: CampusOsColors.brand600,
      onSecondary: Colors.white,
      error: CampusOsColors.danger,
      onError: Colors.white,
      surface: CampusOsColors.surface,
      onSurface: CampusOsColors.textPrimary,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: CampusOsColors.canvas,
      extensions: const <ThemeExtension<dynamic>>[CampusOsSemanticColors.light],
      appBarTheme: const AppBarTheme(
        backgroundColor: CampusOsColors.brand950,
        foregroundColor: Colors.white,
        elevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: CampusOsColors.surface,
        indicatorColor: CampusOsColors.brand100,
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            color: states.contains(WidgetState.selected)
                ? CampusOsColors.brand700
                : CampusOsColors.textSecondary,
          ),
        ),
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => TextStyle(
            fontSize: 12,
            fontWeight: states.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w500,
            color: states.contains(WidgetState.selected)
                ? CampusOsColors.brand700
                : CampusOsColors.textSecondary,
          ),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: CampusOsColors.brand700,
          foregroundColor: Colors.white,
          minimumSize: const Size(48, 48),
          shape: const StadiumBorder(),
          textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: CampusOsColors.textPrimary,
          side: const BorderSide(color: CampusOsColors.border, width: 1.4),
          minimumSize: const Size(48, 48),
          shape: const StadiumBorder(),
        ),
      ),
      chipTheme: const ChipThemeData(
        backgroundColor: CampusOsColors.surface,
        selectedColor: CampusOsColors.brand100,
        side: BorderSide(color: CampusOsColors.border),
        labelStyle: TextStyle(color: CampusOsColors.textPrimary, fontWeight: FontWeight.w600),
      ),
      cardTheme: CardThemeData(
        color: CampusOsColors.surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: CampusOsColors.border),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: CampusOsColors.surface,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: CampusOsColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: CampusOsColors.border),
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
          CampusOsColors.successBg,
          CampusOsColors.successText,
          Icons.check_circle_outline,
        ),
      CampusOsBadgeTone.warning => (
          CampusOsColors.warningBg,
          CampusOsColors.warningText,
          Icons.schedule,
        ),
      CampusOsBadgeTone.danger => (
          CampusOsColors.dangerBg,
          CampusOsColors.dangerText,
          Icons.error_outline,
        ),
      CampusOsBadgeTone.neutral => (
          CampusOsColors.brand100,
          CampusOsColors.brand700,
          Icons.info_outline,
        ),
    };

    return Semantics(
      label: label,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 15, color: fg),
            const SizedBox(width: 5),
            Flexible(
              child: Text(
                label,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: fg,
                  fontWeight: FontWeight.w700,
                  fontSize: 12,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class CampusOsHeroCard extends StatelessWidget {
  const CampusOsHeroCard({
    super.key,
    required this.title,
    required this.subtitle,
    this.trailingChip,
  });

  final String title;
  final String subtitle;
  final Widget? trailingChip;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        gradient: const LinearGradient(
          colors: [Color(0xFF2D1E7C), Color(0xFF5B3EC8), Color(0xFF254097)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              ?trailingChip,
            ],
          ),
          const SizedBox(height: 6),
          Text(
            subtitle,
            style: const TextStyle(color: Color(0xFFE6E8FF), fontSize: 13.5),
          ),
        ],
      ),
    );
  }
}

class CampusOsSectionHeader extends StatelessWidget {
  const CampusOsSectionHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.trailing,
  });

  final String title;
  final String? subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: CampusOsColors.textPrimary,
                  ),
                ),
                if (subtitle != null)
                  Text(
                    subtitle!,
                    style: const TextStyle(fontSize: 12.5, color: CampusOsColors.textSecondary),
                  ),
              ],
            ),
          ),
          ?trailing,
        ],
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
    this.icon,
  });

  final String title;
  final String value;
  final String semanticsLabel;
  final Widget? badge;
  final IconData? icon;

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
              if (icon != null) ...[
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: CampusOsColors.brand100,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(icon, color: CampusOsColors.brand700, size: 20),
                ),
                const SizedBox(width: 12),
              ],
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        color: CampusOsColors.textSecondary,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      value,
                      style: const TextStyle(
                        color: CampusOsColors.textPrimary,
                        fontSize: 19,
                        fontWeight: FontWeight.w700,
                        fontFeatures: [FontFeature.tabularFigures()],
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

class CampusOsEmptyState extends StatelessWidget {
  const CampusOsEmptyState({
    super.key,
    required this.title,
    required this.description,
    this.action,
  });

  final String title;
  final String description;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            const Icon(Icons.inbox_outlined, size: 32, color: CampusOsColors.textSecondary),
            const SizedBox(height: 8),
            Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text(
              description,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 13.5, color: CampusOsColors.textSecondary),
            ),
            if (action != null) ...[
              const SizedBox(height: 12),
              action!,
            ],
          ],
        ),
      ),
    );
  }
}

class CampusOsErrorPanel extends StatelessWidget {
  const CampusOsErrorPanel({
    super.key,
    required this.message,
    this.onRetry,
  });

  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: CampusOsColors.dangerBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFF0B5B0)),
      ),
      child: Row(
        children: [
          const Icon(Icons.error_outline, color: CampusOsColors.dangerText),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(color: CampusOsColors.textPrimary, fontWeight: FontWeight.w600),
            ),
          ),
          if (onRetry != null)
            TextButton(onPressed: onRetry, child: const Text('Retry')),
        ],
      ),
    );
  }
}

class CampusOsOfflineBanner extends StatelessWidget {
  const CampusOsOfflineBanner({
    super.key,
    required this.message,
  });

  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: CampusOsColors.warningBg,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          const Icon(Icons.wifi_off, size: 18, color: CampusOsColors.warningText),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                color: CampusOsColors.warningText,
                fontSize: 13,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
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
