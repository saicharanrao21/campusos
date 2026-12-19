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
  workspacesTitle: string;
  principalDashboard: string;
  overview: string;
  attendance: string;
  students: string;
  fees: string;
  admissions: string;
  communication: string;
  hrPayroll: string;
  transport: string;
  exams: string;
  reports: string;
  settings: string;
  greetingPrincipal: string;
  prioritiesSub: string;
  markAllPresent: string;
  reset: string;
  saveChanges: string;
  cancel: string;
  retry: string;
  loading: string;
  emptyState: string;
  requiredField: string;
  permissionDenied: string;
  offlineNotice: string;
  prototypeBanner: string;
  liveQueuesTitle: string;
  openQueueLabel: string;
  deadLetterTitle: string;
  replayEventLabel: string;
  procurementTitle: string;
  recruitmentTitle: string;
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
    workspacesTitle: 'Role-Based ERP Workspaces',
    principalDashboard: 'Principal Executive Dashboard',
    overview: 'Overview',
    attendance: 'Attendance',
    students: 'Students',
    fees: 'Fees & Payments',
    admissions: 'Admissions',
    communication: 'Communication',
    hrPayroll: 'HR & Payroll',
    transport: 'Transport & Fleet',
    exams: 'Exams & Results',
    reports: 'Reports & Analytics',
    settings: 'Settings & Security',
    greetingPrincipal: 'Good morning, Principal',
    prioritiesSub: 'Here is what needs your attention today.',
    markAllPresent: 'Mark all present',
    reset: 'Reset',
    saveChanges: 'Save changes',
    cancel: 'Cancel',
    retry: 'Retry',
    loading: 'Loading live records…',
    emptyState: 'No records found yet.',
    requiredField: 'This field is required.',
    permissionDenied: 'You do not have permission to view this resource.',
    offlineNotice: 'You appear to be offline. Changes will sync when reconnected.',
    prototypeBanner: 'Multi-tenant PostgreSQL RLS + REST API live · External gateways remain Config Required until keys are provisioned',
    liveQueuesTitle: 'Live Actionable Queues',
    openQueueLabel: 'Open module',
    deadLetterTitle: 'Outbox Dead-Letter Queue',
    replayEventLabel: 'Replay Event',
    procurementTitle: 'Procurement (PR / PO / GRN)',
    recruitmentTitle: 'HR Recruitment Pipeline',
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
    workspacesTitle: 'పాత్ర ఆధారిత ERP కార్యక్షేత్రాలు',
    principalDashboard: 'ప్రిన్సిపాల్ ఎగ్జిక్యూటివ్ డ్యాష్‌బోర్డ్',
    overview: 'అవలోకనం',
    attendance: 'హాజరు',
    students: 'విద్యార్థులు',
    fees: 'ఫీజులు & చెల్లింపులు',
    admissions: 'ప్రవేశాలు',
    communication: 'సమాచారం',
    hrPayroll: 'HR & జీతాల నిర్వహణ',
    transport: 'రవాణా & బస్సులు',
    exams: 'పరీక్షలు & ఫలితాలు',
    reports: 'నివేదికలు & విశ్లేషణలు',
    settings: 'సెట్టింగ్‌లు & భద్రత',
    greetingPrincipal: 'శుభోదయం, ప్రిన్సిపాల్ గారు',
    prioritiesSub: 'ఈ రోజు మీ దృష్టి అవసరమైన ముఖ్య అంశాలు ఇవి.',
    markAllPresent: 'అందరినీ హాజరుగా గుర్తించండి',
    reset: 'రీసెట్',
    saveChanges: 'మార్పులను సేవ్ చేయండి',
    cancel: 'రద్దు చేయండి',
    retry: 'మళ్లీ ప్రయత్నించండి',
    loading: 'లైవ్ డేటా లోడ్ అవుతోంది…',
    emptyState: 'ఇంకా రికార్డులు అందుబాటులో లేవు.',
    requiredField: 'ఈ ఫీల్డ్ తప్పనిసరి.',
    permissionDenied: 'ఈ వనరును చూడటానికి మీకు అనుమతి లేదు.',
    offlineNotice: 'మీరు ఆఫ్‌లైన్‌లో ఉన్నారు. నెట్‌వర్క్ వచ్చినప్పుడు మార్పులు సింక్ అవుతాయి.',
    prototypeBanner: 'మల్టీ-టెనెంట్ PostgreSQL RLS + REST API లైవ్ · బాహ్య గేట్‌వే కీలు ఇంకా కాన్ఫిగర్ చేయబడలేదు',
    liveQueuesTitle: 'లైవ్ కార్యనిర్వాహక క్యూలు',
    openQueueLabel: 'మాడ్యూల్ తెరవండి',
    deadLetterTitle: 'అవుట్‌బాక్స్ డెడ్-లెటర్ క్యూ',
    replayEventLabel: 'ఈవెంట్ మళ్లీ పంపండి',
    procurementTitle: 'కొనుగోళ్లు (PR / PO / GRN)',
    recruitmentTitle: 'HR నియామక పైప్‌లైన్',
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
    workspacesTitle: 'भूमिका-आधारित ERP कार्यक्षेत्र',
    principalDashboard: 'प्रधानाचार्य कार्यकारी डैशबोर्ड',
    overview: 'सारांश',
    attendance: 'उपस्थिति',
    students: 'छात्र',
    fees: 'शुल्क और भुगतान',
    admissions: 'प्रवेश',
    communication: 'संचार',
    hrPayroll: 'मानव संसाधन और वेतन',
    transport: 'परिवहन और बस बेड़ा',
    exams: 'परीक्षा और परिणाम',
    reports: 'रिपोर्ट और विश्लेषण',
    settings: 'सेटिंग्स और सुरक्षा',
    greetingPrincipal: 'सुप्रभात, प्रधानाचार्य जी',
    prioritiesSub: 'आज आपके ध्यान की आवश्यकता वाले प्रमुख कार्य यहाँ हैं।',
    markAllPresent: 'सभी को उपस्थित चिह्नित करें',
    reset: 'रीसेट करें',
    saveChanges: 'परिवर्तन सहेजें',
    cancel: 'रद्द करें',
    retry: 'पुनः प्रयास करें',
    loading: 'लाइव रिकॉर्ड लोड हो रहे हैं…',
    emptyState: 'अभी कोई रिकॉर्ड उपलब्ध नहीं है।',
    requiredField: 'यह फ़ील्ड अनिवार्य है।',
    permissionDenied: 'इस संसाधन को देखने की अनुमति आपके पास नहीं है।',
    offlineNotice: 'आप ऑफ़लाइन हैं। कनेक्ट होने पर परिवर्तन सिंक हो जाएँगे।',
    prototypeBanner: 'मल्टी-टेनेंट PostgreSQL RLS + REST API लाइव · बाहरी गेटवे कुंजियाँ अभी कॉन्फ़िगर नहीं की गई हैं',
    liveQueuesTitle: 'लाइव कार्य कतारें',
    openQueueLabel: 'मॉड्यूल खोलें',
    deadLetterTitle: 'आउटबॉक्स डेड-लेटर कतार',
    replayEventLabel: 'इवेंट रीप्ले करें',
    procurementTitle: 'खरीद (PR / PO / GRN)',
    recruitmentTitle: 'HR भर्ती पाइपलाइन',
  },
};
