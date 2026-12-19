import 'package:flutter/material.dart';

class CampusOsStrings {
  const CampusOsStrings({
    required this.localeCode,
    required this.appName,
    required this.markAllPresent,
    required this.offlineQueued,
    required this.syncedServer,
    required this.feeDuesLabel,
    required this.sosAlert,
    required this.syncNow,
    required this.timetableLabel,
    required this.homeworkLabel,
    required this.resultsLabel,
    required this.transportEtaLabel,
    required this.acknowledgeLabel,
    required this.submitWorkLabel,
    required this.windowLockedLabel,
    required this.precheckLabel,
    required this.startTripLabel,
    required this.boardStudentsLabel,
    required this.homeLabel,
    required this.childrenLabel,
    required this.messagesLabel,
    required this.paymentsLabel,
    required this.moreLabel,
    required this.classesLabel,
    required this.tasksLabel,
    required this.profileLabel,
    required this.todayLabel,
    required this.tripLabel,
    required this.studentsLabel,
    required this.alertsLabel,
    required this.signInLabel,
    required this.payNowLabel,
    required this.attendanceLabel,
    this.loadingLabel = 'Loading records…',
    this.retryLabel = 'Retry',
    this.emptyLabel = 'No records yet.',
    this.offlineNoticeLabel = 'Offline — changes will sync automatically.',
    this.requiredFieldLabel = 'Required field',
    this.settingsLabel = 'Settings',
    this.saveLabel = 'Save',
    this.cancelLabel = 'Cancel',
    this.logoutLabel = 'Sign Out',
    this.errorLabel = 'Something went wrong',
    this.ptmLabel = 'PTM Appointments',
    this.surveysLabel = 'Surveys',
    this.kbLabel = 'Knowledge Base',
    this.ticketsLabel = 'Support Tickets',
  });

  final String localeCode;
  final String appName;
  final String markAllPresent;
  final String offlineQueued;
  final String syncedServer;
  final String feeDuesLabel;
  final String sosAlert;
  final String syncNow;
  final String timetableLabel;
  final String homeworkLabel;
  final String resultsLabel;
  final String transportEtaLabel;
  final String acknowledgeLabel;
  final String submitWorkLabel;
  final String windowLockedLabel;
  final String precheckLabel;
  final String startTripLabel;
  final String boardStudentsLabel;
  final String homeLabel;
  final String childrenLabel;
  final String messagesLabel;
  final String paymentsLabel;
  final String moreLabel;
  final String classesLabel;
  final String tasksLabel;
  final String profileLabel;
  final String todayLabel;
  final String tripLabel;
  final String studentsLabel;
  final String alertsLabel;
  final String signInLabel;
  final String payNowLabel;
  final String attendanceLabel;
  final String loadingLabel;
  final String retryLabel;
  final String emptyLabel;
  final String offlineNoticeLabel;
  final String requiredFieldLabel;
  final String settingsLabel;
  final String saveLabel;
  final String cancelLabel;
  final String logoutLabel;
  final String errorLabel;
  final String ptmLabel;
  final String surveysLabel;
  final String kbLabel;
  final String ticketsLabel;

  static const supportedLocales = <Locale>[
    Locale('en'),
    Locale('te'),
    Locale('hi'),
  ];

  static const Map<String, CampusOsStrings> _localized = {
    'en': CampusOsStrings(
      localeCode: 'en',
      appName: 'CampusOS',
      markAllPresent: 'Mark all present',
      offlineQueued: 'Queued offline',
      syncedServer: 'Synced with server',
      feeDuesLabel: 'Term Fee Dues',
      sosAlert: 'Trigger SOS Alert',
      syncNow: 'Sync Offline Queue',
      timetableLabel: 'Timetable',
      homeworkLabel: 'Assignments & LMS',
      resultsLabel: 'Results & HPC',
      transportEtaLabel: 'Bus Live ETA',
      acknowledgeLabel: 'Acknowledge Notice',
      submitWorkLabel: 'Submit Assignment',
      windowLockedLabel: 'Window Locked',
      precheckLabel: 'Pre-trip safety check completed',
      startTripLabel: 'Start Morning Trip',
      boardStudentsLabel: 'Verify Boarding',
      homeLabel: 'Home',
      childrenLabel: 'Children',
      messagesLabel: 'Messages',
      paymentsLabel: 'Payments',
      moreLabel: 'More',
      classesLabel: 'Classes',
      tasksLabel: 'Tasks',
      profileLabel: 'Profile',
      todayLabel: 'Today',
      tripLabel: 'Trip',
      studentsLabel: 'Students',
      alertsLabel: 'Alerts',
      signInLabel: 'Sign In',
      payNowLabel: 'Pay Fee Now',
      attendanceLabel: 'Attendance',
    ),
    'te': CampusOsStrings(
      localeCode: 'te',
      appName: 'CampusOS',
      markAllPresent: 'అందరినీ హాజరుగా గుర్తించండి',
      offlineQueued: 'ఆఫ్‌లైన్‌లో క్యూ చేయబడింది',
      syncedServer: 'సర్వర్‌తో సింక్ అయింది',
      feeDuesLabel: 'టర్మ్ ఫీజు బకాయిలు',
      sosAlert: 'SOS అత్యవసర అలర్ట్ పంపండి',
      syncNow: 'ఆఫ్‌లైన్ క్యూను సింక్ చేయండి',
      timetableLabel: 'టైమ్‌టేబుల్',
      homeworkLabel: 'అసైన్‌మెంట్లు & LMS',
      resultsLabel: 'ఫలితాలు & NEP HPC',
      transportEtaLabel: 'బస్సు లైవ్ సమయం',
      acknowledgeLabel: 'సమాచారం నిర్ధారించండి',
      submitWorkLabel: 'పనిని సమర్పించండి',
      windowLockedLabel: 'గడువు లాక్ అయింది',
      precheckLabel: 'ప్రయాణ భద్రతా తనిఖీ పూర్తయింది',
      startTripLabel: 'ఉదయం ట్రిప్ ప్రారంభించండి',
      boardStudentsLabel: 'విద్యార్థి బోర్డింగ్ నిర్ధారణ',
      homeLabel: 'హోమ్',
      childrenLabel: 'పిల్లలు',
      messagesLabel: 'సందేశాలు',
      paymentsLabel: 'చెల్లింపులు',
      moreLabel: 'మరిన్ని',
      classesLabel: 'తరగతులు',
      tasksLabel: 'పనులు',
      profileLabel: 'ప్రొఫైల్',
      todayLabel: 'నేడు',
      tripLabel: 'ట్రిప్',
      studentsLabel: 'విద్యార్థులు',
      alertsLabel: 'హెచ్చరికలు',
      signInLabel: 'సైన్ ఇన్',
      payNowLabel: 'ఫీజు చెల్లించండి',
      attendanceLabel: 'హాజరు',
      loadingLabel: 'రికార్డులు లోడ్ అవుతున్నాయి…',
      retryLabel: 'మళ్లీ ప్రయత్నించండి',
      emptyLabel: 'ఇంకా రికార్డులు లేవు.',
      offlineNoticeLabel: 'ఆఫ్‌లైన్ — మార్పులు స్వయంచాలకంగా సింక్ అవుతాయి.',
      requiredFieldLabel: 'తప్పనిసరి ఫీల్డ్',
      settingsLabel: 'సెట్టింగ్‌లు',
      saveLabel: 'సేవ్ చేయండి',
      cancelLabel: 'రద్దు చేయండి',
      logoutLabel: 'సైన్ అవుట్',
      errorLabel: 'లోపం జరిగింది',
      ptmLabel: 'PTM అపాయింట్‌మెంట్లు',
      surveysLabel: 'సర్వేలు',
      kbLabel: 'నాలెడ్జ్ బేస్',
      ticketsLabel: 'సపోర్ట్ టికెట్లు',
    ),
    'hi': CampusOsStrings(
      localeCode: 'hi',
      appName: 'CampusOS',
      markAllPresent: 'सभी को उपस्थित चिह्नित करें',
      offlineQueued: 'ऑफ़लाइन कतार में',
      syncedServer: 'सर्वर के साथ सिंक किया गया',
      feeDuesLabel: 'सत्र शुल्क बकाया',
      sosAlert: 'SOS आपातकालीन अलर्ट भेजें',
      syncNow: 'ऑफ़लाइन कतार सिंक करें',
      timetableLabel: 'समय सारिणी',
      homeworkLabel: 'असाइनमेंट एवं LMS',
      resultsLabel: 'परिणाम एवं HPC',
      transportEtaLabel: 'बस लाइव समय',
      acknowledgeLabel: 'सूचना स्वीकार करें',
      submitWorkLabel: 'कार्य जमा करें',
      windowLockedLabel: 'विंडो लॉक है',
      precheckLabel: 'यात्रा-पूर्व सुरक्षा जांच पूर्ण',
      startTripLabel: 'सुबह की यात्रा शुरू करें',
      boardStudentsLabel: 'छात्र बोर्डिंग सत्यापित करें',
      homeLabel: 'होम',
      childrenLabel: 'बच्चे',
      messagesLabel: 'संदेश',
      paymentsLabel: 'भुगतान',
      moreLabel: 'अधिक',
      classesLabel: 'कक्षाएं',
      tasksLabel: 'कार्य',
      profileLabel: 'प्रोफ़ाइल',
      todayLabel: 'आज',
      tripLabel: 'यात्रा',
      studentsLabel: 'छात्र',
      alertsLabel: 'अलर्ट',
      signInLabel: 'साइन इन',
      payNowLabel: 'शुल्क भुगतान करें',
      attendanceLabel: 'उपस्थिति',
      loadingLabel: 'रिकॉर्ड लोड हो रहे हैं…',
      retryLabel: 'पुनः प्रयास करें',
      emptyLabel: 'अभी कोई रिकॉर्ड नहीं है।',
      offlineNoticeLabel: 'ऑफ़लाइन — कनेक्ट होने पर परिवर्तन सिंक होंगे।',
      requiredFieldLabel: 'अनिवार्य फ़ील्ड',
      settingsLabel: 'सेटिंग्स',
      saveLabel: 'सहेजें',
      cancelLabel: 'रद्द करें',
      logoutLabel: 'साइन आउट',
      errorLabel: 'कुछ गलत हो गया',
      ptmLabel: 'PTM अपॉइंटमेंट',
      surveysLabel: 'सर्वेक्षण',
      kbLabel: 'नॉलेज बेस',
      ticketsLabel: 'सपोर्ट टिकट',
    ),
  };

  static CampusOsStrings of(Locale locale) {
    return _localized[locale.languageCode] ?? _localized['en']!;
  }
}
