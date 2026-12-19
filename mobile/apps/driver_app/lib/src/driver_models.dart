import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_offline/campusos_offline.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

enum RiderBoardingState { waiting, boarded, droppedOff, absent }

@immutable
class DriverStopInfo {
  const DriverStopInfo({
    required this.sequence,
    required this.id,
    required this.stopName,
    required this.scheduledTime,
    required this.ridersCount,
    required this.dx,
    required this.dy,
    this.reached = false,
  });

  final int sequence;
  final String id;
  final String stopName;
  final String scheduledTime;
  final int ridersCount;
  final double dx;
  final double dy;
  final bool reached;

  DriverStopInfo copyWith({bool? reached}) => DriverStopInfo(
        sequence: sequence,
        id: id,
        stopName: stopName,
        scheduledTime: scheduledTime,
        ridersCount: ridersCount,
        dx: dx,
        dy: dy,
        reached: reached ?? this.reached,
      );
}

@immutable
class DriverRiderItem {
  const DriverRiderItem({
    required this.id,
    required this.studentFirstName,
    required this.stopName,
    required this.pickupPin,
    required this.guardianFirstName,
    required this.status,
  });

  // Strict data minimization: no fee balances, no grades, no clinical notes.
  final String id;
  final String studentFirstName;
  final String stopName;
  final String pickupPin;
  final String guardianFirstName;
  final RiderBoardingState status;

  DriverRiderItem copyWith({RiderBoardingState? status}) => DriverRiderItem(
        id: id,
        studentFirstName: studentFirstName,
        stopName: stopName,
        pickupPin: pickupPin,
        guardianFirstName: guardianFirstName,
        status: status ?? this.status,
      );
}

@immutable
class DriverIncidentLog {
  const DriverIncidentLog({
    required this.id,
    required this.category,
    required this.notes,
    required this.timestampLabel,
  });

  final String id;
  final String category;
  final String notes;
  final String timestampLabel;
}

@immutable
class DriverPortalState {
  const DriverPortalState({
    required this.localeCode,
    required this.driverName,
    required this.schoolName,
    required this.routeTitle,
    required this.busLabel,
    required this.vehicleReg,
    required this.permitExpiry,
    required this.shiftMode,
    required this.busProgress,
    required this.precheckPassed,
    required this.tripActive,
    required this.tripCompleted,
    required this.gpsPingCount,
    required this.gpsUnavailable,
    required this.offlineMode,
    required this.sosArmed,
    required this.stops,
    required this.riders,
    required this.incidents,
    required this.events,
    required this.notifications,
    required this.loading,
    required this.isLiveConnected,
    this.errorMessage,
    this.connectedEmail,
  });

  final String localeCode;
  final String driverName;
  final String schoolName;
  final String routeTitle;
  final String busLabel;
  final String vehicleReg;
  final String permitExpiry;
  final String shiftMode; // 'pickup' | 'drop'
  final double busProgress;
  final bool precheckPassed;
  final bool tripActive;
  final bool tripCompleted;
  final int gpsPingCount;
  final bool gpsUnavailable;
  final bool offlineMode;
  final bool sosArmed;
  final List<DriverStopInfo> stops;
  final List<DriverRiderItem> riders;
  final List<DriverIncidentLog> incidents;
  final List<SchoolOneEventItem> events;
  final List<SchoolOneNotificationItem> notifications;
  final bool loading;
  final bool isLiveConnected;
  final String? errorMessage;
  final String? connectedEmail;

  int get boardedCount =>
      riders.where((r) => r.status == RiderBoardingState.boarded).length;

  int get droppedCount =>
      riders.where((r) => r.status == RiderBoardingState.droppedOff).length;

  int get unreadCount => notifications.where((n) => n.unread).length;

  List<SchoolOneBusStop> get mapStops => stops
      .map(
        (s) => SchoolOneBusStop(
          id: s.id,
          name: s.stopName,
          time: s.scheduledTime,
          dx: s.dx,
          dy: s.dy,
        ),
      )
      .toList(growable: false);

  static const kbArticles = <SchoolOneKbArticle>[
    SchoolOneKbArticle(
      id: 'dkb-1',
      category: 'Safety Gate',
      title: 'Pre-trip safety check before moving',
      body: 'Confirm brakes, first-aid kit, CCTV, permit, and fire extinguisher to unlock Start Morning Trip.',
    ),
    SchoolOneKbArticle(
      id: 'dkb-2',
      category: 'Boarding & PIN',
      title: 'Verifying guardian pickup PINs',
      body: 'Always match the 4-digit guardian PIN before marking a rider boarded or dropped off. No fee or grade data is shown here.',
    ),
    SchoolOneKbArticle(
      id: 'dkb-3',
      category: 'Dead-Zone Mode',
      title: 'GPS & boarding pings without signal',
      body: 'Pings queue locally with monotonic IDs and sync automatically once cellular service returns.',
    ),
  ];

  DriverPortalState copyWith({
    String? localeCode,
    String? routeTitle,
    String? shiftMode,
    double? busProgress,
    bool? precheckPassed,
    bool? tripActive,
    bool? tripCompleted,
    int? gpsPingCount,
    bool? gpsUnavailable,
    bool? offlineMode,
    bool? sosArmed,
    List<DriverStopInfo>? stops,
    List<DriverRiderItem>? riders,
    List<DriverIncidentLog>? incidents,
    List<SchoolOneNotificationItem>? notifications,
    bool? loading,
    bool? isLiveConnected,
    String? errorMessage,
    bool clearError = false,
    String? connectedEmail,
  }) {
    return DriverPortalState(
      localeCode: localeCode ?? this.localeCode,
      driverName: driverName,
      schoolName: schoolName,
      routeTitle: routeTitle ?? this.routeTitle,
      busLabel: busLabel,
      vehicleReg: vehicleReg,
      permitExpiry: permitExpiry,
      shiftMode: shiftMode ?? this.shiftMode,
      busProgress: busProgress ?? this.busProgress,
      precheckPassed: precheckPassed ?? this.precheckPassed,
      tripActive: tripActive ?? this.tripActive,
      tripCompleted: tripCompleted ?? this.tripCompleted,
      gpsPingCount: gpsPingCount ?? this.gpsPingCount,
      gpsUnavailable: gpsUnavailable ?? this.gpsUnavailable,
      offlineMode: offlineMode ?? this.offlineMode,
      sosArmed: sosArmed ?? this.sosArmed,
      stops: stops ?? this.stops,
      riders: riders ?? this.riders,
      incidents: incidents ?? this.incidents,
      events: events,
      notifications: notifications ?? this.notifications,
      loading: loading ?? this.loading,
      isLiveConnected: isLiveConnected ?? this.isLiveConnected,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      connectedEmail: connectedEmail ?? this.connectedEmail,
    );
  }

  factory DriverPortalState.initial() => const DriverPortalState(
        localeCode: 'en',
        driverName: 'Suresh Babu',
        schoolName: 'Sunrise Public School',
        routeTitle: 'Route 4 · Karimnagar South',
        busLabel: 'Bus 12',
        vehicleReg: 'TS-02-UB-2026',
        permitExpiry: 'Valid until 31 Dec 2027',
        shiftMode: 'pickup',
        busProgress: 0.16,
        precheckPassed: false,
        tripActive: false,
        tripCompleted: false,
        gpsPingCount: 0,
        gpsUnavailable: false,
        offlineMode: false,
        sosArmed: false,
        loading: false,
        isLiveConnected: false,
        stops: [
          DriverStopInfo(
            sequence: 1,
            id: 'st-1',
            stopName: 'Vidyanagar Gate 2',
            scheduledTime: '07:40 AM',
            ridersCount: 2,
            dx: 0.16,
            dy: 0.72,
          ),
          DriverStopInfo(
            sequence: 2,
            id: 'st-2',
            stopName: 'Kaman Chowk Circle',
            scheduledTime: '07:52 AM',
            ridersCount: 1,
            dx: 0.48,
            dy: 0.46,
          ),
          DriverStopInfo(
            sequence: 3,
            id: 'st-3',
            stopName: 'Green Valley Campus Gate',
            scheduledTime: '08:10 AM',
            ridersCount: 3,
            dx: 0.84,
            dy: 0.28,
          ),
        ],
        riders: [
          DriverRiderItem(
            id: 'r-1',
            studentFirstName: 'Aarav',
            stopName: 'Vidyanagar Gate 2',
            pickupPin: '4821',
            guardianFirstName: 'Ramesh',
            status: RiderBoardingState.waiting,
          ),
          DriverRiderItem(
            id: 'r-2',
            studentFirstName: 'Anvi',
            stopName: 'Vidyanagar Gate 2',
            pickupPin: '4821',
            guardianFirstName: 'Ramesh',
            status: RiderBoardingState.waiting,
          ),
          DriverRiderItem(
            id: 'r-3',
            studentFirstName: 'Diya',
            stopName: 'Kaman Chowk Circle',
            pickupPin: '9104',
            guardianFirstName: 'Suresh',
            status: RiderBoardingState.waiting,
          ),
        ],
        incidents: [],
        events: [
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '21',
            weekdayShort: 'Mon',
            title: 'Monthly Fleet Safety Drill',
            timeLabel: '03:00 PM',
            venue: 'Bus Bay 2',
          ),
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '29',
            weekdayShort: 'Tue',
            title: 'Annual Sports Day Early Drop',
            timeLabel: '01:30 PM',
            venue: 'Campus Gate',
          ),
        ],
        notifications: [
          SchoolOneNotificationItem(
            id: 'dn-1',
            title: 'Pre-trip safety check required',
            body: 'Complete safety checklist to unlock Start Morning Trip.',
            timeLabel: 'Just now',
            icon: Icons.verified_user_outlined,
            unread: true,
            targetScreen: 'transport',
          ),
          SchoolOneNotificationItem(
            id: 'dn-2',
            title: 'Weather clear along Route 4',
            body: 'Normal traffic expected near Kaman Chowk Circle.',
            timeLabel: '30m ago',
            icon: Icons.traffic_outlined,
            unread: false,
            targetScreen: 'transport',
          ),
        ],
      );
}

CampusOsMobileRepository _defaultDriverRepo() {
  final vault = MemoryTokenVault();
  final dio = createCampusOsDio(
    config: const CampusOsApiConfig(
      baseUrl: 'http://10.0.2.2:4000/api/v1',
      appRole: CampusOsAppRole.driver,
    ),
    tokenVault: vault,
  );
  return CampusOsMobileRepository(dio: dio, tokenVault: vault);
}

class DriverController extends StateNotifier<DriverPortalState> {
  DriverController({
    OfflineSyncEngine? syncEngine,
    CampusOsMobileRepository? repository,
  })  : _syncEngine = syncEngine ?? OfflineSyncEngine(MemoryDurableQueueStore()),
        _repository = repository ?? _defaultDriverRepo(),
        super(DriverPortalState.initial());

  final OfflineSyncEngine _syncEngine;
  final CampusOsMobileRepository _repository;

  void setLocale(String localeCode) => state = state.copyWith(localeCode: localeCode);

  void setShiftMode(String mode) => state = state.copyWith(shiftMode: mode);

  void togglePrecheck(bool checked) => state = state.copyWith(precheckPassed: checked);

  void toggleGpsUnavailable(bool unavailable) => state = state.copyWith(gpsUnavailable: unavailable);

  void toggleOfflineMode(bool offline) => state = state.copyWith(offlineMode: offline);

  void markAllNotificationsRead() {
    state = state.copyWith(
      notifications: state.notifications.map((n) => n.copyWith(unread: false)).toList(growable: false),
    );
  }

  void markNotificationRead(String id) {
    state = state.copyWith(
      notifications: state.notifications
          .map((n) => n.id == id ? n.copyWith(unread: false) : n)
          .toList(growable: false),
    );
  }

  String _activeRouteId = 'route-4';

  Future<void> startMorningTrip() async {
    if (!state.precheckPassed) return;
    state = state.copyWith(tripActive: true, tripCompleted: false);
    if (state.isLiveConnected) {
      try {
        final started = await _repository.startDriverTrip(
          routeId: _activeRouteId,
          tripDate: DateTime.now().toIso8601String().substring(0, 10),
          precheckPassed: state.precheckPassed,
        );
        final tripId = started['id']?.toString() ?? (started['trip'] as Map<String, dynamic>?)?['id']?.toString();
        if (tripId != null && tripId.isNotEmpty) _activeTripId = tripId;
      } catch (e) {
        state = state.copyWith(errorMessage: 'Start trip sync pending: $e');
      }
    }
  }

  void moveToNextStop() {
    final nextIdx = state.stops.indexWhere((s) => !s.reached);
    if (nextIdx == -1) return;
    final updatedStops = [
      for (var i = 0; i < state.stops.length; i++)
        i == nextIdx ? state.stops[i].copyWith(reached: true) : state.stops[i],
    ];
    final reachedCount = updatedStops.where((s) => s.reached).length;
    state = state.copyWith(
      stops: updatedStops,
      busProgress: (reachedCount / updatedStops.length).clamp(0.0, 1.0),
    );
  }

  Future<void> queueGpsTelemetryPing() async {
    final nextCount = state.gpsPingCount + 1;
    await _syncEngine.enqueue(
      OfflineQueueItem(
        clientOperationId: 'gps-ping-$nextCount',
        entityType: 'transport_gps',
        tenantScopeId: 'route-4',
        payload: {'etaMinutes': 11, 'speedKmh': 34, 'seq': nextCount},
        createdAtUtc: DateTime.now().toUtc(),
      ),
    );
    if (state.isLiveConnected) {
      try {
        await _repository.recordDriverGps(
          tripId: _activeTripId,
          latMicrodeg: 17385000 + nextCount * 150,
          lngMicrodeg: 78486700 + nextCount * 120,
          speedKmh: 34,
          headingDeg: 90,
        );
      } catch (_) {}
    }
    state = state.copyWith(gpsPingCount: nextCount);
  }

  void markStopReached(int sequence) {
    final updatedStops = state.stops
        .map((s) => s.sequence == sequence ? s.copyWith(reached: !s.reached) : s)
        .toList(growable: false);
    final reachedCount = updatedStops.where((s) => s.reached).length;
    state = state.copyWith(
      stops: updatedStops,
      busProgress: (reachedCount / updatedStops.length).clamp(0.1, 1.0),
    );
  }

  String _activeTripId = 'trip-route-4';

  Future<void> verifyRider(
    String riderId, {
    RiderBoardingState target = RiderBoardingState.boarded,
  }) async {
    final updated = state.riders
        .map((r) => r.id == riderId ? r.copyWith(status: target) : r)
        .toList(growable: false);
    state = state.copyWith(riders: updated);
    if (state.isLiveConnected) {
      try {
        await _repository.recordDriverBoarding(
          tripId: _activeTripId,
          studentId: riderId,
          eventType: target == RiderBoardingState.droppedOff ? 'dropped' : 'boarded',
          verificationMethod: 'guardian_registry',
          clientOperationId: 'brd-$riderId-${DateTime.now().millisecondsSinceEpoch}',
        );
      } catch (_) {}
    }
  }

  Future<void> toggleSosAlert() async {
    final armed = !state.sosArmed;
    state = state.copyWith(sosArmed: armed);
    if (armed && state.isLiveConnected) {
      try {
        await _repository.triggerTransportSos(
          tripId: _activeTripId,
          description: 'Driver emergency SOS triggered from ${state.routeTitle}',
        );
      } catch (_) {}
    }
  }

  void logIncident(String category, String notes) {
    state = state.copyWith(
      incidents: [
        DriverIncidentLog(
          id: 'inc-${state.incidents.length + 1}',
          category: category,
          notes: notes,
          timestampLabel: 'Just now',
        ),
        ...state.incidents,
      ],
    );
  }

  Future<void> finishTripReconciliation() async {
    if (state.isLiveConnected) {
      try {
        await _repository.completeDriverTrip(_activeTripId);
      } catch (_) {}
    }
    state = state.copyWith(tripActive: false, tripCompleted: true);
  }

  String aiAnswer(String q) {
    final s = q.toLowerCase();
    if (s.contains('stop') || s.contains('next')) {
      final next = state.stops.firstWhere((st) => !st.reached, orElse: () => state.stops.last);
      return 'Next stop: ${next.stopName} (${next.scheduledTime}) · ${next.ridersCount} riders assigned.';
    }
    if (s.contains('board') || s.contains('rider')) {
      return '${state.boardedCount}/${state.riders.length} riders boarded, ${state.droppedCount} dropped off.';
    }
    if (s.contains('pre') || s.contains('safe')) {
      return state.precheckPassed
          ? 'Pre-trip safety check is completed. Ready to run Route 4.'
          : 'Complete the pre-trip safety check inside Transport to unlock Start Morning Trip.';
    }
    return 'Ask about "next stop", "riders", or "safety check". (Strict privacy: no academic or fee records accessible.)';
  }

  Future<void> signInAndSync(String email, String password) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      await _repository.login(email: email.trim(), password: password);
      final overview = await _repository.fetchTransportOverview();
      final rawRoutes = (overview['routes'] as List<dynamic>?) ?? const [];
      final rawTrips = (overview['trips'] as List<dynamic>?) ?? const [];
      final rawStops = (overview['stops'] as List<dynamic>?) ?? const [];
      final rawAssignments = (overview['assignments'] as List<dynamic>?) ?? const [];
      if (rawRoutes.isNotEmpty) {
        final rId = (rawRoutes.first as Map<String, dynamic>)['id']?.toString();
        if (rId != null && rId.isNotEmpty) _activeRouteId = rId;
      }
      if (rawTrips.isNotEmpty) {
        final tId = (rawTrips.first as Map<String, dynamic>)['id']?.toString();
        if (tId != null && tId.isNotEmpty) _activeTripId = tId;
      }
      final routeTitle = rawRoutes.isNotEmpty
          ? ((rawRoutes.first as Map<String, dynamic>)['name']?.toString() ?? state.routeTitle)
          : state.routeTitle;
      final liveStops = rawStops.isEmpty
          ? state.stops
          : rawStops.take(8).toList().asMap().entries.map((entry) {
              final i = entry.key;
              final st = entry.value as Map<String, dynamic>;
              return DriverStopInfo(
                sequence: (st['stopOrder'] as num?)?.toInt() ?? (i + 1),
                id: st['id']?.toString() ?? 'stop-$i',
                stopName: st['name']?.toString() ?? 'Stop ${i + 1}',
                scheduledTime: st['scheduledTime']?.toString() ?? '07:30',
                ridersCount: rawAssignments.where((a) => (a as Map<String, dynamic>)['stopId'] == st['id']).length,
                dx: (0.14 + i * 0.14).clamp(0.1, 0.9),
                dy: (0.72 - i * 0.1).clamp(0.15, 0.8),
              );
            }).toList(growable: false);
      state = state.copyWith(
        loading: false,
        isLiveConnected: true,
        connectedEmail: email.trim(),
        routeTitle: routeTitle,
        stops: liveStops,
      );
    } catch (e) {
      state = state.copyWith(
        loading: false,
        errorMessage: 'API sign-in failed: $e. Check connection and retry.',
      );
    }
  }

  Future<void> signOut() async {
    await _repository.logout();
    await _syncEngine.wipeOnLogoutOrRevocation();
    state = state.copyWith(isLiveConnected: false, gpsPingCount: 0, clearError: true);
  }
}

final driverControllerProvider =
    StateNotifierProvider<DriverController, DriverPortalState>(
  (ref) => DriverController(),
);
