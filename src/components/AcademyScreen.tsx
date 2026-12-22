// Academy: the three things a person needs to read a verdict and act on it.
//
// It is short on purpose. Every line is tied to what the engine actually does or
// to a rule that is true whoever you are - nothing here is a statistic, a
// guarantee, or advice invented to fill the screen.

const C = {
  surface: '#202423',
  line: '#2B2E2D',
  ink: '#F2F5F3',
  ink2: '#AEB7B3',
  ink3: '#939C98',
  safe: '#4FDDA0',
  warn: '#F0B24A',
  danger: '#FF7A6B',
};

type Lang = 'ar' | 'en';
const LANG: Record<string, Lang> = { Arabic: 'ar', English: 'en' };

const COPY: Record<Lang, {
  title: string;
  sub: string;
  readTitle: string;
  read: { word: string; ink: string; body: string }[];
  neverTitle: string;
  never: string[];
  doubtTitle: string;
  doubt: string[];
}> = {
  ar: {
    title: 'الأكاديمية',
    sub: 'تعلّم وحماية',
    readTitle: 'كيف تقرأ الحكم',
    read: [
      { word: 'لم نجد دليلًا', ink: C.safe, body: 'لم نجد ما يدين هذا في القوائم والفحوصات التي نستعملها. هذا ليس ضمانًا: ابقَ حذرًا ولا تعطِ معلومات ولا مالًا.' },
      { word: 'مشبوه', ink: C.warn, body: 'كاين علامات كتستاهل الحذر: نطاق جديد، أو اسم قريب من اسم معروف، أو صفحة كتطلب شي حاجة قبل ما تعطي أي حاجة.' },
      { word: 'خطير', ink: C.danger, body: 'العلامات كتطابق احتيالًا معروفًا. ما تفتحش الرابط، وما تعطيش أي معلومة، وما ترسلش مالًا.' },
    ],
    neverTitle: 'ما تعطيش هاد الحوايج أبدًا',
    never: ['كلمة المرور', 'رمز التحقق (OTP)', 'معلومات البطاقة البنكية', 'الكود السري ديال البطاقة'],
    doubtTitle: 'إلا شكيتي',
    doubt: [
      'ما تضغطش على الرابط اللي وصلك.',
      'تحقق من المرسل بقناة أخرى تعرفها: رقم كتعرفو، ولا الفرع ديال البنك.',
      'أبلغ من التطبيق ولا من القناة الرسمية.',
    ],
  },
  en: {
    title: 'Academy',
    sub: 'Learn and stay safe',
    readTitle: 'How to read a verdict',
    read: [
      { word: 'Nothing found', ink: C.safe, body: 'We found nothing against this in the lists and checks we use. That is not a guarantee: stay careful and give no information and no money.' },
      { word: 'Suspicious', ink: C.warn, body: 'There are signs worth caution: a new domain, a name close to a known one, or a page asking for something before giving anything.' },
      { word: 'Dangerous', ink: C.danger, body: 'The signs match a known scam. Do not open the link, give no information, and send no money.' },
    ],
    neverTitle: 'Never give these',
    never: ['Your password', 'The verification code (OTP)', 'Card details', 'Your card PIN'],
    doubtTitle: 'If you are unsure',
    doubt: [
      'Do not press the link that arrived.',
      'Check the sender another way you already trust: a number you know, or your bank branch.',
      'Report it from the app or through the official channel.',
    ],
  },
};

export function AcademyScreen({ language }: { language: string }) {
  const t = COPY[LANG[language] ?? 'ar'];

  return (
    <div className="space-y-4 pb-6" style={{ color: C.ink }}>
      <header>
                <p className="text-[13px]" style={{ color: C.ink2 }}>{t.sub}</p>
      </header>

      <section className="rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        <h2 className="text-[14px] font-bold">{t.readTitle}</h2>
        <ul className="mt-3 space-y-3">
          {t.read.map((item) => (
            <li key={item.word}>
              <p className="flex items-center gap-2 text-[13.5px] font-semibold" style={{ color: item.ink }}>
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: item.ink }} />
                {item.word}
              </p>
              <p className="mt-1 text-[13px] leading-[1.75]" style={{ color: C.ink2 }}>{item.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        <h2 className="text-[14px] font-bold">{t.neverTitle}</h2>
        <ul className="mt-2 space-y-1.5">
          {t.never.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[13px] leading-[1.7]" style={{ color: C.ink2 }}>
              <span aria-hidden className="mt-[7px] h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: C.danger }} />
              {item}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        <h2 className="text-[14px] font-bold">{t.doubtTitle}</h2>
        <ol className="mt-2 space-y-1.5">
          {t.doubt.map((item, index) => (
            <li key={index} className="flex items-start gap-2 text-[13px] leading-[1.7]" style={{ color: C.ink2 }}>
              <span aria-hidden className="tabular-nums" style={{ color: C.ink3 }}>{index + 1}.</span>
              {item}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
