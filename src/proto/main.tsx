// A lab, not a screen: it renders the verdict stage in one state at a time so a
// screenshot can be taken of it. Nothing here ships to the app.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { VerdictStage, type StageVerdict } from '../components/VerdictStage';
import { OverviewStage, type OverviewCopy } from '../components/OverviewStage';
import { HomeEditorial } from '../components/HomeEditorial';
import { HomeGlass } from '../components/HomeGlass';
import { FamilyNeon } from '../components/FamilyNeon';
import { HistoryNeon } from '../components/HistoryNeon';
import { RadarNeon, type RadarEntry } from '../components/RadarNeon';
import { SettingsNeon } from '../components/SettingsNeon';
import { ScanNeon } from '../components/ScanNeon';
import type { HistoryRow } from '../components/HistoryNeon';
import { HomeNeon } from '../components/HomeNeon';
import { HomeRapport, type RecentCheck } from '../components/HomeRapport';
import { renderReasons } from '../lib/reasons';
import type { Language } from '../i18n';

const params = new URLSearchParams(window.location.search);
const state = (params.get('state') || 'dangerous') as 'dangerous' | 'suspicious' | 'safe' | 'noKnownSign' | 'unsure';
const language = (params.get('lang') || 'Arabic') as Language;
const theme = params.get('theme') === 'dark' ? 'dark' : 'light';
const screen = params.get('screen') || 'verdict';
const scanEmpty = params.get('empty') === '1';
const wide = params.get('wide') === '1';
const radarIndex = Number(params.get('i') ?? '0') || 0;

document.documentElement.classList.toggle('dark', theme === 'dark');
document.documentElement.lang = language === 'Arabic' ? 'ar' : language.slice(0, 2).toLowerCase();
document.documentElement.dir = language === 'Arabic' ? 'rtl' : 'ltr';

const codes = {
  dangerous: ['MSG_OTP_ASK', 'MSG_CREDENTIAL_ASK', 'MSG_ACCOUNT_THREAT', 'MSG_URGENCY', 'MSG_SHORTENER', 'NO_HTTPS'],
  suspicious: ['MSG_PARCEL_NOTICE', 'MSG_URGENCY', 'MSG_SHORTENER'],
  safe: [],
  noKnownSign: [],
  unsure: [],
};

const words: Record<string, Record<string, { headline: string; reason: string; nothing?: string; meta: string[]; marks?: string }>> = {
  dangerous: {
    Arabic: {
      headline: 'خطر مرتفع',
      reason: 'الرسالة تطلب رمز التحقق الذي وصلك برسالة نصية. لا بنك ولا شركة يطلب رمزاً وصل هكذا.',
      meta: ['رسالة', '21:36'],
    },
    Spanish: {
      headline: 'Riesgo alto',
      reason: 'El mensaje pide el código que te llegó por SMS. Ningún banco ni ninguna empresa lo pide.',
      meta: ['Mensaje', '21:36'],
    },
    Dutch: {
      headline: 'Hoog risico',
      reason: 'Het bericht vraagt om de code die je per sms kreeg. Geen bank en geen bedrijf vraagt daarom.',
      meta: ['Bericht', '21:36'],
    },
    French: {
      headline: 'Risque élevé',
      reason: 'Le message demande le code reçu par SMS. Aucune banque ni entreprise ne demande un tel code.',
      meta: ['Message', '21:36'],
    },
    English: {
      headline: 'High risk',
      reason: 'The message asks for the code that was texted to you. No bank and no company asks for one.',
      meta: ['Message', '21:36'],
    },
    German: {
      headline: 'Hohes Risiko',
      reason: 'Die Nachricht fragt nach dem Code, der dir per SMS geschickt wurde. Keine Bank und kein Unternehmen fragt danach.',
      meta: ['Nachricht', '21:36'],
    },
  },
  suspicious: {
    Arabic: {
      headline: 'مشبوه',
      reason: 'فيها رابط مختصر وطلب عاجل، ولم نجد فيها طلب رمز ولا طلب مال.',
      meta: ['رسالة', '20:04'],
    },
    Spanish: {
      headline: 'Sospechoso',
      reason: 'Trae un enlace acortado y una petición urgente, sin pedir un código ni dinero.',
      meta: ['Mensaje', '20:04'],
    },
    Dutch: {
      headline: 'Verdacht',
      reason: 'Het bevat een verkorte link en een dringende eis, zonder om een code of geld te vragen.',
      meta: ['Bericht', '20:04'],
    },
    French: {
      headline: 'Suspect',
      reason: 'Il contient un lien raccourci et une demande urgente, sans demande de code ni d’argent.',
      meta: ['Message', '20:04'],
    },
    English: {
      headline: 'Suspicious',
      reason: 'It carries a shortened link and an urgent demand, with no request for a code or for money.',
      meta: ['Message', '20:04'],
    },
    German: {
      headline: 'Verdächtig',
      reason: 'Sie enthält einen gekürzten Link und eine dringende Forderung, ohne nach einem Code oder Geld zu fragen.',
      meta: ['Nachricht', '20:04'],
    },
  },
  safe: {
    Arabic: {
      headline: 'سالم',
      reason: 'لم يجد أي فحص مشكلة.',
      nothing: 'لم يجد أي فحص مشكلة.',
      meta: ['رابط', '19:12'],
    },
    Spanish: {
      headline: 'Seguro',
      reason: 'Ninguna de las comprobaciones encontró un problema.',
      nothing: 'Ninguna de las comprobaciones encontró un problema.',
      meta: ['Enlace', '19:12'],
    },
    Dutch: {
      headline: 'Veilig',
      reason: 'Geen van de controles vond een probleem.',
      nothing: 'Geen van de controles vond een probleem.',
      meta: ['Link', '19:12'],
    },
    French: {
      headline: 'Sain',
      reason: 'Aucune des vérifications n’a trouvé de problème.',
      nothing: 'Aucune des vérifications n’a trouvé de problème.',
      meta: ['Lien', '19:12'],
    },
    English: {
      headline: 'Safe',
      reason: 'None of the checks found a problem.',
      nothing: 'None of the checks found a problem.',
      meta: ['Link', '19:12'],
    },
    German: {
      headline: 'Unbedenklich',
      reason: 'Keine der Prüfungen hat ein Problem gefunden.',
      meta: ['Link', '19:12'],
    },
  },
  noKnownSign: {
    Arabic: {
      headline: 'لا علامات خطر',
      reason: 'قرأنا الرسالة ولم نجد أي علامة خطر معروفة. هذا ليس ضماناً: ابق حذراً من أي طلب مفاجئ.',
      nothing: 'لم نجد أي علامة خطر معروفة.',
      meta: ['رسالة', '18:47'],
    },
    Spanish: {
      headline: 'Ninguna señal de peligro conocida',
      reason: 'Leímos el mensaje y no encontramos ninguna señal de peligro conocida. No es una garantía: sigue con cuidado ante cualquier petición repentina.',
      nothing: 'No encontramos ninguna señal de peligro conocida.',
      meta: ['Mensaje', '18:47'],
    },
    Dutch: {
      headline: 'Geen bekend waarschuwingssignaal',
      reason: 'We hebben het bericht gelezen en geen bekend waarschuwingssignaal gevonden. Dat is geen garantie: blijf voorzichtig bij elk plotseling verzoek.',
      nothing: 'Geen bekend waarschuwingssignaal gevonden.',
      meta: ['Bericht', '18:47'],
    },
    French: {
      headline: 'Aucun signe de danger connu',
      reason: 'Nous avons lu le message sans trouver de signe de danger connu. Ce n’est pas une garantie.',
      nothing: 'Aucun signe de danger connu n’a été trouvé.',
      meta: ['Message', '18:47'],
    },
    English: {
      headline: 'No known sign of danger',
      reason: 'We read the message and found no known sign of danger. That is not a guarantee: stay careful with any sudden request.',
      nothing: 'No known sign of danger was found.',
      meta: ['Message', '18:47'],
    },
    German: {
      headline: 'Kein bekanntes Warnzeichen',
      reason: 'Wir haben die Nachricht gelesen und kein bekanntes Warnzeichen gefunden. Das ist keine Garantie.',
      meta: ['Nachricht', '18:47'],
    },
  },
  unsure: {
    Arabic: {
      headline: 'لم نتمكن من التأكد',
      reason: 'لم نتمكن من التأكد من هذه الرسالة. كن حذراً قبل أن تردّ، أو تفتح رابطاً، أو ترسل مالاً، وتحقّق بنفسك من الشخص أو الشركة.',
      nothing: 'لم نستطع إتمام الفحص.',
      meta: ['رسالة', '17:20'],
    },
    French: {
      headline: 'Nous n’avons pas pu confirmer',
      reason: 'Nous n’avons pas pu confirmer ce message. Soyez prudent avant de répondre, d’ouvrir un lien ou d’envoyer de l’argent.',
      nothing: 'La vérification n’a pas pu aboutir.',
      meta: ['Message', '17:20'],
    },
    English: {
      headline: 'We could not confirm',
      reason: 'We could not confirm this message. Be careful before replying, opening a link or sending money, and check the person or the company yourself.',
      nothing: 'The check could not be completed.',
      meta: ['Message', '17:20'],
    },
    German: {
      headline: 'Wir konnten es nicht bestätigen',
      reason: 'Wir konnten diese Nachricht nicht bestätigen. Sei vorsichtig, bevor du antwortest, einen Link öffnest oder Geld sendest, und prüfe die Person oder das Unternehmen selbst.',
      meta: ['Nachricht', '17:20'],
    },
    Spanish: {
      headline: 'No pudimos confirmarlo',
      reason: 'No pudimos confirmar este mensaje. Ten cuidado antes de responder, abrir un enlace o enviar dinero, y compruébalo tú mismo con la persona o la empresa.',
      nothing: 'No se pudo completar la comprobación.',
      meta: ['Mensaje', '17:20'],
    },
    Dutch: {
      headline: 'We konden het niet bevestigen',
      reason: 'We konden dit bericht niet bevestigen. Wees voorzichtig voor je antwoordt, een link opent of geld stuurt, en controleer het zelf bij de persoon of het bedrijf.',
      nothing: 'De controle kon niet worden afgerond.',
      meta: ['Bericht', '17:20'],
    },
  },
};

const lookButton = theme === 'dark' ? { fill: '#F3F7FA', ink: '#070B10' } : { fill: '#0A1016', ink: '#FFFFFF' };

const stageVerdict: Record<string, StageVerdict> = {
  dangerous: 'dangerous',
  suspicious: 'suspicious',
  safe: 'safe',
  noKnownSign: 'safe',
  unsure: 'unknown',
};

const copy = words[state][language];
const findings = renderReasons(
  (codes[state as keyof typeof codes] || []).map((code) => ({ code, severity: 'medium' as const })),
  language,
  12,
);

const countTemplate: Record<string, string> = {
  Arabic: '{count} إشارات',
  French: '{count} constats',
  English: '{count} findings',
  German: '{count} Hinweise',
  Spanish: '{count} señales',
  Dutch: '{count} signalen',
};

const previews: Record<string, string> = {
  dangerous:
    'عزيزي العميل، تم إيقاف حسابك البنكي مؤقتاً. لتجنب إغلاقه أدخل رمز التحقق الذي وصلك الآن على الرابط: http://bit.ly/3xYzAbC وإلا سيتم خصم المبلغ خلال 24 ساعة.',
  suspicious:
    'طلبك متوقف في مركز التوصيل. أكّد العنوان خلال 24 ساعة عبر الرابط: http://bit.ly/4kPq2Zd',
  safe: 'example.com',
  noKnownSign: 'السلام عليكم، نلتقي غداً في الوقت المعتاد إن شاء الله.',
  unsure: 'مرحباً، أنا من شركة الاتصالات بخصوص عرض جديد على خطك.',
};


const overviewCopy: Record<string, OverviewCopy> = {
  Arabic: {
    eyebrow: 'هذا الأسبوع',
    checksUnit: 'فحوصات',
    checksEmpty: 'لا فحص بعد',
    dangerous: 'خطر',
    unconfirmed: 'لم نتأكد',
    circle: 'في الدائرة',
    circleEmpty: 'الدائرة فارغة',
    week: 'آخر سبعة أيام',
    days: ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'],
    primary: 'افحص شيئاً الآن',
    secondary: 'العائلة',
    lede: 'كل رقم هنا من صفوف محفوظة. لا درجة حماية ولا أيام محمية.',
  },
  English: {
    eyebrow: 'This week',
    checksUnit: 'checks',
    checksEmpty: 'no checks yet',
    dangerous: 'dangerous',
    unconfirmed: 'unconfirmed',
    circle: 'in the circle',
    circleEmpty: 'circle empty',
    week: 'The last seven days',
    days: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    primary: 'Check something now',
    secondary: 'Family',
    lede: 'Every figure here comes from rows that exist. No protection score, no days protected.',
  },
  French: {
    eyebrow: 'Cette semaine',
    checksUnit: 'vérifications',
    checksEmpty: 'aucune vérification',
    dangerous: 'dangereuses',
    unconfirmed: 'non confirmées',
    circle: 'dans le cercle',
    circleEmpty: 'cercle vide',
    week: 'Les sept derniers jours',
    days: ['D', 'L', 'M', 'M', 'J', 'V', 'S'],
    primary: 'Vérifier quelque chose',
    secondary: 'Famille',
    lede: 'Chaque chiffre vient de lignes qui existent. Pas de score de protection, pas de jours protégés.',
  },
  German: {
    eyebrow: 'Diese Woche',
    checksUnit: 'Prüfungen',
    checksEmpty: 'noch keine Prüfung',
    dangerous: 'gefährlich',
    unconfirmed: 'unbestätigt',
    circle: 'im Kreis',
    circleEmpty: 'Kreis leer',
    week: 'Die letzten sieben Tage',
    days: ['S', 'M', 'D', 'M', 'D', 'F', 'S'],
    primary: 'Jetzt etwas prüfen',
    secondary: 'Familie',
    lede: 'Jede Zahl hier stammt aus Zeilen, die es gibt. Kein Schutz-Score, keine geschützten Tage.',
  },
  Spanish: {
    eyebrow: 'Esta semana',
    checksUnit: 'comprobaciones',
    checksEmpty: 'aún no hay comprobaciones',
    dangerous: 'peligrosas',
    unconfirmed: 'sin confirmar',
    circle: 'en el círculo',
    circleEmpty: 'círculo vacío',
    week: 'Los últimos siete días',
    days: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
    primary: 'Comprobar algo ahora',
    secondary: 'Familia',
    lede: 'Cada cifra viene de filas que existen. Sin puntuación de protección ni días protegidos.',
  },
  Dutch: {
    eyebrow: 'Deze week',
    checksUnit: 'controles',
    checksEmpty: 'nog geen controles',
    dangerous: 'gevaarlijk',
    unconfirmed: 'onbevestigd',
    circle: 'in de kring',
    circleEmpty: 'kring leeg',
    week: 'De laatste zeven dagen',
    days: ['Z', 'M', 'D', 'W', 'D', 'V', 'Z'],
    primary: 'Nu iets controleren',
    secondary: 'Familie',
    lede: 'Elk cijfer komt uit rijen die bestaan. Geen beschermingsscore, geen beschermde dagen.',
  },
};

// The test account's own rows: seven checks this week, three dangerous, two
// unconfirmed, two with no known sign, and the circle is empty.
const realNumbers = { checks: 7, dangerous: 3, unconfirmed: 2, circle: 0 };
const realDays = [0, 0, 0, 0, 0, 0, 7];

// The test account's seven scan rows, as Supabase returns them. Times are the
// stored timestamps in the reader's timezone (Casablanca, UTC+1).
const realRecent: RecentCheck[] = [
  { label: '0x742d35Cc…e4438f44e', verdict: 'unknown', word: 'تعذر التحقق', time: '22:53' },
  { label: '0x742d35Cc…e4438f44e', verdict: 'unknown', word: 'تعذر التحقق', time: '22:53' },
  { label: 'طلب توصيل متوقف، يرجى تأكيد العنوان', verdict: 'safe', word: 'سالم', time: '22:53' },
  { label: 'تم إيقاف حسابك البنكي مؤقتاً', verdict: 'dangerous', word: 'خطر', time: '22:36' },
  { label: 'example.com', verdict: 'safe', word: 'سالم', time: '22:34' },
];

// The test account's seven stored checks, straight from scan_history.
const realHistory: HistoryRow[] = [
  { id: 'h1', time: '22:53', timeSec: '22:53:30', source: 'media', verdict: 'unknown', risk: 'medium', threat: 'none', preview: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e" },
  { id: 'h2', time: '22:53', timeSec: '22:53:29', source: 'media', verdict: 'unknown', risk: 'medium', threat: 'none', preview: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e" },
  { id: 'h3', time: '22:53', timeSec: '22:53:19', source: 'message', verdict: 'safe', risk: 'low', threat: 'none', preview: "مرحبا، عندك طلب توصيل متوقف. يرجى تأكيد العنوان عبر الرابط التالي خلال 24 ساعة وإلا سيُعاد الطلب." },
  { id: 'h4', time: '22:36', source: 'message', verdict: 'dangerous', risk: 'high', threat: 'phishing', preview: "عزيزي العميل، تم إيقاف حسابك البنكي مؤقتاً. لتجنب إغلاقه أدخل رمز التحقق الذي وصلك الآن على الرابط: http://bit.ly/3xYzAbC وإلا سيتم خصم المبلغ خلال 24 ساعة." },
  { id: 'h5', time: '22:35', source: 'message', verdict: 'dangerous', risk: 'high', threat: 'phishing', preview: "عزيزي العميل، تم إيقاف حسابك البنكي مؤقتاً. لتجنب إغلاقه أدخل رمز التحقق الذي وصلك الآن على الرابط: http://bit.ly/3xYzAbC وإلا سيتم خصم المبلغ خلال 24 ساعة." },
  { id: 'h6', time: '22:34', source: 'message', verdict: 'dangerous', risk: 'high', threat: 'phishing', preview: "عزيزي العميل، تم إيقاف حسابك البنكي مؤقتاً. لتجنب إغلاقه أدخل رمز التحقق الذي وصلك الآن على الرابط: http://bit.ly/3xYzAbC وإلا سيتم خصم المبلغ خلال 24 ساعة." },
  { id: 'h7', time: '22:34', source: 'url', verdict: 'safe', risk: 'low', threat: 'none', preview: "example.com" },
];

const radarEntries: RadarEntry[] = [
  {
    id: 'global-bank-call-spoofing',
    region: 'GLOBAL',
    title: 'مكالمة من «البنك» برقم البنك الحقيقي',
    what: 'مكالمة يظهر فيها اسم بنكك ورقمه المطبوع على بطاقتك، يخبرك المتصل بعملية مشبوهة ويطلب منك تحويل أموالك أو إعطاءه رمزًا.',
    channel: 'مكالمة هاتفية برقم مُنتحل.',
    tell: 'الرقم الظاهر على الشاشة لم يعد دليلًا؛ والبنك لا يطلب تحويل أموالك إلى حساب آخر ولا رمزًا تقوله بالهاتف.',
    action: 'أغلق المكالمة، واتصل ببنكك على الرقم المطبوع على بطاقتك أو من داخل تطبيقه الرسمي.',
    date: '17 دجنبر 2026',
    sources: ['Malwarebytes (نقلًا عن Resecurity)'],
  },
  {
    id: 'ma-fake-traffic-fine-sms',
    region: 'MA',
    title: 'رسالة «غرامة سير» مزيفة',
    what: 'رسالة نصية تقول إن عليك غرامة سير غير مؤداة وتطلب دفعها عبر رابط.',
    channel: 'SMS من رقم أجنبي (+44 أو +63 في الحالات المرصودة)، أحيانًا بتهديد بمتابعة قضائية أو حجز السيارة.',
    tell: 'الرابط ليس على نطاق .gov.ma؛ المواقع الرسمية للدولة المغربية كلها تحت .gov.ma، والرابط المزيف يجمع كلمات amendes وjustice وgov وينتهي بنطاق رخيص مثل .top. والجهة المذكورة لا ترسل روابط أداء.',
    action: 'لا تدفع من الرابط. اكتب amendes.justice.gov.ma بيدك أو استعمل تطبيق المخالفات الرسمي. لا تعطِ الرمز الذي يرسله بنكك. إن أدخلت معطيات بطاقتك، اتصل ببنكك على الرقم المطبوع على البطاقة.',
    date: '12 دجنبر 2026',
    sources: ['MaroCyber (تحليل بالعربية)', 'Le360 / تحذير DGSSI'],
  },
  {
    id: 'ma-fake-parcel-fee-sms',
    region: 'MA',
    title: 'رسالة «طردك في الانتظار» ورسوم توصيل صغيرة',
    what: 'رسالة تقول إن طردًا محجوز إلى أن تدفع رسوم توصيل صغيرة.',
    channel: 'SMS أو إشعار باسم شركة بريد أو توصيل، وأحيانًا بشعارها.',
    tell: 'مبلغ زهيد يُطلب بالبطاقة عبر رابط، والعنوان لا يطابق الشركة، واستعجال بأن الطرد سيُعاد اليوم. شركات التوصيل لا تطلب أداءات عبر رسائل عشوائية.',
    action: 'لا تضغط على الرابط. افتح تطبيق البائع أو الموقع الرسمي لشركة التوصيل بنفسك واستعمل رقم التتبع. لا تعطِ الرمز المؤقت في رسالة ولا في مكالمة.',
    date: '21 نونبر 2026',
    sources: ['MaroCyber (تحليل بالعربية)'],
  },
];

const radarStrip = [
  { id: 'global-bank-call-spoofing', title: 'مكالمة من «البنك» برقم البنك الحقيقي', meta: '17 دجنبر 2026' },
  { id: 'ma-fake-traffic-fine-sms', title: 'رسالة «غرامة سير» مزيفة', meta: '12 دجنبر 2026' },
];

const radarEdition = '20 دجنبر 2026';

const riskWords: Record<string, { dangerous: string; suspicious: string; safe: string; unsure: string }> = {
  Arabic: { dangerous: 'خطر عالٍ', suspicious: 'خطر متوسط', safe: 'خطر منخفض', unsure: 'لم نتأكد' },
  English: { dangerous: 'High risk', suspicious: 'Medium risk', safe: 'Low risk', unsure: 'Unconfirmed' },
  French: { dangerous: 'Risque élevé', suspicious: 'Risque moyen', safe: 'Risque faible', unsure: 'Non confirmé' },
  German: { dangerous: 'Hohes Risiko', suspicious: 'Mittleres Risiko', safe: 'Geringes Risiko', unsure: 'Nicht bestätigt' },
  Spanish: { dangerous: 'Riesgo alto', suspicious: 'Riesgo medio', safe: 'Riesgo bajo', unsure: 'Sin confirmar' },
  Dutch: { dangerous: 'Hoog risico', suspicious: 'Gemiddeld risico', safe: 'Laag risico', unsure: 'Niet bevestigd' },
};

const stage = (
  <div className={wide ? 'flex w-full flex-1 flex-col' : 'mx-auto flex w-full flex-1 flex-col sm:max-w-[680px] lg:max-w-[1180px]'} style={{ height: '100dvh' }}>
    {screen === 'scan' ? (
      <ScanNeon
        language={language}
        theme={theme}
        verdict={scanEmpty ? null : state === 'safe' || state === 'noKnownSign' ? 'safe' : state === 'suspicious' ? 'suspicious' : state === 'unsure' ? 'unknown' : 'dangerous'}
        verdictWord={words[state][language].headline}
        riskWord={(riskWords[language] ?? riskWords.English)[state === 'dangerous' ? 'dangerous' : state === 'suspicious' ? 'suspicious' : state === 'safe' || state === 'noKnownSign' ? 'safe' : 'unsure']}
        preview={previews[state]}
        meta={copy.meta}
        reasons={findings}
        wide={wide}
        lastCheck={{ label: `${realHistory[0].preview.slice(0, 6)}…${realHistory[0].preview.slice(-4)}`, verdict: realHistory[0].verdict, time: realHistory[0].time }}
        className="flex-1 rounded-none sm:rounded-[var(--r-xl)]"
      />
    ) : screen === 'settings' ? (
      <SettingsNeon
        language={language}
        theme={theme}
        name="Yassin"
        email="ui-review@sussbury.test"
        className="flex-1 rounded-none sm:rounded-[var(--r-xl)]"
      />
    ) : screen === 'radar' ? (
      <RadarNeon
        language={language}
        editionDate={radarEdition}
        entries={radarEntries}
        index={radarIndex}
        className="flex-1 rounded-none sm:rounded-[var(--r-xl)]"
      />
    ) : screen === 'history' ? (
      <HistoryNeon
        language={language}
        rows={realHistory}
        lastUpdate="22:53"
        className="flex-1 rounded-none sm:rounded-[var(--r-xl)]"
      />
    ) : screen === 'family' ? (
      <FamilyNeon
        language={language}
        members={0}
        alerts={0}
        lastCheck="22:53"
        contacts={[]}
        guardianLinked={false}
        className="flex-1 rounded-none sm:rounded-[var(--r-xl)]"
      />
    ) : screen === 'neon' ? (
      <HomeNeon
        numbers={realNumbers}
        days={realDays}
        recent={realRecent}
        copy={overviewCopy[language] ?? overviewCopy.English}
        language={language}
        radarItems={radarStrip}
        wide={wide}
        lastCheck="22:53"
        className="flex-1 rounded-none sm:rounded-[var(--r-xl)]"
        actions={
          <button
            type="button"
            className="inline-flex min-h-[46px] items-center justify-center px-6 text-[14px]"
            style={{ borderRadius: 16, background: `linear-gradient(180deg, #5CF7A6 0%, #22E07A 38%, #12B7B7 100%)`, color: '#04120C', fontWeight: 600, boxShadow: '0 0 26px -4px rgba(34,224,122,0.7)' }}
          >
            {overviewCopy[language]?.primary ?? 'Check'}
          </button>
        }
      />
    ) : screen === 'rapport' ? (
      <HomeRapport
        numbers={realNumbers}
        days={realDays}
        recent={realRecent}
        clear={2}
        copy={overviewCopy[language] ?? overviewCopy.English}
        language={language}
        className="flex-1 rounded-none sm:rounded-[var(--r-xl)]"
        actions={
          <>
            <button
              type="button"
              className="inline-flex min-h-[48px] items-center justify-center px-6 text-[14.5px] font-semibold"
              style={{
                background: 'linear-gradient(150deg, #FF7A59 0%, #E23B22 100%)',
                color: '#FFFFFF',
                borderRadius: 24,
                boxShadow: '0 14px 28px -14px rgba(226,59,34,0.7)',
              }}
            >
              {overviewCopy[language]?.primary ?? 'Check'}
            </button>
            <button
              type="button"
              className="inline-flex min-h-[48px] items-center justify-center px-6 text-[14.5px] font-medium"
              style={{
                background: 'rgba(255,255,255,0.8)',
                border: '1px solid rgba(28,26,23,0.14)',
                color: '#1C1A17',
                borderRadius: 24,
              }}
            >
              {overviewCopy[language]?.secondary ?? 'Family'}
            </button>
          </>
        }
      />
    ) : screen === 'glass' ? (
      <HomeGlass
        numbers={realNumbers}
        days={realDays}
        copy={overviewCopy[language] ?? overviewCopy.English}
        language={language}
        className="flex-1 rounded-none sm:rounded-[var(--r-xl)]"
        actions={
          <>
            <button
              type="button"
              className="inline-flex min-h-[48px] items-center justify-center px-6 text-[14.5px] font-semibold"
              style={{
                background: 'linear-gradient(158deg, #C4B5FD 0%, #8B5CF6 100%)',
                color: '#150B2E',
                borderRadius: 26,
                boxShadow: '0 16px 34px -14px rgba(139,92,246,0.85), inset 0 1px 0 rgba(255,255,255,0.55)',
              }}
            >
              {overviewCopy[language]?.primary ?? 'Check'}
            </button>
            <button
              type="button"
              className="inline-flex min-h-[48px] items-center justify-center px-6 text-[14.5px] font-medium"
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.14)',
                color: 'rgba(255,255,255,0.9)',
                borderRadius: 26,
              }}
            >
              {overviewCopy[language]?.secondary ?? 'Family'}
            </button>
          </>
        }
      />
    ) : screen === 'editorial' ? (
      <HomeEditorial
        numbers={realNumbers}
        days={realDays}
        copy={overviewCopy[language] ?? overviewCopy.English}
        language={language}
        className="flex-1 rounded-none sm:rounded-[var(--r-xl)]"
        actions={
          <>
            <button
              type="button"
              className="inline-flex min-h-[54px] items-center justify-center px-6 text-[15px] font-semibold"
              style={{ background: '#002FA7', color: '#F4F2E7', borderRadius: 28 }}
            >
              {overviewCopy[language]?.primary ?? 'Check'}
            </button>
            <button
              type="button"
              className="inline-flex min-h-[54px] items-center justify-center px-6 text-[15px] font-semibold"
              style={{ background: 'transparent', color: '#002FA7', border: '1px solid rgba(0,47,167,0.32)', borderRadius: 28 }}
            >
              {overviewCopy[language]?.secondary ?? 'Family'}
            </button>
          </>
        }
      />
    ) : screen === 'overview' ? (
      <OverviewStage
        numbers={realNumbers}
        days={realDays}
        copy={overviewCopy[language] ?? overviewCopy.English}
        language={language}
        theme={theme}
        className="flex-1 rounded-none sm:rounded-[var(--r-xl)]"
        actions={
          <>
            <button
              type="button"
              className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--r-md)] px-5 text-[15px] font-semibold"
              style={{ background: theme === 'dark' ? '#3BFFA6' : '#0B7A56', color: theme === 'dark' ? '#04120B' : '#FFFFFF' }}
            >
              {overviewCopy[language]?.primary ?? 'Check'}
            </button>
            <button
              type="button"
              className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--r-md)] border px-5 text-[15px] font-medium"
              style={{
                borderColor: theme === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(10,16,22,0.16)',
                color: theme === 'dark' ? '#F3F7FA' : '#0A1016',
              }}
            >
              {overviewCopy[language]?.secondary ?? 'Family'}
            </button>
          </>
        }
      />
    ) : (
      <VerdictStage
        verdict={stageVerdict[state]}
        language={language}
        theme={theme}
        headline={copy.headline}
        reason={copy.reason}
        findings={findings}
        countLabel={countTemplate[language] ?? '{count}'}
        preview={previews[state]}
        meta={copy.meta}
        className="flex-1 rounded-none sm:rounded-[var(--r-xl)]"
        actions={
          <>
            <button
              type="button"
              className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--r-md)] px-5 text-[15px] font-semibold"
              style={{ background: lookButton.fill, color: lookButton.ink }}
            >
              {language === 'Arabic'
                ? 'ما العمل الآن'
                : language === 'French'
                  ? 'Que faire maintenant'
                  : language === 'German'
                    ? 'Was jetzt zu tun ist'
                    : 'What to do now'}
            </button>
            <button
              type="button"
              className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--r-md)] border px-5 text-[15px] font-medium"
              style={{
                borderColor: theme === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(10,16,22,0.16)',
                color: theme === 'dark' ? '#F3F7FA' : '#0A1016',
              }}
            >
              {language === 'Arabic'
                ? 'افحص رسالة أخرى'
                : language === 'French'
                  ? 'Vérifier un autre message'
                  : language === 'German'
                    ? 'Weitere Nachricht prüfen'
                    : 'Check another message'}
            </button>
          </>
        }
      />
    )}
  </div>
);

createRoot(document.getElementById('root')!).render(<StrictMode>{stage}</StrictMode>);
