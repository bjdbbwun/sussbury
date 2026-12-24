// The radar's reviewed entries, as they were written.
//
// These are the three the project has actually reviewed: each one names what the
// scam is, how a person recognises it, what to do, when it was written and who
// reported it. They live here because `radar_candidates` in the database is the
// intake for the collector and is empty until a run is reviewed, and a screen
// that shows nothing is a screen that looks broken.
//
// Nothing is added here without a source. A new entry comes from the collector,
// is reviewed, and then either lands in the table or is written here with the
// outlet it came from.

export interface RadarEntry {
  id: string;
  region: 'MA' | 'GLOBAL';
  title: string;
  /** What the scam is, in one paragraph. */
  what: string;
  /** The mark a person can recognise it by. */
  tell: string;
  /** What to do, in the order to do it. */
  action: string;
  date: string;
  sources: string[];
  /** The glyph the row wears, from the app's one icon family. */
  icon: 'shield' | 'description' | 'local_shipping' | 'call' | 'link' | 'warning';
}

export const RADAR_ENTRIES: RadarEntry[] = [
  {
    id: 'global-bank-call-spoofing',
    region: 'GLOBAL',
    title: 'مكالمة من «البنك» برقم البنك الحقيقي',
    what: 'مكالمة يظهر فيها اسم بنكك ورقمه المطبوع على بطاقتك، يخبرك المتصل بعملية مشبوهة ويطلب منك تحويل أموالك أو إعطاءه رمزًا.',
    tell: 'الرقم الظاهر على الشاشة لم يعد دليلًا؛ والبنك لا يطلب تحويل أموالك إلى حساب آخر ولا رمزًا تقوله بالهاتف.',
    action: 'أغلق المكالمة، واتصل ببنكك على الرقم المطبوع على بطاقتك أو من داخل تطبيقه الرسمي.',
    date: '17 ديسمبر 2026',
    sources: ['Malwarebytes (نقلًا عن Resecurity)'],
    icon: 'call',
  },
  {
    id: 'ma-fake-traffic-fine-sms',
    region: 'MA',
    title: 'رسالة «غرامة سير» مزيفة',
    what: 'رسالة نصية تقول إن عليك غرامة سير غير مؤداة وتطلب دفعها عبر رابط.',
    tell: 'الرابط ليس على نطاق .gov.ma؛ المواقع الرسمية للدولة المغربية كلها تحت .gov.ma، والرابط المزيف يجمع كلمات amendes وjustice وgov وينتهي بنطاق رخيص مثل .top. والجهة المذكورة لا ترسل روابط أداء.',
    action: 'لا تدفع من الرابط. اكتب amendes.justice.gov.ma بيدك أو استعمل تطبيق المخالفات الرسمي. لا تعطِ الرمز الذي يرسله بنكك. إن أدخلت معطيات بطاقتك، اتصل ببنكك على الرقم المطبوع على البطاقة.',
    date: '12 ديسمبر 2026',
    sources: ['MaroCyber (تحليل بالعربية)', 'Le360 / تحذير DGSSI'],
    icon: 'description',
  },
  {
    id: 'ma-fake-parcel-fee-sms',
    region: 'MA',
    title: 'رسالة «طردك في الانتظار» ورسوم توصيل صغيرة',
    what: 'رسالة تقول إن طردًا محجوز إلى أن تدفع رسوم توصيل صغيرة.',
    tell: 'مبلغ زهيد يُطلب بالبطاقة عبر رابط، والعنوان لا يطابق الشركة، واستعجال بأن الطرد سيُعاد اليوم. شركات التوصيل لا تطلب أداءات عبر رسائل عشوائية.',
    action: 'لا تضغط على الرابط. افتح تطبيق البائع أو الموقع الرسمي لشركة التوصيل بنفسك واستعمل رقم التتبع. لا تعطِ الرمز المؤقت في رسالة ولا في مكالمة.',
    date: '21 نوفمبر 2026',
    sources: ['MaroCyber (تحليل بالعربية)'],
    icon: 'local_shipping',
  },
];
