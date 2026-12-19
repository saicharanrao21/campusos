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

    // Stops & labels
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

      final alignRight = s.dx > 0.65;
      final tp = TextPainter(
        text: TextSpan(
          text: s.name,
          style: const TextStyle(
            color: Color(0xFF1F3329),
            fontSize: 11.5,
            fontWeight: FontWeight.w700,
            backgroundColor: Color(0xD9EAF4EE),
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      final lx = alignRight ? p.dx - tp.width - 10 : p.dx + 10;
      final ly = (p.dy - tp.height - 6).clamp(4.0, size.height - tp.height - 4);
      tp.paint(canvas, Offset(lx.clamp(4.0, size.width - tp.width - 4), ly));
    }

    // Interpolated bus marker
    final segScaled = progress * (pts.length - 1);
    final segIdx = segScaled.floor().clamp(0, pts.length - 2);
    final segT = segScaled - segIdx;
    final busPos = Offset.lerp(pts[segIdx], pts[segIdx + 1], segT)!;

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

    final busTp = TextPainter(
      text: TextSpan(
        text: busLabel,
        style: const TextStyle(
          color: SchoolOneColors.ink,
          fontSize: 12,
          fontWeight: FontWeight.w800,
          backgroundColor: Color(0xE6EAF4EE),
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    busTp.paint(
      canvas,
      Offset(
        (busPos.dx - busTp.width / 2).clamp(4.0, size.width - busTp.width - 4),
        (busPos.dy - 28).clamp(4.0, size.height - busTp.height - 4),
      ),
    );
  }

  @override
  bool shouldRepaint(covariant _BusMapPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.busLabel != busLabel ||
      oldDelegate.highlightStopId != highlightStopId;
}
