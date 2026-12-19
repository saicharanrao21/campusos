import 'package:flutter/material.dart';

import 'schoolone_palette.dart';

String schoolOneInitials(String name) {
  final cleaned = name
      .replaceAll(RegExp(r'^(Mr\.|Mrs\.|Ms\.|Dr\.|Sister)\s+', caseSensitive: false), '')
      .trim();
  if (cleaned.isEmpty) return 'U';
  final parts = cleaned.split(RegExp(r'\s+'));
  if (parts.length == 1) {
    return parts.first.substring(0, parts.first.length >= 2 ? 2 : 1).toUpperCase();
  }
  return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
}

class SchoolOneAvatar extends StatelessWidget {
  const SchoolOneAvatar({
    super.key,
    required this.name,
    this.size = 38,
    this.inverted = false,
  });

  final String name;
  final double size;
  final bool inverted;

  static const _palettes = <(Color bg, Color fg)>[
    (Color(0xFFE0F2FE), Color(0xFF0369A1)),
    (Color(0xFFFDE8EF), Color(0xFFBE185D)),
    (Color(0xFFEDE9FE), Color(0xFF6D28D9)),
    (Color(0xFFFEF3C7), Color(0xFFB45309)),
    (Color(0xFFDCFCE7), Color(0xFF15803D)),
    (Color(0xFFFFE4E6), Color(0xFFBE123C)),
  ];

  @override
  Widget build(BuildContext context) {
    final hash = name.codeUnits.fold<int>(0, (acc, c) => acc + c);
    final (bg, fg) = inverted
        ? (Colors.white, SchoolOneColors.brand)
        : _palettes[hash % _palettes.length];
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: bg,
        shape: BoxShape.circle,
        border: inverted
            ? Border.all(color: Colors.white.withValues(alpha: 0.78), width: 2)
            : null,
      ),
      child: Text(
        schoolOneInitials(name),
        style: TextStyle(
          color: fg,
          fontWeight: FontWeight.w800,
          fontSize: size * 0.36,
        ),
      ),
    );
  }
}

class SchoolOneSectionHead extends StatelessWidget {
  const SchoolOneSectionHead({
    super.key,
    required this.title,
    this.actionLabel,
    this.onAction,
  });

  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Expanded(
          child: Text(
            title,
            style: const TextStyle(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              color: Color(0xFF111827),
              letterSpacing: -0.2,
            ),
          ),
        ),
        if (actionLabel != null && onAction != null)
          TextButton(
            onPressed: onAction,
            style: TextButton.styleFrom(
              foregroundColor: SchoolOneColors.brand,
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
              minimumSize: const Size(48, 36),
            ),
            child: Text(
              actionLabel!,
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
            ),
          ),
      ],
    );
  }
}

class SchoolOneSubSectionLabel extends StatelessWidget {
  const SchoolOneSubSectionLabel(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 14, 4, 8),
      child: Text(
        text.toUpperCase(),
        style: const TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w800,
          letterSpacing: 0.6,
          color: SchoolOneColors.muted,
        ),
      ),
    );
  }
}

@immutable
class SchoolOneQuickTile {
  const SchoolOneQuickTile({
    required this.id,
    required this.label,
    required this.subtitle,
    required this.icon,
    required this.tone,
    this.badgeCount,
  });

  final String id;
  final String label;
  final String subtitle;
  final IconData icon;
  final SchoolOneTone tone;
  final int? badgeCount;
}

class SchoolOneQuickGrid extends StatelessWidget {
  const SchoolOneQuickGrid({
    super.key,
    required this.tiles,
    required this.onTapTile,
  });

  final List<SchoolOneQuickTile> tiles;
  final ValueChanged<SchoolOneQuickTile> onTapTile;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final cols = constraints.maxWidth >= 560 ? 4 : 3;
        return GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          padding: EdgeInsets.zero,
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: cols,
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 0.90,
          ),
          itemCount: tiles.length,
          itemBuilder: (context, idx) {
            final t = tiles[idx];
            return Semantics(
              button: true,
              label: '${t.label}. ${t.subtitle}',
              child: Material(
                color: t.tone.background,
                borderRadius: BorderRadius.circular(18),
                elevation: 0,
                child: InkWell(
                  borderRadius: BorderRadius.circular(18),
                  onTap: () => onTapTile(t),
                  child: Stack(
                    children: [
                      Padding(
                        padding: const EdgeInsets.fromLTRB(10, 11, 8, 9),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              width: 38,
                              height: 38,
                              decoration: BoxDecoration(
                                color: t.tone.iconBg,
                                shape: BoxShape.circle,
                              ),
                              child: Icon(t.icon, color: Colors.white, size: 20),
                            ),
                            const Spacer(),
                            Text(
                              t.label,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 12.2,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF111827),
                              ),
                            ),
                            const SizedBox(height: 2),
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    t.subtitle,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 10,
                                      color: SchoolOneColors.muted,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                                const Icon(
                                  Icons.chevron_right,
                                  size: 13,
                                  color: SchoolOneColors.muted,
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      if (t.badgeCount != null && t.badgeCount! > 0)
                        Positioned(
                          top: 8,
                          right: 8,
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                            decoration: BoxDecoration(
                              color: SchoolOneColors.red,
                              borderRadius: BorderRadius.circular(9),
                            ),
                            child: Text(
                              t.badgeCount! > 99 ? '99+' : '${t.badgeCount}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            );
          },
        );
      },
    );
  }
}

@immutable
class SchoolOneStatItem {
  const SchoolOneStatItem({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
    required this.bgColor,
  });

  final String label;
  final String value;
  final IconData icon;
  final Color color;
  final Color bgColor;
}

class SchoolOneStatGrid extends StatelessWidget {
  const SchoolOneStatGrid({super.key, required this.items});
  final List<SchoolOneStatItem> items;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final cols = constraints.maxWidth >= 560 ? 4 : 2;
        return GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          padding: EdgeInsets.zero,
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: cols,
            crossAxisSpacing: 10,
            mainAxisSpacing: 10,
            childAspectRatio: cols == 4 ? 1.55 : 2.15,
          ),
          itemCount: items.length,
          itemBuilder: (_, idx) {
            final item = items[idx];
            return Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: SchoolOneColors.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: SchoolOneColors.line),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          item.value,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 19,
                            fontWeight: FontWeight.w800,
                            color: SchoolOneColors.ink,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          item.label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 11.5,
                            color: SchoolOneColors.muted,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      color: item.bgColor,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Icon(item.icon, size: 17, color: item.color),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }
}

@immutable
class SchoolOneEventItem {
  const SchoolOneEventItem({
    required this.monthShort,
    required this.dayNumber,
    required this.weekdayShort,
    required this.title,
    required this.timeLabel,
    required this.venue,
    this.isToday = false,
  });

  final String monthShort;
  final String dayNumber;
  final String weekdayShort;
  final String title;
  final String timeLabel;
  final String venue;
  final bool isToday;
}

class SchoolOneEventsCard extends StatelessWidget {
  const SchoolOneEventsCard({
    super.key,
    required this.events,
    required this.onViewAll,
  });

  final List<SchoolOneEventItem> events;
  final VoidCallback onViewAll;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: SchoolOneColors.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFEEF0F4)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x111F2937),
            blurRadius: 14,
            offset: Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: [
          ...events.take(3).toList().asMap().entries.map((entry) {
            final idx = entry.key;
            final e = entry.value;
            return Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                border: idx == 0
                    ? null
                    : const Border(top: BorderSide(color: Color(0xFFEEF0F4))),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 48,
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    decoration: BoxDecoration(
                      color: const Color(0xFFEFEAFF),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      children: [
                        Text(
                          e.monthShort.toUpperCase(),
                          style: const TextStyle(
                            fontSize: 9,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF5B4BDB),
                          ),
                        ),
                        Text(
                          e.dayNumber,
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF5B4BDB),
                            height: 1.1,
                          ),
                        ),
                        Text(
                          e.weekdayShort,
                          style: const TextStyle(
                            fontSize: 9.5,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF5B4BDB),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Text(
                                e.title,
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w800,
                                  color: SchoolOneColors.ink,
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),
                            SchoolOneBadge(
                              label: e.isToday ? 'Today' : 'Upcoming',
                              bgColor: e.isToday
                                  ? SchoolOneColors.amberSoft
                                  : SchoolOneColors.purpleSoft,
                              fgColor: e.isToday
                                  ? SchoolOneColors.amberText
                                  : SchoolOneColors.purpleText,
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            const Icon(Icons.access_time, size: 13, color: SchoolOneColors.muted),
                            const SizedBox(width: 5),
                            Text(
                              e.timeLabel,
                              style: const TextStyle(fontSize: 12, color: SchoolOneColors.muted),
                            ),
                          ],
                        ),
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            const Icon(Icons.location_on_outlined, size: 13, color: SchoolOneColors.muted),
                            const SizedBox(width: 5),
                            Expanded(
                              child: Text(
                                e.venue,
                                style: const TextStyle(fontSize: 12, color: SchoolOneColors.muted),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            );
          }),
          InkWell(
            onTap: onViewAll,
            borderRadius: const BorderRadius.vertical(bottom: Radius.circular(18)),
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 13),
              decoration: const BoxDecoration(
                border: Border(top: BorderSide(color: Color(0xFFEEF0F4))),
              ),
              alignment: Alignment.center,
              child: const Text(
                'View All Events',
                style: TextStyle(
                  color: SchoolOneColors.brand,
                  fontWeight: FontWeight.w700,
                  fontSize: 13,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class SchoolOneBadge extends StatelessWidget {
  const SchoolOneBadge({
    super.key,
    required this.label,
    this.bgColor = SchoolOneColors.brandSoft,
    this.fgColor = SchoolOneColors.brand,
  });

  final String label;
  final Color bgColor;
  final Color fgColor;

  factory SchoolOneBadge.success(String label) => SchoolOneBadge(
        label: label,
        bgColor: SchoolOneColors.greenSoft,
        fgColor: SchoolOneColors.greenText,
      );

  factory SchoolOneBadge.warning(String label) => SchoolOneBadge(
        label: label,
        bgColor: SchoolOneColors.amberSoft,
        fgColor: SchoolOneColors.amberText,
      );

  factory SchoolOneBadge.danger(String label) => SchoolOneBadge(
        label: label,
        bgColor: SchoolOneColors.redSoft,
        fgColor: SchoolOneColors.redText,
      );

  factory SchoolOneBadge.info(String label) => SchoolOneBadge(
        label: label,
        bgColor: SchoolOneColors.blueSoft,
        fgColor: SchoolOneColors.blueText,
      );

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: TextStyle(
          color: fgColor,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

@immutable
class SchoolOneAlertRowData {
  const SchoolOneAlertRowData({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.badgeLabel,
    required this.bgColor,
    required this.fgColor,
    required this.targetId,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String badgeLabel;
  final Color bgColor;
  final Color fgColor;
  final String targetId;
}

class SchoolOneAlertCard extends StatelessWidget {
  const SchoolOneAlertCard({
    super.key,
    required this.title,
    required this.alerts,
    required this.onTapAlert,
  });

  final String title;
  final List<SchoolOneAlertRowData> alerts;
  final ValueChanged<String> onTapAlert;

  @override
  Widget build(BuildContext context) {
    if (alerts.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SchoolOneSubSectionLabel(title),
        Container(
          decoration: BoxDecoration(
            color: SchoolOneColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: SchoolOneColors.line),
          ),
          child: Column(
            children: alerts.asMap().entries.map((entry) {
              final i = entry.key;
              final a = entry.value;
              return InkWell(
                onTap: () => onTapAlert(a.targetId),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                  decoration: BoxDecoration(
                    border: i == 0
                        ? null
                        : const Border(top: BorderSide(color: SchoolOneColors.line)),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        decoration: BoxDecoration(
                          color: a.bgColor,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Icon(a.icon, size: 18, color: a.fgColor),
                      ),
                      const SizedBox(width: 11),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              a.title,
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 13.5,
                                color: SchoolOneColors.ink,
                              ),
                            ),
                            Text(
                              a.subtitle,
                              style: const TextStyle(
                                fontSize: 12,
                                color: SchoolOneColors.muted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (a.badgeLabel.isNotEmpty) ...[
                        const SizedBox(width: 8),
                        SchoolOneBadge(
                          label: a.badgeLabel,
                          bgColor: a.bgColor,
                          fgColor: a.fgColor,
                        ),
                      ],
                    ],
                  ),
                ),
              );
            }).toList(growable: false),
          ),
        ),
      ],
    );
  }
}

class SchoolOneRuleNote extends StatelessWidget {
  const SchoolOneRuleNote({super.key, required this.text});
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: SchoolOneColors.ruleBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: SchoolOneColors.ruleBorder),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.info_outline, size: 16, color: SchoolOneColors.ruleText),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(
                fontSize: 12.2,
                color: SchoolOneColors.ruleText,
                height: 1.38,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class SchoolOneProgressBar extends StatelessWidget {
  const SchoolOneProgressBar({
    super.key,
    required this.value,
    this.color = SchoolOneColors.green,
  });

  final double value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(6),
      child: LinearProgressIndicator(
        value: value.clamp(0.0, 1.0),
        minHeight: 7,
        backgroundColor: const Color(0xFFE6ECE9),
        valueColor: AlwaysStoppedAnimation<Color>(color),
      ),
    );
  }
}

class SchoolOneChatBubble extends StatelessWidget {
  const SchoolOneChatBubble({
    super.key,
    required this.text,
    required this.isMe,
    this.meta,
  });

  final String text;
  final bool isMe;
  final String? meta;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.symmetric(vertical: 4),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
        constraints: const BoxConstraints(maxWidth: 300),
        decoration: BoxDecoration(
          color: isMe ? SchoolOneColors.brand : SchoolOneColors.surface,
          border: isMe ? null : Border.all(color: SchoolOneColors.line),
          borderRadius: BorderRadius.only(
            topLeft: Radius.circular(isMe ? 14 : 4),
            topRight: Radius.circular(isMe ? 4 : 14),
            bottomLeft: const Radius.circular(14),
            bottomRight: const Radius.circular(14),
          ),
        ),
        child: Column(
          crossAxisAlignment: isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
          children: [
            Text(
              text,
              style: TextStyle(
                color: isMe ? Colors.white : SchoolOneColors.ink,
                fontSize: 13.5,
                height: 1.38,
              ),
            ),
            if (meta != null) ...[
              const SizedBox(height: 3),
              Text(
                meta!,
                style: TextStyle(
                  color: isMe ? Colors.white70 : SchoolOneColors.muted,
                  fontSize: 10.5,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Deterministic offline vector QR badge for gate passes, ID cards, & receipts.
class SchoolOneQrMatrix extends StatelessWidget {
  const SchoolOneQrMatrix({
    super.key,
    required this.seed,
    this.size = 112,
  });

  final String seed;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      image: true,
      label: 'Verification QR code for $seed',
      child: Container(
        width: size,
        height: size,
        padding: const EdgeInsets.all(6),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: SchoolOneColors.line),
        ),
        child: CustomPaint(painter: _QrPainter(seed)),
      ),
    );
  }
}

class _QrPainter extends CustomPainter {
  _QrPainter(this.seed);
  final String seed;

  @override
  void paint(Canvas canvas, Size size) {
    const grid = 15;
    final cell = size.width / grid;
    final paint = Paint()..color = SchoolOneColors.ink;

    int hash = seed.codeUnits.fold<int>(2166136261, (h, c) => ((h ^ c) * 16777619) & 0xFFFFFFFF);
    void finder(int ox, int oy) {
      for (var y = 0; y < 5; y++) {
        for (var x = 0; x < 5; x++) {
          final edge = x == 0 || x == 4 || y == 0 || y == 4;
          final core = x == 2 && y == 2;
          if (edge || core) {
            canvas.drawRect(Rect.fromLTWH((ox + x) * cell, (oy + y) * cell, cell, cell), paint);
          }
        }
      }
    }

    finder(0, 0);
    finder(grid - 5, 0);
    finder(0, grid - 5);

    for (var y = 0; y < grid; y++) {
      for (var x = 0; x < grid; x++) {
        final inTopLeft = x < 6 && y < 6;
        final inTopRight = x > grid - 7 && y < 6;
        final inBottomLeft = x < 6 && y > grid - 7;
        if (inTopLeft || inTopRight || inBottomLeft) continue;
        hash = ((hash ^ (x * 37 + y * 91)) * 16777619) & 0xFFFFFFFF;
        if ((hash & 3) == 0 || (hash & 7) == 5) {
          canvas.drawRect(Rect.fromLTWH(x * cell, y * cell, cell, cell), paint);
        }
      }
    }
  }

  @override
  bool shouldRepaint(covariant _QrPainter oldDelegate) => oldDelegate.seed != seed;
}
