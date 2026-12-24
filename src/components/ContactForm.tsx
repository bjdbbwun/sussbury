// The one place a person can reach the operator.
//
// The settings screen, the about screen and the legal pages all point at the
// contact page in the app. This is the form behind it, and it works signed in
// and signed out: a person who has not made an account yet still has to be able
// to ask a question, report a wrong verdict, or ask for their data.
//
// It does not say "email sent". The deployment has no mail provider, so the
// screen says the message arrived - which is exactly what happened - and the
// button cannot promise more than the row it writes.

import { useState, type CSSProperties } from 'react';
import {
  CONTACT_BODY_MAX,
  CONTACT_EMAIL_MAX,
  CONTACT_SUBJECT_MAX,
  checkContactMessage,
} from '../lib/contact-message';
import { sendContactMessage } from '../lib/contact-send';
import { CTA, FAINT, GOLD_LIGHT, INK, MUTED } from './login-v3/tokens';
import { Icon } from './system/Icon';

type Lang = 'en' | 'ar' | 'fr' | 'es' | 'de' | 'nl';

const COPY: Record<Lang, {
  lead: string;
  subject: string;
  body: string;
  email: string;
  emailHint: string;
  send: string;
  sending: string;
  sent: string;
  failed: string;
  required: string;
  invalidEmail: string;
  tooMany: string;
  refused: string;
}> = {
  en: {
    lead: 'A question, a wrong verdict, something that does not work. Your message reaches the person who runs the app.',
    subject: 'Subject',
    body: 'Your message',
    email: 'Your email',
    emailHint: 'So the reply can reach you.',
    send: 'Send',
    sending: 'Sending…',
    sent: 'Your message arrived. Thank you.',
    failed: 'The message did not go through. Try again in a moment.',
    required: 'Write a subject and a message first.',
    invalidEmail: 'Write an email address a reply can reach.',
    tooMany: 'That is a lot of messages in one hour. Try again later.',
    refused: 'The message was not accepted. Check the subject and the message.',
  },
  ar: {
    lead: 'سؤال، أو حكم خاطئ، أو شيء لا يعمل. رسالتك تصل إلى من يشغّل التطبيق.',
    subject: 'الموضوع',
    body: 'رسالتك',
    email: 'بريدك الإلكتروني',
    emailHint: 'حتى يصل الرد إليك.',
    send: 'أرسل',
    sending: 'جارٍ الإرسال…',
    sent: 'وصلتنا رسالتك. شكرًا لك.',
    failed: 'لم تصل الرسالة. أعد المحاولة بعد قليل.',
    required: 'اكتب الموضوع والرسالة أولًا.',
    invalidEmail: 'اكتب بريدًا إلكترونيًا يمكن أن يصل إليه الرد.',
    tooMany: 'هذه رسائل كثيرة في ساعة واحدة. أعد المحاولة لاحقًا.',
    refused: 'لم تُقبل الرسالة. تحقّق من الموضوع والرسالة.',
  },
  fr: {
    lead: 'Une question, un verdict erroné, quelque chose qui ne marche pas. Votre message arrive à la personne qui gère l’application.',
    subject: 'Objet',
    body: 'Votre message',
    email: 'Votre adresse e-mail',
    emailHint: 'Pour que la réponse vous parvienne.',
    send: 'Envoyer',
    sending: 'Envoi…',
    sent: 'Votre message est arrivé. Merci.',
    failed: 'Le message n’est pas parti. Réessayez dans un instant.',
    required: 'Écrivez d’abord un objet et un message.',
    invalidEmail: 'Écrivez une adresse e-mail où une réponse peut arriver.',
    tooMany: 'Cela fait beaucoup de messages en une heure. Réessayez plus tard.',
    refused: 'Le message n’a pas été accepté. Vérifiez l’objet et le message.',
  },
  es: {
    lead: 'Una pregunta, un veredicto equivocado o algo que no funciona. Tu mensaje llega a quien mantiene la aplicación.',
    subject: 'Asunto',
    body: 'Tu mensaje',
    email: 'Tu correo electrónico',
    emailHint: 'Para que la respuesta te llegue.',
    send: 'Enviar',
    sending: 'Enviando…',
    sent: 'Tu mensaje ha llegado. Gracias.',
    failed: 'El mensaje no se envió. Inténtalo de nuevo en un momento.',
    required: 'Escribe primero un asunto y un mensaje.',
    invalidEmail: 'Escribe un correo al que pueda llegar una respuesta.',
    tooMany: 'Son muchos mensajes en una hora. Inténtalo más tarde.',
    refused: 'El mensaje no se aceptó. Revisa el asunto y el mensaje.',
  },
  de: {
    lead: 'Eine Frage, ein falsches Urteil oder etwas, das nicht funktioniert. Deine Nachricht erreicht die Person, die die App betreibt.',
    subject: 'Betreff',
    body: 'Deine Nachricht',
    email: 'Deine E-Mail-Adresse',
    emailHint: 'Damit die Antwort dich erreicht.',
    send: 'Senden',
    sending: 'Wird gesendet…',
    sent: 'Deine Nachricht ist angekommen. Danke.',
    failed: 'Die Nachricht ging nicht durch. Versuch es gleich noch einmal.',
    required: 'Schreib zuerst einen Betreff und eine Nachricht.',
    invalidEmail: 'Schreib eine E-Mail-Adresse, die eine Antwort erreicht.',
    tooMany: 'Das sind viele Nachrichten in einer Stunde. Versuch es später.',
    refused: 'Die Nachricht wurde nicht angenommen. Prüf Betreff und Nachricht.',
  },
  nl: {
    lead: 'Een vraag, een verkeerd oordeel of iets dat niet werkt. Je bericht komt bij degene die de app beheert.',
    subject: 'Onderwerp',
    body: 'Je bericht',
    email: 'Je e-mailadres',
    emailHint: 'Zodat het antwoord je bereikt.',
    send: 'Versturen',
    sending: 'Versturen…',
    sent: 'Je bericht is aangekomen. Dank je.',
    failed: 'Het bericht ging niet door. Probeer het zo opnieuw.',
    required: 'Schrijf eerst een onderwerp en een bericht.',
    invalidEmail: 'Schrijf een e-mailadres waar een antwoord kan aankomen.',
    tooMany: 'Dat zijn veel berichten in een uur. Probeer het later.',
    refused: 'Het bericht is niet aangenomen. Controleer onderwerp en bericht.',
  },
};

const LANG: Record<string, Lang> = {
  English: 'en',
  Arabic: 'ar',
  French: 'fr',
  Spanish: 'es',
  German: 'de',
  Dutch: 'nl',
};

export function ContactForm({
  language,
  signedIn = true,
  onSent,
  tone = 'sheet',
}: {
  language: string;
  /** A sender with no account has no address on file, so the form asks for one. */
  signedIn?: boolean;
  onSent?: () => void;
  /** 'page' is the public contact page, which is drawn dark like the front
      door; 'sheet' is the app's own surfaces, which follow the theme. */
  tone?: 'sheet' | 'page';
}) {
  const page = tone === 'page';
  const t = COPY[LANG[language] ?? 'en'];
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const [error, setError] = useState('');

  const submit = async () => {
    if (state === 'sending') return;
    const check = checkContactMessage({ subject, body, email, requireEmail: !signedIn });
    if (!check.ok) {
      setError(check.reason === 'invalid_email' || check.reason === 'email_required' ? t.invalidEmail : t.required);
      return;
    }
    setError('');
    setState('sending');
    const result = await sendContactMessage({
      subject: check.subject ?? '',
      body: check.body ?? '',
      email: check.email,
    });
    if (result === 'sent') {
      setState('sent');
      setSubject('');
      setBody('');
      onSent?.();
      return;
    }
    setState('failed');
    setError(result === 'too_many' ? t.tooMany : result === 'refused' ? t.refused : t.failed);
  };

  if (state === 'sent') {
    return (
      <div role="status" className="text-center">
        <span
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
          style={page ? { background: 'rgba(61,220,151,0.12)', border: '1px solid rgba(61,220,151,0.34)' } : undefined}
        >
          {page ? <Icon name="check_circle" size={24} color={GOLD_LIGHT} /> : null}
        </span>
        <p className={`text-[14px] leading-relaxed ${page ? 'mt-3' : ''} ${page ? '' : 'text-ink'}`} style={page ? { color: INK } : undefined}>
          {t.sent}
        </p>
      </div>
    );
  }

  // One field shape for both tones: the public page wears the front door's
  // field, the app's own sheets keep the theme's.
  const fieldStyle: CSSProperties | undefined = page
    ? { color: INK, background: 'rgba(255,255,255,0.022)', border: '1px solid rgba(255,255,255,0.13)' }
    : undefined;
  const fieldClass = page
    ? 'w-full rounded-[10px] px-3 text-[15px] outline-none'
    : 'w-full rounded-[12px] border border-line bg-surface px-3 py-2 text-[15px] text-ink outline-none focus:border-ink/40';
  const labelClass = page ? 'mb-1 block text-[11.5px]' : 'mb-1 block text-[12.5px] font-medium text-ink';
  const labelStyle = page ? { color: MUTED } : undefined;

  return (
    <div className={page ? 'space-y-3 text-start' : 'space-y-3 text-start'}>
      <p className="text-[13px] leading-relaxed" style={page ? { color: MUTED } : undefined}>
        <span className={page ? '' : 'text-muted'}>{t.lead}</span>
      </p>
      {signedIn ? null : (
        <label className="block">
          <span className={labelClass} style={labelStyle}>{t.email}</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            maxLength={CONTACT_EMAIL_MAX}
            dir="ltr"
            onChange={(event) => setEmail(event.target.value)}
            className={`${fieldClass} ${page ? 'h-11' : ''}`}
            style={fieldStyle}
          />
          <span className="mt-1 block text-[11px]" style={page ? { color: FAINT } : undefined}>
            <span className={page ? '' : 'text-muted'}>{t.emailHint}</span>
          </span>
        </label>
      )}
      <label className="block">
        <span className={labelClass} style={labelStyle}>{t.subject}</span>
        <input
          type="text"
          value={subject}
          maxLength={CONTACT_SUBJECT_MAX}
          onChange={(event) => setSubject(event.target.value)}
          className={`${fieldClass} ${page ? 'h-11' : ''}`}
          style={fieldStyle}
        />
      </label>
      <label className="block">
        <span className={labelClass} style={labelStyle}>{t.body}</span>
        <textarea
          value={body}
          maxLength={CONTACT_BODY_MAX}
          rows={page ? 6 : 5}
          onChange={(event) => setBody(event.target.value)}
          className={`${fieldClass} resize-y leading-relaxed ${page ? 'py-2.5' : ''}`}
          style={fieldStyle}
        />
      </label>
      {error ? (
        <p role="alert" className="text-[12.5px]" style={page ? { color: '#F3B7BF' } : undefined}>
          <span className={page ? '' : 'text-danger-ink'}>{error}</span>
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => void submit()}
        disabled={state === 'sending'}
        className={
          page
            ? 'flex h-[50px] w-full items-center justify-center rounded-[14px] text-[15px] font-semibold disabled:opacity-75'
            : 'w-full rounded-[12px] bg-accent px-4 py-3 text-[15px] font-semibold text-on-accent disabled:opacity-60'
        }
        style={page ? { background: CTA, color: '#04140D', boxShadow: '0 20px 44px -24px rgba(61,220,151,0.55)' } : undefined}
      >
        {state === 'sending' ? t.sending : t.send}
      </button>
    </div>
  );
}
