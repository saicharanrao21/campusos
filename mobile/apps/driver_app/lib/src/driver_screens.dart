import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';

import 'driver_models.dart';

const driverQuickTiles = <SchoolOneQuickTile>[
  SchoolOneQuickTile(id: 'profile', label: 'Profile', subtitle: 'Permit & bus', icon: Icons.person_outline, tone: SchoolOneTone.lavender),
  SchoolOneQuickTile(id: 'calendar', label: 'Events', subtitle: 'Safety drills', icon: Icons.event_outlined, tone: SchoolOneTone.peach),
  SchoolOneQuickTile(id: 'transport', label: 'Transport', subtitle: 'Live trip map', icon: Icons.directions_bus_outlined, tone: SchoolOneTone.blue),
  SchoolOneQuickTile(id: 'kb', label: 'Knowledge Base', subtitle: 'Route guides', icon: Icons.help_outline, tone: SchoolOneTone.mint),
  SchoolOneQuickTile(id: 'ai', label: 'AI Assistant', subtitle: 'Route helper', icon: Icons.auto_awesome_outlined, tone: SchoolOneTone.purple),
];

class DriverDashboardBody extends StatelessWidget {
  const DriverDashboardBody({
    super.key,
    required this.state,
    required this.onTapTile,
    required this.onOpenShift,
    required this.onViewAllEvents,
    required this.onOpenDrawer,
  });

  final DriverPortalState state;
  final ValueChanged<String> onTapTile;
  final ValueChanged<String> onOpenShift;
  final VoidCallback onViewAllEvents;
  final VoidCallback onOpenDrawer;

  @override
  Widget build(BuildContext context) {
    final pct = (state.busProgress * 100).round();
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 16, 14, 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SchoolOneSectionHead(
            title: 'Quick Access',
            actionLabel: 'View All',
            onAction: onOpenDrawer,
          ),
          const SizedBox(height: 8),
          SchoolOneQuickGrid(
            tiles: driverQuickTiles,
            onTapTile: (t) => onTapTile(t.id),
          ),
          const SizedBox(height: 16),
          const SchoolOneSubSectionLabel('My route'),
          SchoolOneStatGrid(
            items: [
              SchoolOneStatItem(
                label: 'Assigned Bus',
                value: state.busLabel,
                icon: Icons.directions_bus_outlined,
                color: SchoolOneColors.blue,
                bgColor: SchoolOneColors.blueSoft,
              ),
              SchoolOneStatItem(
                label: 'Route Stops',
                value: '${state.stops.length}',
                icon: Icons.location_on_outlined,
                color: SchoolOneColors.brand,
                bgColor: SchoolOneColors.brandSoft,
              ),
              SchoolOneStatItem(
                label: 'Riders Boarded',
                value: '${state.boardedCount}/${state.riders.length}',
                icon: Icons.how_to_reg_outlined,
                color: SchoolOneColors.green,
                bgColor: SchoolOneColors.greenSoft,
              ),
              SchoolOneStatItem(
                label: 'GPS Pings',
                value: '${state.gpsPingCount}',
                icon: Icons.gps_fixed_outlined,
                color: SchoolOneColors.amberText,
                bgColor: SchoolOneColors.amberSoft,
              ),
            ],
          ),
          const SchoolOneSubSectionLabel('Today\'s trips'),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Morning pickup', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                      SchoolOneBadge(
                        label: state.tripActive ? 'In progress' : state.precheckPassed ? 'Ready' : 'Safety Lock',
                        bgColor: state.tripActive ? SchoolOneColors.greenSoft : SchoolOneColors.amberSoft,
                        fgColor: state.tripActive ? SchoolOneColors.greenText : SchoolOneColors.amberText,
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text('${state.routeTitle} · $pct% progress', style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                  const SizedBox(height: 8),
                  SchoolOneProgressBar(value: state.busProgress),
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: () => onOpenShift('pickup'),
                      child: const Text('Open morning trip'),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 10),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Afternoon drop', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                      SchoolOneBadge.info('Scheduled'),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text('${state.riders.length} riders · Guardian PIN required', style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton(
                      onPressed: () => onOpenShift('drop'),
                      child: const Text('Open afternoon drop'),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          SchoolOneSectionHead(
            title: 'Upcoming Events',
            actionLabel: 'View Calendar',
            onAction: onViewAllEvents,
          ),
          const SizedBox(height: 8),
          SchoolOneEventsCard(events: state.events, onViewAll: onViewAllEvents),
        ],
      ),
    );
  }
}

class DriverTransportScreen extends StatelessWidget {
  const DriverTransportScreen({
    super.key,
    required this.state,
    required this.strings,
    required this.onShiftChanged,
    required this.onTogglePrecheck,
    required this.onStartTrip,
    required this.onMoveNextStop,
    required this.onQueueGpsPing,
    required this.onToggleStop,
    required this.onVerifyRider,
    required this.onDropoffRider,
    required this.onFinishReconciliation,
    required this.onToggleSos,
    required this.onOpenIncidentDialog,
  });

  final DriverPortalState state;
  final CampusOsStrings strings;
  final ValueChanged<String> onShiftChanged;
  final ValueChanged<bool> onTogglePrecheck;
  final VoidCallback onStartTrip;
  final VoidCallback onMoveNextStop;
  final VoidCallback onQueueGpsPing;
  final ValueChanged<int> onToggleStop;
  final ValueChanged<String> onVerifyRider;
  final ValueChanged<String> onDropoffRider;
  final VoidCallback onFinishReconciliation;
  final VoidCallback onToggleSos;
  final VoidCallback onOpenIncidentDialog;

  @override
  Widget build(BuildContext context) {
    final nextStop = state.stops.firstWhere((s) => !s.reached, orElse: () => state.stops.last);
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        SegmentedButton<String>(
          segments: const [
            ButtonSegment(value: 'pickup', label: Text('Morning pickup')),
            ButtonSegment(value: 'drop', label: Text('Afternoon drop')),
          ],
          selected: {state.shiftMode},
          onSelectionChanged: (v) => onShiftChanged(v.first),
        ),
        const SizedBox(height: 12),
        if (state.gpsUnavailable)
          const Padding(
            padding: EdgeInsets.only(bottom: 10),
            child: Card(
              color: CampusOsColors.warningBg,
              child: Padding(
                padding: EdgeInsets.all(12),
                child: Row(
                  children: [
                    Icon(Icons.gps_off, color: CampusOsColors.warningText),
                    SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'GPS Signal Unavailable · Telemetry pings queuing locally for replay.',
                        style: TextStyle(color: CampusOsColors.warningText, fontWeight: FontWeight.w700),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            state.tripActive
                                ? 'Trip In Progress · Route 4'
                                : state.tripCompleted
                                    ? 'Morning Trip Completed · Reconciled'
                                    : '${state.busLabel} · ${state.routeTitle}',
                            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                          ),
                          Text('${state.vehicleReg} · ${state.permitExpiry}', style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12)),
                        ],
                      ),
                    ),
                    SchoolOneBadge(
                      label: state.tripActive ? 'Active' : state.precheckPassed ? 'Ready' : 'Safety Lock',
                      bgColor: state.tripActive ? SchoolOneColors.greenSoft : SchoolOneColors.amberSoft,
                      fgColor: state.tripActive ? SchoolOneColors.greenText : SchoolOneColors.amberText,
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                SchoolOneBusMap(
                  busLabel: state.busLabel,
                  stops: state.mapStops,
                  progress: state.busProgress,
                  highlightStopId: nextStop.id,
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: FilledButton.tonalIcon(
                        onPressed: onMoveNextStop,
                        icon: const Icon(Icons.skip_next_rounded),
                        label: const Text('Move to next stop'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    OutlinedButton.icon(
                      onPressed: onQueueGpsPing,
                      icon: const Icon(Icons.location_searching),
                      label: Text('GPS (${state.gpsPingCount})'),
                    ),
                  ],
                ),
                const Divider(height: 20),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: state.precheckPassed,
                  onChanged: (v) => onTogglePrecheck(v ?? false),
                  title: Text(strings.precheckLabel, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: const Text('Brakes, First-Aid kit, CCTV, Permit & Fire Extinguisher'),
                ),
                Row(
                  children: [
                    Expanded(
                      child: FilledButton.icon(
                        onPressed: (!state.precheckPassed || state.tripActive) ? null : onStartTrip,
                        icon: const Icon(Icons.play_arrow),
                        label: Text(strings.startTripLabel),
                      ),
                    ),
                    if (state.tripActive) ...[
                      const SizedBox(width: 8),
                      OutlinedButton(
                        onPressed: onFinishReconciliation,
                        child: const Text('Reconcile'),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ),
        const SchoolOneSubSectionLabel('Stop-Grouped Rider Roster (Strict Minimal PII)'),
        ...state.stops.map((stop) {
          final stopRiders = state.riders.where((r) => r.stopName == stop.stopName).toList();
          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    InkWell(
                      onTap: () => onToggleStop(stop.sequence),
                      child: Row(
                        children: [
                          CircleAvatar(
                            backgroundColor: stop.reached ? SchoolOneColors.greenSoft : SchoolOneColors.brandSoft,
                            child: Text(
                              '${stop.sequence}',
                              style: TextStyle(
                                color: stop.reached ? SchoolOneColors.greenText : SchoolOneColors.brand,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(stop.stopName, style: const TextStyle(fontWeight: FontWeight.w800)),
                                Text('${stop.scheduledTime} · ${stop.ridersCount} riders', style: const TextStyle(fontSize: 12, color: SchoolOneColors.muted)),
                              ],
                            ),
                          ),
                          stop.reached ? SchoolOneBadge.success('Reached') : SchoolOneBadge.info('Upcoming'),
                        ],
                      ),
                    ),
                    if (stopRiders.isNotEmpty) const Divider(height: 18),
                    ...stopRiders.map((r) {
                      final badge = switch (r.status) {
                        RiderBoardingState.boarded => SchoolOneBadge.success('Boarded'),
                        RiderBoardingState.droppedOff => SchoolOneBadge.success('Dropped'),
                        RiderBoardingState.absent => SchoolOneBadge.warning('Absent'),
                        RiderBoardingState.waiting => SchoolOneBadge.info('Waiting'),
                      };
                      return Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(r.studentFirstName, style: const TextStyle(fontWeight: FontWeight.w700)),
                                  Text('Guardian: ${r.guardianFirstName} · PIN ${r.pickupPin}', style: const TextStyle(fontSize: 11.5, color: SchoolOneColors.muted)),
                                ],
                              ),
                            ),
                            badge,
                            const SizedBox(width: 6),
                            if (r.status == RiderBoardingState.waiting)
                              FilledButton(
                                style: FilledButton.styleFrom(
                                  minimumSize: const Size(64, 36),
                                  padding: const EdgeInsets.symmetric(horizontal: 10),
                                ),
                                onPressed: () => onVerifyRider(r.id),
                                child: const Text('Board'),
                              )
                            else if (r.status == RiderBoardingState.boarded)
                              OutlinedButton(
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(64, 36),
                                  padding: const EdgeInsets.symmetric(horizontal: 10),
                                ),
                                onPressed: () => onDropoffRider(r.id),
                                child: const Text('Drop'),
                              ),
                          ],
                        ),
                      );
                    }),
                  ],
                ),
              ),
            ),
          );
        }),
        const SchoolOneSubSectionLabel('Emergency SOS & Incidents'),
        Card(
          color: state.sosArmed ? CampusOsColors.dangerBg : SchoolOneColors.surface,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  state.sosArmed
                      ? 'SOS signal armed and dispatched to Transport Control Desk.'
                      : 'Immediate emergency dispatch to Transport Control & School Principal.',
                  style: TextStyle(color: state.sosArmed ? CampusOsColors.dangerText : SchoolOneColors.ink),
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: Semantics(
                    container: true,
                    excludeSemantics: true,
                    button: true,
                    label: 'Trigger SOS Emergency Alert',
                    child: FilledButton.icon(
                      style: FilledButton.styleFrom(backgroundColor: CampusOsColors.danger),
                      onPressed: onToggleSos,
                      icon: const Icon(Icons.sos),
                      label: Text(state.sosArmed ? 'SOS Alert Armed (Tap to Clear)' : 'Trigger SOS Alert'),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: onOpenIncidentDialog,
                  icon: const Icon(Icons.report_problem_outlined),
                  label: const Text('Report Traffic Delay / Incident'),
                ),
                if (state.incidents.isNotEmpty) ...[
                  const Divider(height: 18),
                  ...state.incidents.map(
                    (i) => ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(i.category, style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text(i.notes),
                      trailing: SchoolOneBadge.warning(i.timestampLabel),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class DriverProfileScreen extends StatelessWidget {
  const DriverProfileScreen({
    super.key,
    required this.state,
    required this.strings,
    required this.onToggleGps,
    required this.onToggleOffline,
    required this.onOpenSignIn,
  });

  final DriverPortalState state;
  final CampusOsStrings strings;
  final ValueChanged<bool> onToggleGps;
  final ValueChanged<bool> onToggleOffline;
  final VoidCallback onOpenSignIn;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    SchoolOneAvatar(name: state.driverName, size: 52),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(state.driverName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                          Text('${state.busLabel} · ${state.vehicleReg}', style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                        ],
                      ),
                    ),
                  ],
                ),
                const Divider(height: 22),
                Text('Route: ${state.routeTitle}'),
                Text('Permit & Fitness: ${state.permitExpiry}'),
                const SizedBox(height: 10),
                const SchoolOneRuleNote(text: 'Data minimization active: no student grades, fees, or clinical notes are exposed to driver devices.'),
                const SizedBox(height: 10),
                OutlinedButton.icon(
                  onPressed: onOpenSignIn,
                  icon: const Icon(Icons.login_outlined),
                  label: Text(strings.signInLabel),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Column(
            children: [
              SwitchListTile(
                title: const Text('Simulate GPS Signal Unavailable'),
                value: state.gpsUnavailable,
                onChanged: onToggleGps,
              ),
              SwitchListTile(
                title: const Text('Simulate Cellular Dead-Zone'),
                value: state.offlineMode,
                onChanged: onToggleOffline,
              ),
            ],
          ),
        ),
      ],
    );
  }
}
