import 'package:flutter/material.dart';

import 'schoolone_palette.dart';

@immutable
class SchoolOneBusStop {
  const SchoolOneBusStop({
    required this.id,
    required this.name,
    required this.time,
    required this.dx,
    required this.dy,
  });

  final String id;
  final String name;
  final String time;

  /// Normalized coordinates in [0.0..1.0] for vector map rendering.
  final double dx;
  final double dy;
}

/// Offline-safe vector live bus route map inspired by SchoolOne's map view.
class SchoolOneBusMap extends StatelessWidget {
  const SchoolOneBusMap({
    super.key,
    required this.busLabel,
    required this.stops,
    required this.progress,
    this.highlightStopId,
    this.height = 230,
  });

  final String busLabel;
  final List<SchoolOneBusStop> stops;
  final double progress;
  final String? highlightStopId;
  final double height;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'Live bus route map for $busLabel, ${(progress * 100).round()} percent complete',
      child: ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: Container(
          height: height,
          width: double.infinity,
          color: const Color(0xFFEAF4EE),
          child: CustomPaint(
            painter: _BusMapPainter(
              busLabel: busLabel,
              stops: stops,
              progress: progress.clamp(0.0, 1.0),
              highlightStopId: highlightStopId,
            ),
          ),
        ),
      ),
    );
  }
}

class _BusMapPainter extends CustomPainter {
  _BusMapPainter({
    required this.busLabel,
    required this.stops,
    required this.progress,
    required this.highlightStopId,
  });

  final String busLabel;
  final List<SchoolOneBusStop> stops;
  final double progress;
  final String? highlightStopId;

  @override
  void paint(Canvas canvas, Size size) {
    // Background subtle road grid
    final roadPaint = Paint()
      ..color = const Color(0xFFD5E2DA)
      ..strokeWidth = 6
      ..style = PaintingStyle.stroke;

    canvas.drawLine(Offset(0, size.height * 0.34), Offset(size.width, size.height * 0.34), roadPaint);
    canvas.drawLine(Offset(0, size.height * 0.66), Offset(size.width, size.height * 0.66), roadPaint);
    canvas.drawLine(Offset(size.width * 0.26, 0), Offset(size.width * 0.26, size.height), roadPaint);
    canvas.drawLine(Offset(size.width * 0.62, 0), Offset(size.width * 0.62, size.height), roadPaint);
    canvas.drawLine(Offset(size.width * 0.84, 0), Offset(size.width * 0.84, size.height), roadPaint);

    if (stops.length < 2) return;

    final pts = stops.map((s) => Offset(s.dx * size.width, s.dy * size.height)).toList();

    // Dashed green route polyline
    final routePaint = Paint()
      ..color = SchoolOneColors.green
      ..strokeWidth = 4.2
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;

    for (var i = 0; i < pts.length - 1; i++) {
      final a = pts[i];
      final b = pts[i + 1];
      final dist = (b - a).distance;
      const dash = 10.0;
      const gap = 7.0;
      var cursor = 0.0;
      while (cursor < dist) {
        final t1 = cursor / dist;
        final t2 = ((cursor + dash).clamp(0.0, dist)) / dist;
        canvas.drawLine(Offset.lerp(a, b, t1)!, Offset.lerp(a, b, t2)!, routePaint);
        cursor += dash + gap;
      }
    }

    // Precompute bus marker position so stop labels avoid overlapping the bus badge.
    final segScaled = progress * (pts.length - 1);
    final segIdx = segScaled.floor().clamp(0, pts.length - 2);
    final segT = segScaled - segIdx;
    final busPos = Offset.lerp(pts[segIdx], pts[segIdx + 1], segT)!;

    final occupied = <Rect>[
      for (final p in pts) Rect.fromCircle(center: p, radius: 11),
      Rect.fromCircle(center: busPos, radius: 15),
    ];

    final busTp = TextPainter(
      text: TextSpan(
        text: busLabel,
        style: const TextStyle(
          color: SchoolOneColors.ink,
          fontSize: 11.5,
          fontWeight: FontWeight.w800,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    final busLabelOffset = Offset(
      (busPos.dx - busTp.width / 2).clamp(6.0, size.width - busTp.width - 6),
      (busPos.dy - 30).clamp(6.0, size.height - busTp.height - 6),
    );
    final busLabelRect = Rect.fromLTWH(
      busLabelOffset.dx - 4,
      busLabelOffset.dy - 2,
      busTp.width + 8,
      busTp.height + 4,
    );
    occupied.add(busLabelRect);

    // Stops & collision-free labels
    for (var i = 0; i < stops.length; i++) {
      final s = stops[i];
      final p = pts[i];
      final frac = i / (stops.length - 1);
      final passed = frac <= progress + 0.005;
      final isMine = s.id == highlightStopId;

      final fill = Paint()
        ..color = passed ? SchoolOneColors.green : Colors.white
        ..style = PaintingStyle.fill;
      final stroke = Paint()
        ..color = isMine ? SchoolOneColors.amberBright : SchoolOneColors.green
        ..strokeWidth = isMine ? 3.4 : 2.6
        ..style = PaintingStyle.stroke;
      final radius = isMine ? 8.5 : 6.0;
      canvas.drawCircle(p, radius, fill);
      canvas.drawCircle(p, radius, stroke);

      final tp = TextPainter(
        text: TextSpan(
          text: s.name,
          style: const TextStyle(
            color: Color(0xFF1F3329),
            fontSize: 11,
            fontWeight: FontWeight.w700,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();

      final candidates = <Offset>[
        Offset(p.dx + 10, p.dy + 12),
        Offset(p.dx - tp.width - 10, p.dy - tp.height - 10),
        Offset(p.dx + 10, p.dy - tp.height - 12),
        Offset(p.dx - tp.width - 10, p.dy + 12),
        Offset(p.dx - tp.width / 2, p.dy - tp.height - 16),
        Offset(p.dx - tp.width / 2, p.dy + 16),
        Offset(p.dx - tp.width - 10, p.dy - tp.height - 28),
        Offset(p.dx + 10, p.dy + 28),
      ];

      Rect? chosenRect;
      Offset? chosenOffset;
      for (final raw in candidates) {
        final cx = raw.dx.clamp(6.0, size.width - tp.width - 6);
        final cy = raw.dy.clamp(6.0, size.height - tp.height - 6);
        final r = Rect.fromLTWH(cx - 4, cy - 2, tp.width + 8, tp.height + 4);
        if (!occupied.any((o) => o.inflate(2).overlaps(r))) {
          chosenRect = r;
          chosenOffset = Offset(cx, cy);
          break;
        }
      }
      chosenOffset ??= Offset(
        (s.dx > 0.65 ? p.dx - tp.width - 10 : p.dx + 10).clamp(6.0, size.width - tp.width - 6),
        (i.isEven ? p.dy + 12 : p.dy - tp.height - 12).clamp(6.0, size.height - tp.height - 6),
      );
      chosenRect ??= Rect.fromLTWH(chosenOffset.dx - 4, chosenOffset.dy - 2, tp.width + 8, tp.height + 4);
      occupied.add(chosenRect);

      canvas.drawRRect(
        RRect.fromRectAndRadius(chosenRect, const Radius.circular(5)),
        Paint()..color = const Color(0xE8FFFFFF),
      );
      tp.paint(canvas, chosenOffset);
    }

    // Draw amber bus marker & pill label on top
    canvas.drawCircle(
      busPos,
      13,
      Paint()..color = SchoolOneColors.amberBright.withValues(alpha: 0.25),
    );
    canvas.drawCircle(
      busPos,
      9.5,
      Paint()..color = SchoolOneColors.amberBright,
    );
    canvas.drawCircle(
      busPos,
      9.5,
      Paint()
        ..color = const Color(0xFF7C2D12)
        ..strokeWidth = 2.2
        ..style = PaintingStyle.stroke,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(busLabelRect, const Radius.circular(6)),
      Paint()..color = const Color(0xF2FFF4DC),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(busLabelRect, const Radius.circular(6)),
      Paint()
        ..color = SchoolOneColors.amberBright
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2,
    );
    busTp.paint(canvas, busLabelOffset);
  }

  @override
  bool shouldRepaint(covariant _BusMapPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.busLabel != busLabel ||
      oldDelegate.highlightStopId != highlightStopId;
}
