import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';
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
    this.overdue = false,
    this.receiptNumber,
    this.paymentMethod,
  });

  final String id;
  final String childId;
  final String title;
  final String dueDate;
  final int amountInr;
  final bool paid;
  final bool overdue;
  final String? receiptNumber;
  final String? paymentMethod;

  FeeInvoice copyWith({bool? paid, bool? overdue, String? receiptNumber, String? paymentMethod}) => FeeInvoice(
        id: id,
        childId: childId,
        title: title,
        dueDate: dueDate,
        amountInr: amountInr,
        paid: paid ?? this.paid,
        overdue: overdue ?? this.overdue,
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
class GatePassItem {
  const GatePassItem({
    required this.id,
    required this.childId,
    required this.type,
    required this.dateLabel,
    required this.reason,
    required this.status,
  });

  final String id;
  final String childId;
  final String type;
  final String dateLabel;
  final String reason;
  final String status;
}

@immutable
class ParentChildProfile {
  const ParentChildProfile({
    required this.id,
    required this.admissionNo,
    required this.name,
    required this.gradeSection,
    required this.rollNo,
    required this.attendancePct,
    required this.todayStatus,
    required this.busLabel,
    required this.busRoute,
    required this.busStopId,
    required this.busStop,
    required this.busEtaMinutes,
    required this.busProgress,
    required this.driverName,
    required this.canteenBalance,
    required this.recentMarks,
    required this.timetable,
    required this.homework,
    required this.attendanceDays,
    required this.libraryLoans,
    required this.behaviourRemarks,
    required this.healthNotes,
  });

  final String id;
  final String admissionNo;
  final String name;
  final String gradeSection;
  final int rollNo;
  final double attendancePct;
  final String todayStatus;
  final String busLabel;
  final String busRoute;
  final String busStopId;
  final String busStop;
  final int busEtaMinutes;
  final double busProgress;
  final String driverName;
  final int canteenBalance;
  final List<(String subject, int score, int maxScore, String grade)> recentMarks;
  final List<(String time, String subject, String teacher)> timetable;
  final List<HomeworkItem> homework;
  final List<(String day, String status)> attendanceDays;
  final List<(String title, String due, bool overdue)> libraryLoans;
  final List<(String kind, String text, String by)> behaviourRemarks;
  final List<(String type, String detail, String date)> healthNotes;

  ParentChildProfile copyWith({
    String? id,
    String? admissionNo,
    String? name,
    List<HomeworkItem>? homework,
    int? canteenBalance,
  }) =>
      ParentChildProfile(
        id: id ?? this.id,
        admissionNo: admissionNo ?? this.admissionNo,
        name: name ?? this.name,
        gradeSection: gradeSection,
        rollNo: rollNo,
        attendancePct: attendancePct,
        todayStatus: todayStatus,
        busLabel: busLabel,
        busRoute: busRoute,
        busStopId: busStopId,
        busStop: busStop,
        busEtaMinutes: busEtaMinutes,
        busProgress: busProgress,
        driverName: driverName,
        canteenBalance: canteenBalance ?? this.canteenBalance,
        recentMarks: recentMarks,
        timetable: timetable,
        homework: homework ?? this.homework,
        attendanceDays: attendanceDays,
        libraryLoans: libraryLoans,
        behaviourRemarks: behaviourRemarks,
        healthNotes: healthNotes,
      );
}

@immutable
class ParentPortalState {
  const ParentPortalState({
    required this.localeCode,
    required this.parentName,
    required this.schoolName,
    required this.selectedChildId,
    required this.children,
    required this.invoices,
    required this.messages,
    required this.notifications,
    required this.events,
    required this.consents,
    required this.leaves,
    required this.gatePasses,
    required this.chatLog,
    required this.tickets,
    required this.surveyRating,
    required this.offlineMode,
    required this.loading,
    required this.isLiveConnected,
    this.errorMessage,
    this.connectedEmail,
  });

  final String localeCode;
  final String parentName;
  final String schoolName;
  final String selectedChildId;
  final List<ParentChildProfile> children;
  final List<FeeInvoice> invoices;
  final List<CircularMessage> messages;
  final List<SchoolOneNotificationItem> notifications;
  final List<SchoolOneEventItem> events;
  final Map<String, bool> consents;
  final List<LeaveRequestItem> leaves;
  final List<GatePassItem> gatePasses;
  final List<({bool isMe, String text, String time})> chatLog;
  final List<SchoolOneTicketItem> tickets;
  final int surveyRating;
  final bool offlineMode;
  final bool loading;
  final bool isLiveConnected;
  final String? errorMessage;
  final String? connectedEmail;

  ParentChildProfile get selectedChild => children.firstWhere(
        (c) => c.id == selectedChildId,
        orElse: () => children.first,
      );

  List<FeeInvoice> childInvoicesOf(String childId) =>
      invoices.where((i) => i.childId == childId).toList(growable: false);

  List<FeeInvoice> get childInvoices => childInvoicesOf(selectedChild.id);

  int pendingDueOf(String childId) => childInvoicesOf(childId)
      .where((i) => !i.paid)
      .fold<int>(0, (sum, i) => sum + i.amountInr);

  int get pendingDueInr => pendingDueOf(selectedChild.id);

  int get unreadCount => notifications.where((n) => n.unread).length;

  int get unacknowledgedCount => messages.where((m) => !m.acknowledged).length;

  ParentPortalState copyWith({
    String? localeCode,
    String? selectedChildId,
    List<ParentChildProfile>? children,
    List<FeeInvoice>? invoices,
    List<CircularMessage>? messages,
    List<SchoolOneNotificationItem>? notifications,
    Map<String, bool>? consents,
    List<LeaveRequestItem>? leaves,
    List<GatePassItem>? gatePasses,
    List<({bool isMe, String text, String time})>? chatLog,
    List<SchoolOneTicketItem>? tickets,
    int? surveyRating,
    bool? offlineMode,
    bool? loading,
    bool? isLiveConnected,
    String? errorMessage,
    bool clearError = false,
    String? connectedEmail,
  }) =>
      ParentPortalState(
        localeCode: localeCode ?? this.localeCode,
        parentName: parentName,
        schoolName: schoolName,
        selectedChildId: selectedChildId ?? this.selectedChildId,
        children: children ?? this.children,
        invoices: invoices ?? this.invoices,
        messages: messages ?? this.messages,
        notifications: notifications ?? this.notifications,
        events: events,
        consents: consents ?? this.consents,
        leaves: leaves ?? this.leaves,
        gatePasses: gatePasses ?? this.gatePasses,
        chatLog: chatLog ?? this.chatLog,
        tickets: tickets ?? this.tickets,
        surveyRating: surveyRating ?? this.surveyRating,
        offlineMode: offlineMode ?? this.offlineMode,
        loading: loading ?? this.loading,
        isLiveConnected: isLiveConnected ?? this.isLiveConnected,
        errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
        connectedEmail: connectedEmail ?? this.connectedEmail,
      );

  static const routeStops = <SchoolOneBusStop>[
    SchoolOneBusStop(id: 'gp', name: 'Green Park Gate', time: '07:05', dx: 0.14, dy: 0.78),
    SchoolOneBusStop(id: 'ra', name: 'Rose Avenue', time: '07:15', dx: 0.34, dy: 0.56),
    SchoolOneBusStop(id: 'cm', name: 'City Mall', time: '07:25', dx: 0.55, dy: 0.42),
    SchoolOneBusStop(id: 'lv', name: 'Lake View', time: '07:35', dx: 0.70, dy: 0.28),
    SchoolOneBusStop(id: 'sg', name: 'School Gate', time: '07:50', dx: 0.85, dy: 0.16),
  ];

  static const kbArticles = <SchoolOneKbArticle>[
    SchoolOneKbArticle(
      id: 'kb-1',
      category: 'Payments',
      title: 'How to pay Term 2 fees & download GST receipt',
      body: 'Open Fees Details, tap Pay Fee Now on any pending invoice, choose UPI/Card/NetBanking, and tap the receipt icon to inspect your QR-verified GST receipt.',
    ),
    SchoolOneKbArticle(
      id: 'kb-2',
      category: 'Transport',
      title: 'Live bus ETA and boarding alert rules',
      body: 'You receive an instant alert when your child boards or drops off at their assigned stop. Open Transport to inspect the live route map.',
    ),
    SchoolOneKbArticle(
      id: 'kb-3',
      category: 'Privacy',
      title: 'Managing DPDP consent preferences',
      body: 'Open DPDP Consents from the navigation drawer to grant or withdraw Transport SMS, WhatsApp Circular, and Yearbook Photo permissions anytime.',
    ),
  ];

  factory ParentPortalState.initial() => const ParentPortalState(
        localeCode: 'en',
        parentName: 'Mr. Rajesh Rao',
        schoolName: 'Green Valley Public School',
        selectedChildId: 'aarav',
        offlineMode: false,
        loading: false,
        isLiveConnected: false,
        surveyRating: 0,
        children: [
          ParentChildProfile(
            id: 'aarav',
            admissionNo: 'ADM-2026-0001',
            name: 'Aarav Rao',
            gradeSection: 'Class 8A',
            rollNo: 1,
            attendancePct: 96.4,
            todayStatus: 'Present · 08:12 AM',
            busLabel: 'Bus 12',
            busRoute: 'North Route',
            busStopId: 'ra',
            busStop: 'Rose Avenue · 07:15',
            busEtaMinutes: 11,
            busProgress: 0.34,
            driverName: 'Suresh Yadav',
            canteenBalance: 650,
            recentMarks: [
              ('Mathematics', 94, 100, 'A+'),
              ('General Science', 89, 100, 'A'),
              ('Telugu Literature', 91, 100, 'A+'),
              ('English', 87, 100, 'A'),
            ],
            timetable: [
              ('08:30 – 09:15', 'Mathematics', 'Mr. Vikram Rao'),
              ('09:15 – 10:00', 'Science Lab', 'Mrs. Kavitha Reddy'),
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
              ('Mon', 'P'), ('Tue', 'P'), ('Wed', 'P'), ('Thu', 'L'), ('Fri', 'P'),
              ('Sat', 'P'), ('Mon', 'P'), ('Tue', 'P'), ('Wed', 'P'), ('Thu', 'P'),
            ],
            libraryLoans: [
              ('Concepts of Physics Vol 1', 'Due 28 Dec 2026', false),
              ('Wings of Fire (APJ Abdul Kalam)', 'Due 16 Dec 2026', true),
            ],
            behaviourRemarks: [
              ('Appreciation', 'Led the Robotics club demo cleanly in morning assembly.', 'Mr. Vikram Rao'),
              ('Appreciation', 'Helped peer group prepare Algebra notes before quiz.', 'Mrs. Kavitha Reddy'),
            ],
            healthNotes: [
              ('Annual Checkup', 'Height 152cm · Vision 6/6 · Fit for sports', '12 Oct 2026'),
              ('Allergy Record', 'Mild dust allergy — no medication required', 'On file'),
            ],
          ),
          ParentChildProfile(
            id: 'anvi',
            admissionNo: 'ADM-2026-0042',
            name: 'Anvi Rao',
            gradeSection: 'Class 5A',
            rollNo: 8,
            attendancePct: 98.2,
            todayStatus: 'Present · 08:12 AM',
            busLabel: 'Bus 12',
            busRoute: 'North Route',
            busStopId: 'ra',
            busStop: 'Rose Avenue · 07:15',
            busEtaMinutes: 11,
            busProgress: 0.34,
            driverName: 'Suresh Yadav',
            canteenBalance: 420,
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
              ('Mon', 'P'), ('Tue', 'P'), ('Wed', 'P'), ('Thu', 'P'), ('Fri', 'P'),
              ('Sat', 'P'), ('Mon', 'P'), ('Tue', 'P'), ('Wed', 'P'), ('Thu', 'P'),
            ],
            libraryLoans: [
              ('Panchatantra Illustrated Stories', 'Due 30 Dec 2026', false),
            ],
            behaviourRemarks: [
              ('Appreciation', 'Excellent teamwork in Science clay model exhibition.', 'Ms. Swathi K'),
            ],
            healthNotes: [
              ('Annual Checkup', 'Height 131cm · Vision 6/6 · All clear', '14 Oct 2026'),
            ],
          ),
        ],
        invoices: [
          FeeInvoice(
            id: 'INV-2026-1041',
            childId: 'aarav',
            title: 'Term 2 Tuition & Transport Fee',
            dueDate: 'Overdue · 15 Dec 2026',
            amountInr: 18500,
            paid: false,
            overdue: true,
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
            title: 'Parent–Teacher Meeting Scheduled (Sat 10 AM)',
            body: 'Term 1 NEP 2020 Holistic Progress Cards will be reviewed in respective classrooms.',
            sentAt: 'Today, 09:20',
            acknowledged: false,
          ),
          CircularMessage(
            id: 'msg-2',
            category: 'Transport',
            title: 'Bus 12 Morning Pickup Confirmed',
            body: 'Aarav & Anvi boarded at Rose Avenue (07:15 AM). Now heading to City Mall.',
            sentAt: '07:15 AM',
            acknowledged: false,
          ),
          CircularMessage(
            id: 'msg-3',
            category: 'Finance',
            title: 'Term 2 Fee Reminder & Receipt Portal Active',
            body: 'Pay safely via UPI/Card directly under Fees Details with instant QR GST receipts.',
            sentAt: '2 days ago',
            acknowledged: true,
          ),
        ],
        notifications: [
          SchoolOneNotificationItem(
            id: 'n1',
            title: 'Bus 12 boarded · Rose Avenue',
            body: 'Aarav Rao & Anvi Rao boarded at 07:15 AM with Driver Suresh Yadav.',
            timeLabel: '07:15',
            icon: Icons.directions_bus_outlined,
            unread: true,
            targetScreen: 'transport',
          ),
          SchoolOneNotificationItem(
            id: 'n2',
            title: 'Fee reminder: INV-2026-1041',
            body: 'Term 2 Tuition & Transport Fee (₹18,500) is past due date.',
            timeLabel: 'Yesterday',
            icon: Icons.account_balance_wallet_outlined,
            unread: true,
            targetScreen: 'fees',
          ),
          SchoolOneNotificationItem(
            id: 'n3',
            title: 'Parent–Teacher Meeting invite',
            body: 'Book your preferred PTM slot under Notices & Events.',
            timeLabel: '2d ago',
            icon: Icons.event_outlined,
            unread: true,
            targetScreen: 'calendar',
          ),
        ],
        events: [
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '22',
            weekdayShort: 'Tue',
            title: 'Parent–Teacher Meeting',
            timeLabel: '10:00 AM',
            venue: 'Respective classrooms',
          ),
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '26',
            weekdayShort: 'Sat',
            title: 'Unit Test 2 Begins',
            timeLabel: '09:00 AM',
            venue: 'Exam hall',
          ),
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '29',
            weekdayShort: 'Tue',
            title: 'Annual Sports Day',
            timeLabel: '08:00 AM',
            venue: 'School playground',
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
        gatePasses: [
          GatePassItem(
            id: 'GP-2041',
            childId: 'aarav',
            type: 'Early Pickup',
            dateLabel: '19 Dec · 02:30 PM',
            reason: 'Dental appointment',
            status: 'Approved',
          ),
        ],
        chatLog: [
          (isMe: false, text: 'Namaste Rajesh ji, Aarav performed wonderfully in today’s Algebra lab.', time: '09:40 AM'),
          (isMe: true, text: 'Thank you sir! We will review the Ex 4.2 worksheet this evening.', time: '09:52 AM'),
        ],
        tickets: [
          SchoolOneTicketItem(
            id: 'TKT-104',
            subject: 'Verify Telugu font on fee receipt PDF',
            category: 'Fees & Billing',
            status: 'Open',
            slaLabel: '4h left',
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

  void selectChild(String childId) => state = state.copyWith(selectedChildId: childId);

  void setLocale(String localeCode) => state = state.copyWith(localeCode: localeCode);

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

  void toggleHomework(String hwId) {
    final next = state.children.map((c) {
      if (c.id != state.selectedChild.id) return c;
      return c.copyWith(
        homework: c.homework
            .map((h) => h.id == hwId ? h.copyWith(completed: !h.completed) : h)
            .toList(growable: false),
      );
    }).toList(growable: false);
    state = state.copyWith(children: next);
  }

  void payInvoice(String invoiceId, {String method = 'UPI'}) {
    final next = state.invoices.map((inv) {
      if (inv.id != invoiceId) return inv;
      return inv.copyWith(
        paid: true,
        overdue: false,
        paymentMethod: method,
        receiptNumber: 'RCPT-${DateTime.now().millisecondsSinceEpoch % 100000}',
      );
    }).toList(growable: false);
    state = state.copyWith(invoices: next);
  }

  Future<void> acknowledgeMessage(String msgId) async {
    state = state.copyWith(
      messages: state.messages
          .map((m) => m.id == msgId ? m.copyWith(acknowledged: true) : m)
          .toList(growable: false),
    );
    if (state.isLiveConnected) {
      try {
        await _repository.acknowledgeInboxMessage(msgId);
      } catch (_) {}
    }
  }

  void submitLeave(String dateRange, String reason) {
    state = state.copyWith(
      leaves: [
        LeaveRequestItem(
          id: 'lv-${state.leaves.length + 1}',
          childId: state.selectedChild.id,
          dateRange: dateRange,
          reason: reason,
          status: state.offlineMode ? 'Queued Offline' : 'Submitted',
        ),
        ...state.leaves,
      ],
    );
  }

  void topUpCanteen(int amount) {
    state = state.copyWith(
      children: state.children
          .map((c) => c.id == state.selectedChild.id
              ? c.copyWith(canteenBalance: c.canteenBalance + amount)
              : c)
          .toList(growable: false),
    );
  }

  void sendChat(String text) {
    if (text.trim().isEmpty) return;
    state = state.copyWith(
      chatLog: [
        ...state.chatLog,
        (isMe: true, text: text.trim(), time: 'Just now'),
      ],
    );
  }

  void requestGatePass(String type, String reason) {
    state = state.copyWith(
      gatePasses: [
        GatePassItem(
          id: 'GP-${2042 + state.gatePasses.length}',
          childId: state.selectedChild.id,
          type: type,
          dateLabel: 'Today · Pending Desk',
          reason: reason,
          status: state.offlineMode ? 'Queued Offline' : 'Requested',
        ),
        ...state.gatePasses,
      ],
    );
  }

  String? _activeSurveyId;

  Future<void> submitSurveyRating(int stars) async {
    state = state.copyWith(surveyRating: stars);
    if (state.isLiveConnected && _activeSurveyId != null) {
      try {
        await _repository.submitSurveyResponse(_activeSurveyId!, {'rating': stars});
      } catch (_) {}
    }
  }

  void toggleConsent(String key, bool value) {
    state = state.copyWith(consents: Map<String, bool>.from(state.consents)..[key] = value);
  }

  Future<void> createTicket(String subject, String category) async {
    var createdId = 'TKT-${105 + state.tickets.length}';
    var status = state.offlineMode ? 'Queued' : 'Open';
    if (state.isLiveConnected && !state.offlineMode) {
      try {
        final res = await _repository.createSupportTicket(
          subject: subject,
          description: 'Category: $category · Submitted from CampusOS Parent App',
        );
        createdId = res['ticketNumber']?.toString() ?? res['id']?.toString() ?? createdId;
        status = res['status']?.toString() ?? 'open';
      } catch (_) {
        status = 'Pending Retry';
      }
    }
    state = state.copyWith(
      tickets: [
        SchoolOneTicketItem(
          id: createdId,
          subject: subject,
          category: category,
          status: status,
          slaLabel: '24h SLA',
        ),
        ...state.tickets,
      ],
    );
  }

  String aiAnswer(String q) {
    final s = q.toLowerCase();
    final c = state.selectedChild;
    if (s.contains('fee') || s.contains('due') || s.contains('pay')) {
      return '${c.name}: ₹${state.pendingDueInr} pending (${state.childInvoices.where((i) => !i.paid).length} unpaid invoice).';
    }
    if (s.contains('att') || s.contains('present')) {
      return '${c.name} attendance is ${c.attendancePct.toStringAsFixed(1)}% (${c.todayStatus}).';
    }
    if (s.contains('bus') || s.contains('transport') || s.contains('route')) {
      return '${c.busLabel} (${c.busRoute}) · Driver ${c.driverName} · ETA ${c.busEtaMinutes} min to ${c.busStop}.';
    }
    if (s.contains('result') || s.contains('mark') || s.contains('exam')) {
      return 'Top score for ${c.name}: ${c.recentMarks.first.$1} ${c.recentMarks.first.$2}/${c.recentMarks.first.$3} (${c.recentMarks.first.$4}).';
    }
    if (s.contains('canteen') || s.contains('wallet')) {
      return '${c.name} canteen meal ledger balance is ₹${c.canteenBalance}.';
    }
    return 'Try asking about "fees due", "attendance", "bus status", "results", or "canteen meal ledger".';
  }

  Future<void> signInAndSync(String email, String password) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      await _repository.login(email: email.trim(), password: password);
      final liveKids = await _repository.fetchParentChildren();
      List<Map<String, dynamic>> liveTickets = const [];
      List<CircularMessage> liveMessages = const [];
      List<FeeInvoice> liveInvoices = const [];
      try {
        liveTickets = await _repository.fetchSupportTickets();
      } catch (_) {}
      try {
        final comm = await _repository.fetchCommunicationInbox();
        final rawMsgs = (comm['messages'] as List<dynamic>?) ?? const [];
        liveMessages = rawMsgs.take(12).map((raw) {
          final m = raw as Map<String, dynamic>;
          return CircularMessage(
            id: m['id']?.toString() ?? 'msg-live',
            category: m['channel']?.toString() ?? 'notice',
            title: m['subject']?.toString() ?? 'School Notice',
            body: m['renderedBody']?.toString() ?? '',
            sentAt: m['createdAt']?.toString() ?? 'Recent',
            acknowledged: m['acknowledgedAt'] != null,
          );
        }).toList(growable: false);
      } catch (_) {}
      try {
        final fin = await _repository.fetchFinanceOverview();
        final rawInv = (fin['invoices'] as List<dynamic>?) ?? const [];
        liveInvoices = rawInv.take(12).map((raw) {
          final inv = raw as Map<String, dynamic>;
          final st = inv['status']?.toString() ?? 'issued';
          final netPaise = (inv['netAmountPaise'] as num?)?.toInt() ?? 0;
          return FeeInvoice(
            id: inv['id']?.toString() ?? 'inv-live',
            childId: inv['studentId']?.toString() ??
                (liveKids.isNotEmpty ? liveKids.first['id']?.toString() ?? 'aarav' : 'aarav'),
            title: inv['invoiceNumber']?.toString() ?? 'Fee Invoice',
            dueDate: inv['dueDate']?.toString() ?? 'Due',
            amountInr: netPaise ~/ 100,
            paid: st == 'paid',
            overdue: st == 'overdue',
          );
        }).toList(growable: false);
      } catch (_) {}
      try {
        await _repository.fetchKnowledgeBase(locale: state.localeCode);
        await _repository.fetchPtmAppointments();
        final srv = await _repository.fetchSurveys();
        final rawSurveys = (srv['surveys'] as List<dynamic>?) ?? const [];
        if (rawSurveys.isNotEmpty) {
          _activeSurveyId = (rawSurveys.first as Map<String, dynamic>)['id']?.toString();
        }
        if (liveKids.isNotEmpty) {
          final firstId = liveKids.first['id']?.toString();
          if (firstId != null && firstId.isNotEmpty) {
            await _repository.fetchParentTransport(firstId);
          }
        }
      } catch (_) {}
      state = state.copyWith(
        loading: false,
        isLiveConnected: true,
        connectedEmail: email.trim(),
        messages: liveMessages.isEmpty ? state.messages : liveMessages,
        invoices: liveInvoices.isEmpty ? state.invoices : liveInvoices,
        tickets: liveTickets.isEmpty
            ? state.tickets
            : liveTickets
                .take(8)
                .map((t) => SchoolOneTicketItem(
                      id: t['ticketNumber']?.toString() ?? t['id']?.toString() ?? 'TKT',
                      subject: t['subject']?.toString() ?? 'Support Ticket',
                      category: t['workflowArea']?.toString() ?? 'general',
                      status: t['status']?.toString() ?? 'open',
                      slaLabel: t['severity']?.toString() ?? 'P3',
                    ))
                .toList(growable: false),
        children: liveKids.isEmpty
            ? state.children
            : liveKids.take(4).map((s) {
                final first = s['firstName']?.toString() ?? 'Student';
                final last = s['lastName']?.toString() ?? '';
                final fullName = '$first $last'.trim();
                final liveId = s['id']?.toString();
                final liveAdm = s['admissionNumber']?.toString() ?? s['admissionNo']?.toString();
                return state.children.first.copyWith(
                  id: (liveId != null && liveId.isNotEmpty) ? liveId : null,
                  admissionNo: (liveAdm != null && liveAdm.isNotEmpty) ? liveAdm : null,
                  name: fullName.isNotEmpty ? fullName : null,
                );
              }).toList(growable: false),
      );
    } catch (e) {
      state = state.copyWith(
        loading: false,
        errorMessage: 'Server unreachable ($e). Check connection and retry.',
      );
    }
  }

  Future<void> signOut() async {
    await _repository.logout();
    state = state.copyWith(isLiveConnected: false, clearError: true);
  }
}

final parentControllerProvider =
    StateNotifierProvider<ParentController, ParentPortalState>(
  (ref) => ParentController(),
);
