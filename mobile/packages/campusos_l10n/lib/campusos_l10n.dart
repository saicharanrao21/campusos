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
    ),
  };

  static CampusOsStrings of(Locale locale) {
    return _localized[locale.languageCode] ?? _localized['en']!;
  }
}
