import 'package:campusos_core/campusos_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

@immutable
class FeeInvoice {
  const FeeInvoice({
    required this.id,
    required this.childId,
    required this.title,
    required this.dueDate,
    required this.amountInr,
    required this.paid,
    this.receiptNumber,
    this.paymentMethod,
  });

  final String id;
  final String childId;
  final String title;
  final String dueDate;
  final int amountInr;
  final bool paid;
  final String? receiptNumber;
  final String? paymentMethod;

  FeeInvoice copyWith({
    bool? paid,
    String? receiptNumber,
    String? paymentMethod,
  }) =>
      FeeInvoice(
        id: id,
        childId: childId,
        title: title,
        dueDate: dueDate,
        amountInr: amountInr,
        paid: paid ?? this.paid,
        receiptNumber: receiptNumber ?? this.receiptNumber,
        paymentMethod: paymentMethod ?? this.paymentMethod,
      );
}

@immutable
class HomeworkItem {
  const HomeworkItem({
    required this.id,
    required this.subject,
    required this.title,
    required this.dueDate,
    required this.completed,
  });

  final String id;
  final String subject;
  final String title;
  final String dueDate;
  final bool completed;

  HomeworkItem copyWith({bool? completed}) => HomeworkItem(
        id: id,
        subject: subject,
        title: title,
        dueDate: dueDate,
        completed: completed ?? this.completed,
      );
}

@immutable
class CircularMessage {
  const CircularMessage({
    required this.id,
    required this.category,
    required this.title,
    required this.body,
    required this.sentAt,
    required this.acknowledged,
  });

  final String id;
  final String category;
  final String title;
  final String body;
  final String sentAt;
  final bool acknowledged;

  CircularMessage copyWith({bool? acknowledged}) => CircularMessage(
        id: id,
        category: category,
        title: title,
        body: body,
        sentAt: sentAt,
        acknowledged: acknowledged ?? this.acknowledged,
      );
}

@immutable
class LeaveRequestItem {
  const LeaveRequestItem({
    required this.id,
    required this.childId,
    required this.dateRange,
    required this.reason,
    required this.status,
  });

  final String id;
  final String childId;
  final String dateRange;
  final String reason;
  final String status;
}

@immutable
class ServiceRequestItem {
  const ServiceRequestItem({
    required this.id,
    required this.childId,
    required this.type,
    required this.notes,
    required this.status,
  });

  final String id;
  final String childId;
  final String type;
  final String notes;
  final String status;
}

@immutable
class ParentChildProfile {
  const ParentChildProfile({
    required this.id,
    required this.admissionNo,
    required this.name,
    required this.gradeSection,
    required this.attendancePct,
    required this.todayStatus,
    required this.busRoute,
    required this.busEtaMinutes,
    required this.busStop,
    required this.recentMarks,
    required this.timetable,
    required this.homework,
    required this.attendanceDays,
  });

  final String id;
  final String admissionNo;
  final String name;
  final String gradeSection;
  final double attendancePct;
  final String todayStatus;
  final String busRoute;
  final int busEtaMinutes;
  final String busStop;
  final List<(String subject, int score, int maxScore, String grade)> recentMarks;
  final List<(String time, String subject, String teacher)> timetable;
  final List<HomeworkItem> homework;
  final List<(String date, String status)> attendanceDays;

  ParentChildProfile copyWith({List<HomeworkItem>? homework}) => ParentChildProfile(
        id: id,
        admissionNo: admissionNo,
        name: name,
        gradeSection: gradeSection,
        attendancePct: attendancePct,
        todayStatus: todayStatus,
        busRoute: busRoute,
        busEtaMinutes: busEtaMinutes,
        busStop: busStop,
        recentMarks: recentMarks,
        timetable: timetable,
        homework: homework ?? this.homework,
        attendanceDays: attendanceDays,
      );
}

@immutable
class ParentPortalState {
  const ParentPortalState({
    required this.localeCode,
    required this.selectedChildId,
    required this.children,
    required this.invoices,
    required this.messages,
    required this.consents,
    required this.leaves,
    required this.serviceRequests,
    required this.offlineMode,
    required this.loading,
    required this.isLiveConnected,
    this.errorMessage,
    this.connectedEmail,
  });

  final String localeCode;
  final String selectedChildId;
  final List<ParentChildProfile> children;
  final List<FeeInvoice> invoices;
  final List<CircularMessage> messages;
  final Map<String, bool> consents;
  final List<LeaveRequestItem> leaves;
  final List<ServiceRequestItem> serviceRequests;
  final bool offlineMode;
  final bool loading;
  final bool isLiveConnected;
  final String? errorMessage;
  final String? connectedEmail;

  ParentChildProfile get selectedChild => children.firstWhere(
        (c) => c.id == selectedChildId,
        orElse: () => children.first,
      );

  List<FeeInvoice> get childInvoices =>
      invoices.where((i) => i.childId == selectedChild.id).toList(growable: false);

  int get pendingDueInr => childInvoices
      .where((i) => !i.paid)
      .fold<int>(0, (sum, i) => sum + i.amountInr);

  int get unacknowledgedCount =>
      messages.where((m) => !m.acknowledged).length;

  ParentPortalState copyWith({
    String? localeCode,
    String? selectedChildId,
    List<ParentChildProfile>? children,
    List<FeeInvoice>? invoices,
    List<CircularMessage>? messages,
    Map<String, bool>? consents,
    List<LeaveRequestItem>? leaves,
    List<ServiceRequestItem>? serviceRequests,
    bool? offlineMode,
    bool? loading,
    bool? isLiveConnected,
    String? errorMessage,
    bool clearError = false,
    String? connectedEmail,
  }) {
    return ParentPortalState(
      localeCode: localeCode ?? this.localeCode,
      selectedChildId: selectedChildId ?? this.selectedChildId,
      children: children ?? this.children,
      invoices: invoices ?? this.invoices,
      messages: messages ?? this.messages,
      consents: consents ?? this.consents,
      leaves: leaves ?? this.leaves,
      serviceRequests: serviceRequests ?? this.serviceRequests,
      offlineMode: offlineMode ?? this.offlineMode,
      loading: loading ?? this.loading,
      isLiveConnected: isLiveConnected ?? this.isLiveConnected,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      connectedEmail: connectedEmail ?? this.connectedEmail,
    );
  }

  factory ParentPortalState.initial() => const ParentPortalState(
        localeCode: 'en',
        selectedChildId: 'aarav',
        offlineMode: false,
        loading: false,
        isLiveConnected: false,
        children: [
          ParentChildProfile(
            id: 'aarav',
            admissionNo: 'ADM-2026-0001',
            name: 'Aarav Rao',
            gradeSection: 'Class 6B',
            attendancePct: 96.4,
            todayStatus: 'Present · 08:12 AM',
            busRoute: 'Route 4 · Karimnagar South',
            busEtaMinutes: 11,
            busStop: 'Vidyanagar Gate 2',
            recentMarks: [
              ('Mathematics', 94, 100, 'A+'),
              ('General Science', 89, 100, 'A'),
              ('Telugu Literature', 91, 100, 'A+'),
              ('English', 87, 100, 'A'),
            ],
            timetable: [
              ('08:30 – 09:15', 'Mathematics', 'Mrs. Kavitha Reddy'),
              ('09:15 – 10:00', 'Science Lab', 'Mr. Srinivas Rao'),
              ('10:15 – 11:00', 'English', 'Ms. Ananya Sharma'),
              ('11:00 – 11:45', 'Social Studies', 'Mr. Ramesh Babu'),
            ],
            homework: [
              HomeworkItem(
                id: 'hw-1',
                subject: 'Mathematics',
                title: 'Linear Equations Worksheet Ex 4.2',
                dueDate: 'Tomorrow',
                completed: false,
              ),
              HomeworkItem(
                id: 'hw-2',
                subject: 'Science',
                title: 'Leaf Stomata Microscope Diagram',
                dueDate: 'Fri',
                completed: true,
              ),
            ],
            attendanceDays: [
              ('Mon', 'Present'),
              ('Tue', 'Present'),
              ('Wed', 'Present'),
              ('Thu', 'Late (5m)'),
              ('Fri', 'Present'),
            ],
          ),
          ParentChildProfile(
            id: 'anvi',
            admissionNo: 'ADM-2026-0042',
            name: 'Anvi Rao',
            gradeSection: 'Class 3A',
            attendancePct: 98.2,
            todayStatus: 'Present · 08:12 AM',
            busRoute: 'Route 4 · Karimnagar South',
            busEtaMinutes: 11,
            busStop: 'Vidyanagar Gate 2',
            recentMarks: [
              ('Mathematics', 96, 100, 'A+'),
              ('EVS', 95, 100, 'A+'),
              ('English', 92, 100, 'A+'),
            ],
            timetable: [
              ('08:30 – 09:15', 'English Phonics', 'Ms. Padma Latha'),
              ('09:15 – 10:00', 'Mental Maths', 'Mrs. Deepthi G'),
              ('10:15 – 11:00', 'EVS Activity', 'Ms. Swathi K'),
            ],
            homework: [
              HomeworkItem(
                id: 'hw-3',
                subject: 'English',
                title: 'Read Story Chapter 5 aloud',
                dueDate: 'Tomorrow',
                completed: false,
              ),
            ],
            attendanceDays: [
              ('Mon', 'Present'),
              ('Tue', 'Present'),
              ('Wed', 'Present'),
              ('Thu', 'Present'),
              ('Fri', 'Present'),
            ],
          ),
        ],
        invoices: [
          FeeInvoice(
            id: 'INV-2026-1041',
            childId: 'aarav',
            title: 'Term 2 Tuition & Transport Fee',
            dueDate: 'Due 25 Dec 2026',
            amountInr: 18500,
            paid: false,
          ),
          FeeInvoice(
            id: 'INV-2026-0812',
            childId: 'aarav',
            title: 'Term 1 Tuition & Books',
            dueDate: 'Paid 14 Jul 2026',
            amountInr: 22000,
            paid: true,
            receiptNumber: 'RCPT-88120',
            paymentMethod: 'UPI AutoPay',
          ),
          FeeInvoice(
            id: 'INV-2026-1049',
            childId: 'anvi',
            title: 'Term 2 Composite Fee',
            dueDate: 'Due 25 Dec 2026',
            amountInr: 14200,
            paid: false,
          ),
        ],
        messages: [
          CircularMessage(
            id: 'msg-1',
            category: 'Academics',
            title: 'Parent-Teacher Meeting Scheduled (Sat 10 AM)',
            body: 'Term 1 NEP 2020 Holistic Progress Cards will be reviewed in respective classrooms.',
            sentAt: 'Today, 09:20 AM',
            acknowledged: false,
          ),
          CircularMessage(
            id: 'msg-2',
            category: 'Transport',
            title: 'Route 4 Morning Timing Adjusted (+5 mins)',
            body: 'Due to road work near Kaman Chowk, pickup at Vidyanagar Gate 2 is at 07:40 AM.',
            sentAt: 'Yesterday',
            acknowledged: false,
          ),
          CircularMessage(
            id: 'msg-3',
            category: 'Finance',
            title: 'Term 2 Fee Reminder & Receipt Portal Active',
            body: 'Pay safely via UPI/Card directly under Payments with instant GST receipts.',
            sentAt: '2 days ago',
            acknowledged: true,
          ),
        ],
        consents: {
          'transport_sms': true,
          'whatsapp_alerts': true,
          'academic_analytics': true,
          'yearbook_photos': false,
        },
        leaves: [
          LeaveRequestItem(
            id: 'lv-1',
            childId: 'aarav',
            dateRange: '12 Nov 2026',
            reason: 'Family function out of station',
            status: 'Approved',
          ),
        ],
        serviceRequests: [
          ServiceRequestItem(
            id: 'req-1',
            childId: 'aarav',
            type: 'Bonafide Certificate',
            notes: 'Required for passport renewal application',
            status: 'Issued · QR Ready',
          ),
        ],
      );
}

CampusOsMobileRepository _defaultParentRepo() {
  final vault = MemoryTokenVault();
  final dio = createCampusOsDio(
    config: const CampusOsApiConfig(
      baseUrl: 'http://10.0.2.2:4000/api/v1',
      appRole: CampusOsAppRole.parent,
    ),
    tokenVault: vault,
  );
  return CampusOsMobileRepository(dio: dio, tokenVault: vault);
}

class ParentController extends StateNotifier<ParentPortalState> {
  ParentController([CampusOsMobileRepository? repository])
      : _repository = repository ?? _defaultParentRepo(),
        super(ParentPortalState.initial());

  final CampusOsMobileRepository _repository;

  void selectChild(String childId) {
    state = state.copyWith(selectedChildId: childId);
  }

  void setLocale(String localeCode) {
    state = state.copyWith(localeCode: localeCode);
  }

  void toggleOfflineMode(bool offline) {
    state = state.copyWith(offlineMode: offline);
  }

  void toggleHomework(String hwId) {
    final updatedChildren = state.children.map((c) {
      if (c.id != state.selectedChild.id) return c;
      return c.copyWith(
        homework: c.homework
            .map((h) => h.id == hwId ? h.copyWith(completed: !h.completed) : h)
            .toList(growable: false),
      );
    }).toList(growable: false);
    state = state.copyWith(children: updatedChildren);
  }

  void payInvoice(String invoiceId, {String method = 'UPI'}) {
    final updated = state.invoices.map((inv) {
      if (inv.id != invoiceId) return inv;
      return inv.copyWith(
        paid: true,
        paymentMethod: method,
        receiptNumber: 'RCPT-${DateTime.now().millisecondsSinceEpoch % 100000}',
      );
    }).toList(growable: false);
    state = state.copyWith(invoices: updated);
  }

  Future<void> acknowledgeMessage(String msgId) async {
    final updated = state.messages
        .map((m) => m.id == msgId ? m.copyWith(acknowledged: true) : m)
        .toList(growable: false);
    state = state.copyWith(messages: updated);
    if (state.isLiveConnected) {
      try {
        await _repository.acknowledgeInboxMessage(msgId);
      } catch (_) {
        // Optimistic UI preserved when network call is unavailable
      }
    }
  }

  void submitLeave(String dateRange, String reason) {
    final next = [
      LeaveRequestItem(
        id: 'lv-${state.leaves.length + 1}',
        childId: state.selectedChild.id,
        dateRange: dateRange,
        reason: reason,
        status: state.offlineMode ? 'Queued Offline' : 'Submitted',
      ),
      ...state.leaves,
    ];
    state = state.copyWith(leaves: next);
  }

  void submitServiceRequest(String type, String notes) {
    final next = [
      ServiceRequestItem(
        id: 'req-${state.serviceRequests.length + 1}',
        childId: state.selectedChild.id,
        type: type,
        notes: notes,
        status: state.offlineMode ? 'Queued Offline' : 'Requested',
      ),
      ...state.serviceRequests,
    ];
    state = state.copyWith(serviceRequests: next);
  }

  void toggleConsent(String key, bool value) {
    final next = Map<String, bool>.from(state.consents)..[key] = value;
    state = state.copyWith(consents: next);
  }

  Future<void> signInAndSync(String email, String password) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      await _repository.login(email: email.trim(), password: password);
      await _syncLiveData(email.trim());
    } catch (e) {
      state = state.copyWith(
        loading: false,
        errorMessage: 'API sign-in failed: $e. Continuing with local family preview.',
      );
    }
  }

  Future<void> refreshFromApi() async {
    if (!state.isLiveConnected) return;
    state = state.copyWith(loading: true, clearError: true);
    try {
      await _syncLiveData(state.connectedEmail ?? 'guardian@campusos.local');
    } catch (e) {
      state = state.copyWith(loading: false, errorMessage: 'Refresh failed: $e');
    }
  }

  Future<void> _syncLiveData(String email) async {
    final liveStudents = await _repository.fetchParentChildren();
    final finance = await _repository.fetchFinanceOverview();
    final inbox = await _repository.fetchCommunicationInbox();
    final liveInvoices = (finance['invoices'] as List<dynamic>?) ?? const [];
    final liveMsgs = (inbox['messages'] as List<dynamic>?) ?? const [];

    final mergedChildren = liveStudents.isEmpty
        ? state.children
        : liveStudents.take(4).map((s) {
            final first = s['firstName']?.toString() ?? 'Student';
            final last = s['lastName']?.toString() ?? '';
            return ParentChildProfile(
              id: s['id']?.toString() ?? first.toLowerCase(),
              admissionNo: s['admissionNumber']?.toString() ?? 'ADM-LIVE',
              name: '$first $last'.trim(),
              gradeSection: s['status']?.toString() ?? 'Enrolled',
              attendancePct: 95.0,
              todayStatus: 'Synced from CampusOS',
              busRoute: 'Live Route Assigned',
              busEtaMinutes: 10,
              busStop: 'School Bus Stop',
              recentMarks: state.children.first.recentMarks,
              timetable: state.children.first.timetable,
              homework: state.children.first.homework,
              attendanceDays: state.children.first.attendanceDays,
            );
          }).toList(growable: false);

    final mergedInvoices = liveInvoices.isEmpty
        ? state.invoices
        : liveInvoices.take(6).map((raw) {
            final inv = raw as Map<String, dynamic>;
            final netPaise = (inv['netAmountPaise'] as num?)?.toInt() ?? 0;
            final balPaise = (inv['balanceDuePaise'] as num?)?.toInt() ?? 0;
            return FeeInvoice(
              id: inv['invoiceNumber']?.toString() ?? 'INV-LIVE',
              childId: inv['studentId']?.toString() ?? mergedChildren.first.id,
              title: 'School Fee Invoice',
              dueDate: inv['dueDate']?.toString() ?? 'Scheduled',
              amountInr: (balPaise > 0 ? balPaise : netPaise) ~/ 100,
              paid: inv['status'] == 'paid' || balPaise == 0,
            );
          }).toList(growable: false);

    final mergedMsgs = liveMsgs.isEmpty
        ? state.messages
        : liveMsgs.take(6).map((raw) {
            final m = raw as Map<String, dynamic>;
            return CircularMessage(
              id: m['id']?.toString() ?? 'm',
              category: m['channel']?.toString().toUpperCase() ?? 'Notice',
              title: m['subject']?.toString() ?? 'School Circular',
              body: m['body']?.toString() ?? '',
              sentAt: 'Live API',
              acknowledged: m['status'] == 'delivered',
            );
          }).toList(growable: false);

    state = state.copyWith(
      loading: false,
      isLiveConnected: true,
      connectedEmail: email,
      selectedChildId: mergedChildren.first.id,
      children: mergedChildren,
      invoices: mergedInvoices,
      messages: mergedMsgs,
    );
  }
}

final parentControllerProvider =
    StateNotifierProvider<ParentController, ParentPortalState>(
  (ref) => ParentController(),
);
