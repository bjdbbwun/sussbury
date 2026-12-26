import { APP_VERSION } from '../lib/version';

// About: the mark, the version, and the three documents that already exist.
// No claims about protection, no numbers that nothing measures.

const C = { surface: 'var(--surface)', line: 'var(--line)', ink: 'var(--ink)', ink2: 'var(--muted)', ink3: 'var(--faint)' };

const COPY: Record<string, Record<string, string>> = {
  ar: {
    line: 'ثِق. اكتشف. احمِ.',
    version: 'الإصدار',
    privacy: 'سياسة الخصوصية',
    terms: 'شروط الخدمة',
    help: 'مساعدة ودعم',
    contact: 'تواصل معنا',
  },
  en: {
    line: 'Trust. Detect. Protect.',
    version: 'Version',
    privacy: 'Privacy policy',
    terms: 'Terms of service',
    help: 'Help and support',
    contact: 'Contact us',
  },
  fr: {
    line: 'Faire confiance. Détecter. Protéger.',
    version: 'Version',
    privacy: 'Politique de confidentialité',
    terms: 'Conditions d’utilisation',
    help: 'Aide et support',
    contact: 'Nous écrire',
  },
  es: {
    line: 'Confiar. Detectar. Proteger.',
    version: 'Versión',
    privacy: 'Política de privacidad',
    terms: 'Términos de servicio',
    help: 'Ayuda y soporte',
    contact: 'Escríbenos',
  },
  de: {
    line: 'Vertrauen. Erkennen. Schützen.',
    version: 'Version',
    privacy: 'Datenschutzerklärung',
    terms: 'Nutzungsbedingungen',
    help: 'Hilfe und Support',
    contact: 'Schreib uns',
  },
  nl: {
    line: 'Vertrouwen. Opsporen. Beschermen.',
    version: 'Versie',
    privacy: 'Privacybeleid',
    terms: 'Gebruiksvoorwaarden',
    help: 'Hulp en ondersteuning',
    contact: 'Schrijf ons',
  },
};

export function AboutScreen({ language }: { language: string }) {
  const t = COPY[language === 'Arabic' ? 'ar' : 'en'];
  const links = [
    { label: t.privacy, href: '/privacy' },
    { label: t.terms, href: '/terms' },
    { label: t.help, href: '/contact' },
  ];

  return (
    <div className="space-y-4 pb-6" style={{ color: C.ink }}>
      <section className="flex flex-col items-center rounded-[20px] p-6" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        <img src="/brand/tersok/mark.svg" alt="" className="h-16 w-auto select-none" />
        <p className="mt-3 text-[18px] font-semibold">Tersok</p>
        <p className="mt-1 text-[12.5px]" style={{ color: C.ink2 }}>{t.line}</p>
        <p className="mt-3 text-[12px]" style={{ color: C.ink3 }}>{t.version} {APP_VERSION}</p>
      </section>

      <section className="overflow-hidden rounded-[20px]" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        {links.map((link, index) => (
          <a
            key={link.href}
            href={link.href}
            className="flex items-center justify-between px-4 py-3.5 text-[14px]"
            style={{ borderTop: index === 0 ? 'none' : `1px solid ${C.line}`, color: C.ink }}
          >
            {link.label}
            <span aria-hidden style={{ color: C.ink3 }}>›</span>
          </a>
        ))}
      </section>
    </div>
  );
}
