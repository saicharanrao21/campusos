import type { SupportedLocale } from '@campusos/contracts';

export interface WebDictionary {
  appName: string;
  tagline: string;
  erpTitle: string;
  superAdminTitle: string;
  portalTitle: string;
  designSystemTitle: string;
  lmsTitle: string;
  operationsTitle: string;
  publicSiteTitle: string;
  principalDashboard: string;
  overview: string;
  attendance: string;
  students: string;
  fees: string;
  admissions: string;
  communication: string;
  greetingPrincipal: string;
  prioritiesSub: string;
  markAllPresent: string;
  reset: string;
  prototypeBanner: string;
}

export const WEB_TRANSLATIONS: Record<SupportedLocale, WebDictionary> = {
  en: {
    appName: 'CampusOS',
    tagline: 'The School Operating System that makes school work simpler.',
    erpTitle: 'School ERP Workspace',
    superAdminTitle: 'Super Admin Control Plane',
    portalTitle: 'Parent & Applicant Portal',
    designSystemTitle: 'Design System & WCAG 2.2 AA Gallery',
    lmsTitle: 'LMS, Quizzes & Principal Dashboard',
    operationsTitle: 'Campus Operations, Library & Clinic',
    publicSiteTitle: 'Public School Microsite',
    principalDashboard: 'Principal Executive Dashboard',
    overview: 'Overview',
    attendance: 'Attendance',
    students: 'Students',
    fees: 'Fees & Payments',
    admissions: 'Admissions',
    communication: 'Communication',
    greetingPrincipal: 'Good morning, Principal',
    prioritiesSub: 'Here is what needs your attention today.',
    markAllPresent: 'Mark all present',
    reset: 'Reset',
    prototypeBanner: 'Phase 0 interactive specification prototype · Sample data until Phase 1–10 persistence',
  },
  te: {
    appName: 'CampusOS',
    tagline: 'పాఠశాల రోజువారీ పనులను సులభతరం చేసే స్కూల్ ఆపరేటింగ్ సిస్టమ్.',
    erpTitle: 'పాఠశాల ERP కార్యక్షేత్రం',
    superAdminTitle: 'సూపర్ అడ్మిన్ కంట్రోల్ ప్లేన్',
    portalTitle: 'తల్లిదండ్రుల మరియు దరఖాస్తుదారుల పోర్టల్',
    designSystemTitle: 'డిజైన్ సిస్టమ్ మరియు యాక్సెసిబిలిటీ',
    lmsTitle: 'LMS, క్విజ్‌లు మరియు ప్రిన్సిపాల్ డ్యాష్‌బోర్డ్',
    operationsTitle: 'క్యాంపస్ ఆపరేషన్స్, లైబ్రరీ & క్లినిక్',
    publicSiteTitle: 'పబ్లిక్ స్కూల్ మైక్రోసైట్',
    principalDashboard: 'ప్రిన్సిపాల్ ఎగ్జిక్యూటివ్ డ్యాష్‌బోర్డ్',
    overview: 'అవలోకనం',
    attendance: 'హాజరు',
    students: 'విద్యార్థులు',
    fees: 'ఫీజులు & చెల్లింపులు',
    admissions: 'ప్రవేశాలు',
    communication: 'సమాచారం',
    greetingPrincipal: 'శుభోదయం, ప్రిన్సిపాల్ గారు',
    prioritiesSub: 'ఈ రోజు మీ దృష్టి అవసరమైన ముఖ్య అంశాలు ఇవి.',
    markAllPresent: 'అందరినీ హాజరుగా గుర్తించండి',
    reset: 'రీసెట్',
    prototypeBanner: 'దశ 0 ఇంటరాక్టివ్ ప్రోటోటైప్ · నమూనా డేటా మాత్రమే',
  },
  hi: {
    appName: 'CampusOS',
    tagline: 'स्कूल के दैनिक कार्यों को सरल बनाने वाला स्कूल ऑपरेटिंग सिस्टम।',
    erpTitle: 'स्कूल ERP कार्यक्षेत्र',
    superAdminTitle: 'सुपर एडमिन कंट्रोल प्लेन',
    portalTitle: 'अभिभावक एवं आवेदक पोर्टल',
    designSystemTitle: 'डिज़ाइन सिस्टम और सुगम्यता गैलरी',
    lmsTitle: 'LMS, क्विज़ और प्रधानाचार्य डैशबोर्ड',
    operationsTitle: 'कैंपस संचालन, लाइब्रेरी और क्लिनिक',
    publicSiteTitle: 'पब्लिक स्कूल माइक्रोसाइट',
    principalDashboard: 'प्रधानाचार्य कार्यकारी डैशबोर्ड',
    overview: 'सारांश',
    attendance: 'उपस्थिति',
    students: 'छात्र',
    fees: 'शुल्क और भुगतान',
    admissions: 'प्रवेश',
    communication: 'संचार',
    greetingPrincipal: 'सुप्रभात, प्रधानाचार्य जी',
    prioritiesSub: 'आज आपके ध्यान की आवश्यकता वाले प्रमुख कार्य यहाँ हैं।',
    markAllPresent: 'सभी को उपस्थित चिह्नित करें',
    reset: 'रीसेट करें',
    prototypeBanner: 'चरण 0 इंटरैक्टिव प्रोटोटाइप · केवल नमूना डेटा',
  },
};
