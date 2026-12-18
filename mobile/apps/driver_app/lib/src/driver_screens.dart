import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';

import 'driver_models.dart';

class DriverTripTab extends StatelessWidget {
  const DriverTripTab({
    super.key,
    required this.state,
    required this.strings,
    required this.onTogglePrecheck,
    required this.onStartTrip,
    required this.onQueueGpsPing,
    required this.onToggleStop,
    required this.onFinishReconciliation,
  });

  final DriverPortalState state;
  final CampusOsStrings strings;
  final ValueChanged<bool> onTogglePrecheck;
  final VoidCallback onStartTrip;
  final VoidCallback onQueueGpsPing;
  final ValueChanged<int> onToggleStop;
  final VoidCallback onFinishReconciliation;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        CampusOsHeroCard(
          title: state.tripActive
              ? 'Trip In Progress · Route 4'
              : state.tripCompleted
                  ? 'Morning Trip Completed · Reconciled'
                  : state.routeTitle,
          subtitle: '${state.vehicleReg} · ${state.permitExpiry}',
          trailingChip: CampusOsStatusBadge(
            label: state.tripActive
                ? 'Active'
                : state.precheckPassed
                    ? 'Ready'
                    : 'Safety Lock',
            tone: state.tripActive
                ? CampusOsBadgeTone.success
                : state.precheckPassed
                    ? CampusOsBadgeTone.neutral
                    : CampusOsBadgeTone.warning,
          ),
        ),
        if (state.gpsUnavailable) ...[
          const SizedBox(height: 12),
          const Card(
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
        ],
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: state.precheckPassed,
                  onChanged: (v) => onTogglePrecheck(v ?? false),
                  title: Text(strings.precheckLabel),
                  subtitle: const Text('Brakes, First-Aid kit, CCTV, Permit & Fire Extinguisher'),
                ),
                const SizedBox(height: 8),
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
                const SizedBox(height: 10),
                OutlinedButton.icon(
                  onPressed: onQueueGpsPing,
                  icon: const Icon(Icons.location_searching),
                  label: Text('Queue GPS Telemetry Ping (${state.gpsPingCount})'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        const CampusOsSectionHeader(
          title: 'Ordered Route Stops',
          subtitle: 'Assigned stops only · Minimal rider PII.',
        ),
        const SizedBox(height: 8),
        ...state.stops.map(
          (stop) => Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Card(
              child: ListTile(
                onTap: () => onToggleStop(stop.sequence),
                leading: CircleAvatar(
                  backgroundColor:
                      stop.reached ? CampusOsColors.successBg : CampusOsColors.brand100,
                  child: Text(
                    '${stop.sequence}',
                    style: TextStyle(
                      color: stop.reached ? CampusOsColors.successText : CampusOsColors.brand700,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
                title: Text(stop.stopName),
                subtitle: Text('${stop.scheduledTime} · ${stop.ridersCount} riders assigned'),
                trailing: CampusOsStatusBadge(
                  label: stop.reached ? 'Reached' : 'Upcoming',
                  tone: stop.reached ? CampusOsBadgeTone.success : CampusOsBadgeTone.neutral,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class DriverStudentsTab extends StatelessWidget {
  const DriverStudentsTab({
    super.key,
    required this.state,
    required this.onVerifyRider,
    required this.onDropoffRider,
  });

  final DriverPortalState state;
  final ValueChanged<String> onVerifyRider;
  final ValueChanged<String> onDropoffRider;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Expanded(
              child: CampusOsKpiCard(
                title: 'Riders Boarded',
                value: '${state.boardedCount}/${state.riders.length}',
                semanticsLabel: '${state.boardedCount} students boarded',
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: CampusOsKpiCard(
                title: 'Dropped Off',
                value: '${state.droppedCount}/${state.riders.length}',
                semanticsLabel: '${state.droppedCount} students dropped off safely',
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        const CampusOsSectionHeader(
          title: 'Pickup & Dropoff Verification (Route 4)',
          subtitle: 'Guardian PIN + Photo/QR gate · No academic or fee data exposed.',
        ),
        const SizedBox(height: 8),
        ...state.riders.map((r) {
          final (statusLabel, tone) = switch (r.status) {
            RiderBoardingState.waiting => ('Waiting', CampusOsBadgeTone.neutral),
            RiderBoardingState.boarded => ('Boarded', CampusOsBadgeTone.success),
            RiderBoardingState.droppedOff => ('Dropped', CampusOsBadgeTone.success),
            RiderBoardingState.absent => ('Absent', CampusOsBadgeTone.warning),
          };
          return Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          r.studentFirstName,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        CampusOsStatusBadge(label: statusLabel, tone: tone),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text('Stop: ${r.stopName} · Guardian: ${r.guardianFirstName} (PIN ${r.pickupPin})'),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        FilledButton(
                          onPressed: r.status == RiderBoardingState.waiting
                              ? () => onVerifyRider(r.id)
                              : null,
                          child: const Text('Verify'),
                        ),
                        const SizedBox(width: 8),
                        if (r.status == RiderBoardingState.boarded)
                          OutlinedButton(
                            onPressed: () => onDropoffRider(r.id),
                            child: const Text('Confirm Dropoff'),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
      ],
    );
  }
}

class DriverAlertsTab extends StatelessWidget {
  const DriverAlertsTab({
    super.key,
    required this.state,
    required this.onToggleSos,
    required this.onOpenIncidentDialog,
  });

  final DriverPortalState state;
  final VoidCallback onToggleSos;
  final VoidCallback onOpenIncidentDialog;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          color: state.sosArmed ? CampusOsColors.dangerBg : CampusOsColors.surface,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Emergency SOS Dispatch',
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        color: state.sosArmed ? CampusOsColors.dangerText : CampusOsColors.textPrimary,
                      ),
                ),
                const SizedBox(height: 6),
                Text(
                  state.sosArmed
                      ? 'SOS signal armed and dispatched to Transport Control Desk & School Principal.'
                      : 'Triggers immediate fleet GPS beacon alert to Transport Desk & Guardians.',
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: Semantics(
                    container: true,
                    excludeSemantics: true,
                    button: true,
                    label: 'Trigger SOS Emergency Alert',
                    child: FilledButton.icon(
                      style: FilledButton.styleFrom(
                        backgroundColor: CampusOsColors.danger,
                      ),
                      onPressed: onToggleSos,
                      icon: const Icon(Icons.sos),
                      label: Text(
                        state.sosArmed
                            ? 'SOS Alert Armed (Tap to Clear)'
                            : 'Trigger SOS Alert',
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        CampusOsSectionHeader(
          title: 'Route Incidents & Traffic Delay Logs',
          trailing: TextButton(
            onPressed: onOpenIncidentDialog,
            child: const Text('Report Delay'),
          ),
        ),
        const SizedBox(height: 8),
        if (state.incidents.isEmpty)
          const CampusOsEmptyState(
            title: 'No incidents reported on this trip',
            description: 'Tap Report Delay above to notify transport dispatch & parents.',
          )
        else
          ...state.incidents.map(
            (i) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Card(
                child: ListTile(
                  title: Text(i.category),
                  subtitle: Text(i.notes),
                  trailing: CampusOsStatusBadge(
                    label: i.timestampLabel,
                    tone: CampusOsBadgeTone.warning,
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class DriverProfileTab extends StatelessWidget {
  const DriverProfileTab({
    super.key,
    required this.state,
    required this.strings,
    required this.onLocaleChange,
    required this.onToggleGps,
    required this.onToggleOffline,
    required this.onOpenSignIn,
  });

  final DriverPortalState state;
  final CampusOsStrings strings;
  final ValueChanged<String> onLocaleChange;
  final ValueChanged<bool> onToggleGps;
  final ValueChanged<bool> onToggleOffline;
  final VoidCallback onOpenSignIn;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Assigned Fleet & Route Isolation', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 6),
                Text('${state.routeTitle} · Vehicle: ${state.vehicleReg}'),
                Text('Permit & Fitness: ${state.permitExpiry}'),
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
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Language / భాష / भाषा', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  children: [
                    ChoiceChip(
                      label: const Text('English'),
                      selected: state.localeCode == 'en',
                      onSelected: (_) => onLocaleChange('en'),
                    ),
                    ChoiceChip(
                      label: const Text('తెలుగు'),
                      selected: state.localeCode == 'te',
                      onSelected: (_) => onLocaleChange('te'),
                    ),
                    ChoiceChip(
                      label: const Text('हिन्दी'),
                      selected: state.localeCode == 'hi',
                      onSelected: (_) => onLocaleChange('hi'),
                    ),
                  ],
                ),
                const Divider(),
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
        ),
      ],
    );
  }
}
