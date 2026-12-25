// Academy: the three things a person needs to read a verdict and act on it.
//
// It is short on purpose. Every line is tied to what the engine actually does or
// to a rule that is true whoever you are - nothing here is a statistic, a
// guarantee, or advice invented to fill the screen.

const C = {
  surface: 'var(--surface)',
  line: 'var(--line)',
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  ink3: 'var(--faint)',
  safe: 'var(--safe-ink)',
  warn: 'var(--warn-ink)',
  danger: 'var(--danger-ink)',
};

type Lang = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';
const LANG: Record<string, Lang> = { Arabic: 'ar', English: 'en', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl' };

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
      { word: 'لم نجد دليلًا', ink: C.safe, body: 'لم نجد ما يدين هذا في القوائم والفحوصات التي نستخدمها. هذا ليس ضمانًا: ابقَ حذرًا ولا تعطِ معلومات ولا مالًا.' },
      { word: 'مشبوه', ink: C.warn, body: 'هناك علامات تستدعي الحذر: نطاق جديد، أو اسم قريب من اسم معروف، أو صفحة تطلب شيئًا قبل أن تعطي أي شيء.' },
      { word: 'خطير', ink: C.danger, body: 'العلامات تطابق احتيالًا معروفًا. لا تفتح الرابط، ولا تعطِ أي معلومة، ولا ترسل مالًا.' },
    ],
    neverTitle: 'ما لا يجب أن تعطيه أبدًا',
    never: ['كلمة المرور', 'رمز التحقق (OTP)', 'معلومات البطاقة البنكية', 'الرمز السري للبطاقة'],
    doubtTitle: 'إذا شككت',
    doubt: [
      'لا تضغط على الرابط الذي وصلك.',
      'تحقق من المرسل بقناة أخرى تعرفها: رقم تعرفه، أو فرع البنك.',
      'أبلغ من التطبيق أو من القناة الرسمية.',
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
  fr: {
    title: 'Académie',
    sub: 'Apprendre et se protéger',
    readTitle: 'Comment lire un verdict',
    read: [
      { word: 'Rien trouvé', ink: C.safe, body: 'Nous n’avons rien trouvé contre cela dans les listes et les contrôles que nous utilisons. Ce n’est pas une garantie : restez prudent et ne donnez ni information ni argent.' },
      { word: 'Suspect', ink: C.warn, body: 'Il y a des signes qui appellent à la prudence : un domaine récent, un nom proche d’un nom connu, ou une page qui demande quelque chose avant d’avoir donné quoi que ce soit.' },
      { word: 'Dangereux', ink: C.danger, body: 'Les signes correspondent à une arnaque connue. N’ouvrez pas le lien, ne donnez aucune information et n’envoyez pas d’argent.' },
    ],
    neverTitle: 'Ce qu’il ne faut jamais donner',
    never: ['Votre mot de passe', 'Le code de vérification (OTP)', 'Les informations de votre carte', 'Le code secret de votre carte'],
    doubtTitle: 'Si vous avez un doute',
    doubt: [
      'Ne pressez pas le lien reçu.',
      'Vérifiez l’expéditeur par un autre moyen que vous connaissez : un numéro que vous connaissez, ou votre agence bancaire.',
      'Signalez-le depuis l’application ou par le canal officiel.',
    ],
  },
  es: {
    title: 'Academia',
    sub: 'Aprender y protegerse',
    readTitle: 'Cómo leer un veredicto',
    read: [
      { word: 'Nada encontrado', ink: C.safe, body: 'No hemos encontrado nada en contra de esto en las listas y comprobaciones que usamos. No es una garantía: mantente atento y no des información ni dinero.' },
      { word: 'Sospechoso', ink: C.warn, body: 'Hay señales que piden cuidado: un dominio nuevo, un nombre parecido a uno conocido, o una página que pide algo antes de dar nada.' },
      { word: 'Peligroso', ink: C.danger, body: 'Las señales coinciden con una estafa conocida. No abras el enlace, no des ninguna información y no envíes dinero.' },
    ],
    neverTitle: 'Lo que nunca debes dar',
    never: ['Tu contraseña', 'El código de verificación (OTP)', 'Los datos de tu tarjeta', 'El PIN de tu tarjeta'],
    doubtTitle: 'Si tienes dudas',
    doubt: [
      'No pulses el enlace que llegó.',
      'Comprueba al remitente por otra vía que ya conozcas: un número que conozcas, o tu sucursal bancaria.',
      'Denúncialo desde la aplicación o por el canal oficial.',
    ],
  },
  de: {
    title: 'Akademie',
    sub: 'Lernen und sich schützen',
    readTitle: 'Wie man ein Urteil liest',
    read: [
      { word: 'Nichts gefunden', ink: C.safe, body: 'Wir haben in den Listen und Prüfungen, die wir nutzen, nichts dagegen gefunden. Das ist keine Garantie: bleiben Sie aufmerksam und geben Sie keine Informationen und kein Geld.' },
      { word: 'Verdächtig', ink: C.warn, body: 'Es gibt Zeichen, die zur Vorsicht mahnen: eine neue Domain, ein Name nahe an einem bekannten, oder eine Seite, die etwas verlangt, bevor sie etwas gibt.' },
      { word: 'Gefährlich', ink: C.danger, body: 'Die Zeichen passen zu einem bekannten Betrug. Öffnen Sie den Link nicht, geben Sie keine Informationen und senden Sie kein Geld.' },
    ],
    neverTitle: 'Was Sie niemals herausgeben sollten',
    never: ['Ihr Passwort', 'Den Bestätigungscode (OTP)', 'Ihre Kartendaten', 'Ihre Karten-PIN'],
    doubtTitle: 'Wenn Sie unsicher sind',
    doubt: [
      'Drücken Sie nicht auf den erhaltenen Link.',
      'Prüfen Sie den Absender über einen anderen Weg, den Sie kennen: eine Nummer, die Sie kennen, oder Ihre Bankfiliale.',
      'Melden Sie es in der App oder über den offiziellen Kanal.',
    ],
  },
  nl: {
    title: 'Academie',
    sub: 'Leren en jezelf beschermen',
    readTitle: 'Hoe je een oordeel leest',
    read: [
      { word: 'Niets gevonden', ink: C.safe, body: 'We hebben hier niets tegen gevonden in de lijsten en controles die we gebruiken. Dat is geen garantie: blijf oplettend en geef geen gegevens en geen geld.' },
      { word: 'Verdacht', ink: C.warn, body: 'Er zijn tekenen die om voorzichtigheid vragen: een nieuw domein, een naam die dicht bij een bekende ligt, of een pagina die iets vraagt voordat ze iets geeft.' },
      { word: 'Gevaarlijk', ink: C.danger, body: 'De tekenen passen bij een bekende oplichting. Open de link niet, geef geen gegevens en stuur geen geld.' },
    ],
    neverTitle: 'Wat je nooit moet geven',
    never: ['Je wachtwoord', 'De verificatiecode (OTP)', 'De gegevens van je kaart', 'De pincode van je kaart'],
    doubtTitle: 'Als je twijfelt',
    doubt: [
      'Druk niet op de link die binnenkwam.',
      'Controleer de afzender via een andere weg die je al kent: een nummer dat je kent, of je bankkantoor.',
      'Meld het via de app of via het officiële kanaal.',
    ],
  },
};

export function AcademyScreen({ language }: { language: string }) {
  const t = COPY[LANG[language] ?? 'ar'];

  return (
    <div className="space-y-4 pb-6 pt-2" style={{ color: C.ink }}>
      <header>
                <p className="text-[13px]" style={{ color: C.ink2 }}>{t.sub}</p>
      </header>

      <section className="rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        <h2 className="text-[14px] font-semibold">{t.readTitle}</h2>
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
        <h2 className="text-[14px] font-semibold">{t.neverTitle}</h2>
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
        <h2 className="text-[14px] font-semibold">{t.doubtTitle}</h2>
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
