// ---------------------------------------------------------------------------
// What to do now.
//
// The result card used to end with a full-width button that did nothing. The
// verdict alone does not tell a person what to do with the phone in their hand,
// and the one button they press after a scary answer has to answer that.
//
// So every verdict except "safe" carries numbered steps, in the reader's own
// language, and they say only what a person can actually do: do not open it,
// report it, change the password, call the number printed on the card. Nothing
// here promises a hotline or a service that does not exist.
// ---------------------------------------------------------------------------

export type StepsVerdict = 'safe' | 'suspicious' | 'dangerous' | 'unknown';
export type StepsLanguage = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';

export const STEPS: Record<StepsLanguage, Record<Exclude<StepsVerdict, 'safe'>, string[]>> = {
  ar: {
    dangerous: [
      'لا تفتح الرابط، وامسح الرسالة من هاتفك.',
      'أبلغ الجهة التي تنتحل عنها الرسالة، وأبلغ المنصة التي وصلتك منها.',
      'إن فتحت الرابط وأدخلت أي معلومة، بدّل كلمة المرور الآن، وفعّل التحقق بخطوتين.',
      'راقب حسابك، وإن وجدت حركة لا تعرفها اتصل بالبنك على الرقم المطبوع على بطاقتك.',
    ],
    suspicious: [
      'اكتب عنوان الموقع الرسمي بيدك في المتصفح، ولا تصل إليه بالضغط على الرابط.',
      'لا تعطِ أي معلومة شخصية قبل أن تتأكد من الجهة.',
      'إن كانت الرسالة من شخص تعرفه، تحقق منه بمكالمة على رقم تعرفه أنت.',
    ],
    unknown: [
      'أعد المحاولة بعد قليل، فقد يكون الموقع لم يجب في تلك اللحظة.',
      'افحص النص بدل الرابط إن كان ذلك ممكنًا.',
      'لا تدخل معلوماتك قبل أن تتأكد بنفسك، فهذه النتيجة لا تقول إن الرابط آمن.',
    ],
  },
  en: {
    dangerous: [
      'Do not open the link, and delete the message from your phone.',
      'Report it to the organisation the message imitates, and to the app it reached you on.',
      'If you opened the link and entered anything, change that password now and turn on two-step verification.',
      'Watch the account. If you see a movement you do not know, call the bank on the number printed on your card.',
    ],
    suspicious: [
      'Type the official address yourself in the browser. Do not reach it by pressing the link.',
      'Give no personal information until you have confirmed who is asking.',
      'If the message is from someone you know, check with them on a number you already have.',
    ],
    unknown: [
      'Try again in a little while: the site may not have answered at that moment.',
      'Check the text instead of the link, if you can.',
      'Do not enter your information before you confirm it yourself. This result does not say the link is safe.',
    ],
  },
  fr: {
    dangerous: [
      'N’ouvrez pas le lien et supprimez le message de votre téléphone.',
      'Signalez-le à l’organisation imitée, et à l’application par laquelle le message est arrivé.',
      'Si vous avez ouvert le lien et saisi quelque chose, changez ce mot de passe maintenant et activez la double vérification.',
      'Surveillez le compte. En cas de mouvement inconnu, appelez la banque au numéro imprimé sur votre carte.',
    ],
    suspicious: [
      'Tapez vous-même l’adresse officielle dans le navigateur. N’y allez pas en pressant le lien.',
      'Ne donnez aucune information personnelle avant d’avoir confirmé qui écrit.',
      'Si le message vient d’une personne que vous connaissez, vérifiez par un appel sur un numéro que vous avez déjà.',
    ],
    unknown: [
      'Réessayez dans un moment : le site n’a peut-être pas répondu à cet instant.',
      'Vérifiez le texte plutôt que le lien, si c’est possible.',
      'N’entrez pas vos informations avant de vérifier vous-même. Ce résultat ne dit pas que le lien est sûr.',
    ],
  },
  es: {
    dangerous: [
      'No abras el enlace y borra el mensaje de tu teléfono.',
      'Denúncialo ante la entidad que el mensaje imita y ante la aplicación por la que te llegó.',
      'Si abriste el enlace y escribiste algo, cambia esa contraseña ahora y activa la verificación en dos pasos.',
      'Vigila la cuenta. Si ves un movimiento que no conoces, llama al banco al número impreso en tu tarjeta.',
    ],
    suspicious: [
      'Escribe tú mismo la dirección oficial en el navegador. No llegues a ella pulsando el enlace.',
      'No des ningún dato personal hasta confirmar quién escribe.',
      'Si el mensaje es de alguien que conoces, confírmalo con una llamada a un número que ya tengas.',
    ],
    unknown: [
      'Vuelve a intentarlo en un rato: puede que el sitio no respondiera en ese momento.',
      'Revisa el texto en lugar del enlace, si puedes.',
      'No introduzcas tus datos antes de confirmarlo tú. Este resultado no dice que el enlace sea seguro.',
    ],
  },
  de: {
    dangerous: [
      'Öffne den Link nicht und lösche die Nachricht von deinem Telefon.',
      'Melde es der Organisation, die die Nachricht nachahmt, und der App, über die sie kam.',
      'Wenn du den Link geöffnet und etwas eingegeben hast, ändere dieses Passwort jetzt und aktiviere die Zwei-Schritt-Bestätigung.',
      'Beobachte das Konto. Bei einer Bewegung, die du nicht kennst, ruf die Bank unter der Nummer auf deiner Karte an.',
    ],
    suspicious: [
      'Tippe die offizielle Adresse selbst in den Browser ein. Erreiche sie nicht über den Link.',
      'Gib keine persönlichen Daten preis, bis du weißt, wer schreibt.',
      'Wenn die Nachricht von jemandem kommt, den du kennst, prüfe es mit einem Anruf unter einer Nummer, die du hast.',
    ],
    unknown: [
      'Versuche es gleich noch einmal: Die Seite hat in dem Moment vielleicht nicht geantwortet.',
      'Prüfe den Text statt des Links, wenn das geht.',
      'Gib deine Daten nicht ein, bevor du es selbst bestätigt hast. Dieses Ergebnis sagt nicht, dass der Link sicher ist.',
    ],
  },
  nl: {
    dangerous: [
      'Open de link niet en verwijder het bericht van je telefoon.',
      'Meld het bij de organisatie die het bericht nabootst, en bij de app waarlangs het kwam.',
      'Heb je de link geopend en iets ingevuld, wijzig dat wachtwoord nu en zet tweestapsverificatie aan.',
      'Let op het account. Zie je een beweging die je niet kent, bel de bank op het nummer dat op je kaart staat.',
    ],
    suspicious: [
      'Typ het officiële adres zelf in de browser. Kom er niet via de link.',
      'Geef geen persoonlijke gegevens tot je weet wie er schrijft.',
      'Komt het bericht van iemand die je kent, controleer het dan met een belletje naar een nummer dat je al hebt.',
    ],
    unknown: [
      'Probeer het zo opnieuw: de site antwoordde op dat moment misschien niet.',
      'Controleer de tekst in plaats van de link, als dat kan.',
      'Vul je gegevens niet in voordat je het zelf hebt gecontroleerd. Deze uitslag zegt niet dat de link veilig is.',
    ],
  },
};

/**
 * The numbered steps for a verdict, or an empty list for "safe".
 *
 * A cleared check has nothing to warn about, so it gets no button and no steps:
 * a list under "we found nothing" would read as a warning anyway.
 */
export function nextStepsFor(verdict: StepsVerdict | string, language: StepsLanguage | string): string[] {
  if (verdict !== 'dangerous' && verdict !== 'suspicious' && verdict !== 'unknown') return [];
  const lang = (STEPS as Record<string, Record<string, string[]>>)[String(language)] ? String(language) : 'en';
  return STEPS[lang as StepsLanguage][verdict] ?? [];
}

// ---------------------------------------------------------------------------
// A number the registry knows.
//
// It is not "unknown": the registry says whose number it is, which is a fact
// about the number and nothing at all about who is calling. So the card says
// what it knows, keeps the warning, and sends the person to the number they
// already have rather than to the one that just called them. A number the
// registry does not know keeps the ordinary unknown steps above, unchanged.
// ---------------------------------------------------------------------------

export const KNOWN_PHONE: Record<StepsLanguage, { label: string; line: string; steps: string[] }> = {
  ar: {
    label: 'رقم منشور',
    line: 'رقم معروف، وهذا لا يضمن أن المتصل صادق.',
    steps: [
      'اتصل بالرقم الذي تعرفه أنت، لا بالرقم الذي اتصل بك.',
      'لا تشارك رمزًا ولا تحويلًا ولا معطيات بطاقتك.',
    ],
  },
  en: {
    label: 'Published number',
    line: 'A known number, which does not make the caller genuine.',
    steps: [
      'Call the number you already know, not the one that called you.',
      'Share no code, no transfer and no card details.',
    ],
  },
  fr: {
    label: 'Numéro publié',
    line: 'Un numéro connu, ce qui ne garantit pas l’appelant.',
    steps: [
      'Appelez le numéro que vous connaissez déjà, pas celui qui vous a appelé.',
      'Ne partagez ni code, ni virement, ni données de carte.',
    ],
  },
  es: {
    label: 'Número publicado',
    line: 'Un número conocido, lo que no garantiza a quien llama.',
    steps: [
      'Llama al número que ya conoces, no al que te llamó.',
      'No compartas códigos, transferencias ni datos de tu tarjeta.',
    ],
  },
  de: {
    label: 'Veröffentlichte Nummer',
    line: 'Eine bekannte Nummer, was den Anrufer nicht echt macht.',
    steps: [
      'Rufen Sie die Nummer an, die Sie kennen, nicht die, die Sie angerufen hat.',
      'Geben Sie keinen Code, keine Überweisung und keine Kartendaten weiter.',
    ],
  },
  nl: {
    label: 'Gepubliceerd nummer',
    line: 'Een bekend nummer, wat de beller niet betrouwbaar maakt.',
    steps: [
      'Bel het nummer dat u al kent, niet het nummer dat u belde.',
      'Deel geen code, geen overschrijving en geen kaartgegevens.',
    ],
  },
};
