// The one place a person can reach the operator.
//
// The settings screen and the legal pages both point at "the contact page in
// the app". Until now there was nothing behind that sentence. This is a real
// form with a real destination: the message is stored and the owner reads it.
//
// It does not say "email sent". The deployment has no mail provider, so the
// screen says the message arrived - which is exactly what happened - and the
// button cannot promise more than the row it writes.

import { useState } from 'react';
import { getAuthHeaders } from '../lib/api';
import { CONTACT_BODY_MAX, CONTACT_SUBJECT_MAX } from '../lib/contact-message';

type Lang = 'en' | 'ar' | 'fr' | 'es' | 'de' | 'nl';

const COPY: Record<Lang, {
  title: string;
  lead: string;
  subject: string;
  body: string;
  send: string;
  sending: string;
  sent: string;
  failed: string;
  required: string;
}> = {
  en: {
    title: 'Write to us',
    lead: 'A question, a wrong verdict, something that does not work. Your message reaches the person who runs the app.',
    subject: 'Subject',
    body: 'Your message',
    send: 'Send',
    sending: 'Sending…',
    sent: 'Your message arrived. Thank you.',
    failed: 'The message did not go through. Try again in a moment.',
    required: 'Write a subject and a message first.',
  },
  ar: {
    title: 'راسلنا',
    lead: 'سؤال، أو حكم خاطئ، أو شيء لا يعمل. رسالتك تصل إلى من يشغّل التطبيق.',
    subject: 'الموضوع',
    body: 'رسالتك',
    send: 'أرسل',
    sending: 'جارٍ الإرسال…',
    sent: 'وصلتنا رسالتك. شكرًا لك.',
    failed: 'لم تصل الرسالة. أعد المحاولة بعد قليل.',
    required: 'اكتب الموضوع والرسالة أولًا.',
  },
  fr: {
    title: 'Écrivez-nous',
    lead: 'Une question, un verdict erroné, quelque chose qui ne marche pas. Votre message arrive à la personne qui gère l’application.',
    subject: 'Objet',
    body: 'Votre message',
    send: 'Envoyer',
    sending: 'Envoi…',
    sent: 'Votre message est arrivé. Merci.',
    failed: 'Le message n’est pas parti. Réessayez dans un instant.',
    required: 'Écrivez d’abord un objet et un message.',
  },
  es: {
    title: 'Escríbenos',
    lead: 'Una pregunta, un veredicto equivocado o algo que no funciona. Tu mensaje llega a quien mantiene la aplicación.',
    subject: 'Asunto',
    body: 'Tu mensaje',
    send: 'Enviar',
    sending: 'Enviando…',
    sent: 'Tu mensaje ha llegado. Gracias.',
    failed: 'El mensaje no se envió. Inténtalo de nuevo en un momento.',
    required: 'Escribe primero un asunto y un mensaje.',
  },
  de: {
    title: 'Schreib uns',
    lead: 'Eine Frage, ein falsches Urteil oder etwas, das nicht funktioniert. Deine Nachricht erreicht die Person, die die App betreibt.',
    subject: 'Betreff',
    body: 'Deine Nachricht',
    send: 'Senden',
    sending: 'Wird gesendet…',
    sent: 'Deine Nachricht ist angekommen. Danke.',
    failed: 'Die Nachricht ging nicht durch. Versuch es gleich noch einmal.',
    required: 'Schreib zuerst einen Betreff und eine Nachricht.',
  },
  nl: {
    title: 'Schrijf ons',
    lead: 'Een vraag, een verkeerd oordeel of iets dat niet werkt. Je bericht komt bij degene die de app beheert.',
    subject: 'Onderwerp',
    body: 'Je bericht',
    send: 'Versturen',
    sending: 'Versturen…',
    sent: 'Je bericht is aangekomen. Dank je.',
    failed: 'Het bericht ging niet door. Probeer het zo opnieuw.',
    required: 'Schrijf eerst een onderwerp en een bericht.',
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

export function ContactForm({ language, onSent }: { language: string; onSent?: () => void }) {
  const t = COPY[LANG[language] ?? 'en'];
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const [error, setError] = useState('');

  const submit = async () => {
    if (state === 'sending') return;
    if (!subject.trim() || !body.trim()) {
      setError(t.required);
      return;
    }
    setError('');
    setState('sending');
    try {
      const headers = await getAuthHeaders();
      if (!headers.Authorization) {
        setState('failed');
        return;
      }
      const response = await fetch('/api/v1/contact', {
        method: 'POST',
        headers,
        body: JSON.stringify({ subject, body }),
      });
      if (!response.ok) {
        setState('failed');
        return;
      }
      setState('sent');
      setSubject('');
      setBody('');
      onSent?.();
    } catch {
      setState('failed');
    }
  };

  if (state === 'sent') {
    return (
      <p role="status" className="text-[15px] leading-relaxed text-ink">
        {t.sent}
      </p>
    );
  }

  return (
    <div className="space-y-3 text-start">
      <p className="text-[13px] leading-relaxed text-muted">{t.lead}</p>
      <label className="block">
        <span className="mb-1 block text-[12.5px] font-medium text-ink">{t.subject}</span>
        <input
          type="text"
          value={subject}
          maxLength={CONTACT_SUBJECT_MAX}
          onChange={(event) => setSubject(event.target.value)}
          className="w-full rounded-[12px] border border-line bg-surface px-3 py-2 text-[15px] text-ink outline-none focus:border-ink/40"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-[12.5px] font-medium text-ink">{t.body}</span>
        <textarea
          value={body}
          maxLength={CONTACT_BODY_MAX}
          rows={5}
          onChange={(event) => setBody(event.target.value)}
          className="w-full resize-y rounded-[12px] border border-line bg-surface px-3 py-2 text-[15px] leading-relaxed text-ink outline-none focus:border-ink/40"
        />
      </label>
      {error ? (
        <p role="alert" className="text-[12.5px] text-danger">
          {error}
        </p>
      ) : null}
      {state === 'failed' ? (
        <p role="alert" className="text-[12.5px] text-danger">
          {t.failed}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => void submit()}
        disabled={state === 'sending'}
        className="w-full rounded-[12px] bg-ink px-4 py-3 text-[15px] font-semibold text-white disabled:opacity-60"
      >
        {state === 'sending' ? t.sending : t.send}
      </button>
    </div>
  );
}
