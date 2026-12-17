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
  });

  final String localeCode;
  final String appName;
  final String markAllPresent;
  final String offlineQueued;
  final String syncedServer;
  final String feeDuesLabel;
  final String sosAlert;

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
    ),
    'te': CampusOsStrings(
      localeCode: 'te',
      appName: 'CampusOS',
      markAllPresent: 'అందరినీ హాజరుగా గుర్తించండి',
      offlineQueued: 'ఆఫ్‌లైన్‌లో క్యూ చేయబడింది',
      syncedServer: 'సర్వర్‌తో సింక్ అయింది',
      feeDuesLabel: 'టర్మ్ ఫీజు బకాయిలు',
      sosAlert: 'SOS అత్యవసర అలర్ట్ పంపండి',
    ),
    'hi': CampusOsStrings(
      localeCode: 'hi',
      appName: 'CampusOS',
      markAllPresent: 'सभी को उपस्थित चिह्नित करें',
      offlineQueued: 'ऑफ़लाइन कतार में',
      syncedServer: 'सर्वर के साथ सिंक किया गया',
      feeDuesLabel: 'सत्र शुल्क बकाया',
      sosAlert: 'SOS आपातकालीन अलर्ट भेजें',
    ),
  };

  static CampusOsStrings of(Locale locale) {
    return _localized[locale.languageCode] ?? _localized['en']!;
  }
}
