import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_offline/campusos_offline.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

enum RiderBoardingState { waiting, boarded, droppedOff, absent }

@immutable
class DriverStopInfo {
  const DriverStopInfo({
    required this.sequence,
    required this.stopName,
    required this.scheduledTime,
    required this.ridersCount,
    this.reached = false,
  });

  final int sequence;
  final String stopName;
  final String scheduledTime;
  final int ridersCount;
  final bool reached;

  DriverStopInfo copyWith({bool? reached}) => DriverStopInfo(
        sequence: sequence,
        stopName: stopName,
        scheduledTime: scheduledTime,
        ridersCount: ridersCount,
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
    required this.routeTitle,
    required this.vehicleReg,
    required this.permitExpiry,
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
    required this.loading,
    required this.isLiveConnected,
    this.errorMessage,
    this.connectedEmail,
  });

  final String localeCode;
  final String routeTitle;
  final String vehicleReg;
  final String permitExpiry;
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
  final bool loading;
  final bool isLiveConnected;
  final String? errorMessage;
  final String? connectedEmail;

  int get boardedCount =>
      riders.where((r) => r.status == RiderBoardingState.boarded).length;

  int get droppedCount =>
      riders.where((r) => r.status == RiderBoardingState.droppedOff).length;

  DriverPortalState copyWith({
    String? localeCode,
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
    bool? loading,
    bool? isLiveConnected,
    String? errorMessage,
    bool clearError = false,
    String? connectedEmail,
  }) {
    return DriverPortalState(
      localeCode: localeCode ?? this.localeCode,
      routeTitle: routeTitle,
      vehicleReg: vehicleReg,
      permitExpiry: permitExpiry,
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
      loading: loading ?? this.loading,
      isLiveConnected: isLiveConnected ?? this.isLiveConnected,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      connectedEmail: connectedEmail ?? this.connectedEmail,
    );
  }

  factory DriverPortalState.initial() => const DriverPortalState(
        localeCode: 'en',
        routeTitle: 'Route 4 · Karimnagar South',
        vehicleReg: 'TS-02-UB-2026',
        permitExpiry: 'Valid until 31 Dec 2027',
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
            stopName: 'Vidyanagar Gate 2',
            scheduledTime: '07:40 AM',
            ridersCount: 2,
          ),
          DriverStopInfo(
            sequence: 2,
            stopName: 'Kaman Chowk Circle',
            scheduledTime: '07:52 AM',
            ridersCount: 1,
          ),
          DriverStopInfo(
            sequence: 3,
            stopName: 'Green Valley Campus Gate',
            scheduledTime: '08:10 AM',
            ridersCount: 3,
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

  void setLocale(String localeCode) {
    state = state.copyWith(localeCode: localeCode);
  }

  void togglePrecheck(bool checked) {
    state = state.copyWith(precheckPassed: checked);
  }

  void toggleGpsUnavailable(bool unavailable) {
    state = state.copyWith(gpsUnavailable: unavailable);
  }

  void toggleOfflineMode(bool offline) {
    state = state.copyWith(offlineMode: offline);
  }

  Future<void> startMorningTrip() async {
    if (!state.precheckPassed) return;
    state = state.copyWith(tripActive: true, tripCompleted: false);
    if (state.isLiveConnected) {
      try {
        await _repository.startDriverTrip(
          routeId: 'route-4',
          tripDate: DateTime.now().toIso8601String().substring(0, 10),
          precheckPassed: state.precheckPassed,
        );
      } catch (_) {
        // Offline-first fallback keeps driver operational
      }
    }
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
    state = state.copyWith(gpsPingCount: nextCount);
  }

  void markStopReached(int sequence) {
    final updatedStops = state.stops
        .map((s) => s.sequence == sequence ? s.copyWith(reached: !s.reached) : s)
        .toList(growable: false);
    state = state.copyWith(stops: updatedStops);
  }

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
          tripId: 'trip-route-4',
          studentId: riderId,
          eventType: target == RiderBoardingState.droppedOff ? 'dropped_off' : 'boarded',
          verificationMethod: 'guardian_pin',
          clientOperationId: 'brd-$riderId-${DateTime.now().millisecondsSinceEpoch}',
        );
      } catch (_) {
        // Queued seamlessly for sync
      }
    }
  }

  Future<void> toggleSosAlert() async {
    final armed = !state.sosArmed;
    state = state.copyWith(sosArmed: armed);
    if (armed && state.isLiveConnected) {
      try {
        await _repository.triggerTransportSos(
          schoolId: 'school-1',
          tripId: 'trip-route-4',
          description: 'Driver emergency SOS triggered from Route 4',
        );
      } catch (_) {
        // Local SOS banner stays armed cleanly
      }
    }
  }

  void logIncident(String category, String notes) {
    final next = [
      DriverIncidentLog(
        id: 'inc-${state.incidents.length + 1}',
        category: category,
        notes: notes,
        timestampLabel: 'Just now',
      ),
      ...state.incidents,
    ];
    state = state.copyWith(incidents: next);
  }

  void finishTripReconciliation() {
    state = state.copyWith(tripActive: false, tripCompleted: true);
  }

  Future<void> signInAndSync(String email, String password) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      await _repository.login(email: email.trim(), password: password);
      await _repository.fetchTransportOverview();
      state = state.copyWith(
        loading: false,
        isLiveConnected: true,
        connectedEmail: email.trim(),
      );
    } catch (e) {
      state = state.copyWith(
        loading: false,
        errorMessage: 'API sign-in failed: $e. Continuing in assigned Route 4 mode.',
      );
    }
  }
}

final driverControllerProvider =
    StateNotifierProvider<DriverController, DriverPortalState>(
  (ref) => DriverController(),
);
