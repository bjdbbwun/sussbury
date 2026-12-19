// Every word the app says outside the check screen, in the six languages it
// speaks. One table, so a missing language is a compile error and not an
// English sentence in the middle of an Arabic screen.
//
// Arabic is written as Arabic. It is not a word-for-word rendering of the
// English, and Darija is not used here at all.

export type Language = 'English' | 'Arabic' | 'French' | 'Spanish' | 'German' | 'Dutch';

export interface Copy {
  loading: string;
  tabScanner: string;
  tabOwner: string;
  tabHistory: string;
  tabFamily: string;
  tabSettings: string;
  title: string;
  placeholder: string;
  button: string;
  checking: string;
  safe: string;
  suspicious: string;
  dangerous: string;
  unknown: string;
  score: string;
  reasons: string;
  nextSteps: string;
  nextSafe: string;
  whySafe: string;
  noteLabel: string;
  nextSuspicious: string;
  nextDangerous: string;
  nextDangerousMessage: string;
  deleteTitle: string;
  deleteSentence: string;
  deleteButton: string;
  deleteCancel: string;
  deletedTitle: string;
  deletedBody: string;
  nextUnknown: string;
  recent: string;
  recentEmpty: string;
  invalidUrl: string;
  needAuth: string;
  serviceDown: string;
  retry: string;
  offlineHit: string;
  offlineMiss: string;
  offlineNoCopy: string;
  offlineNote: string;
  offlineCopyLabel: string;
  exportCsv: string;
  clearHistory: string;
  emptyHistory: string;
  help: string;
  helpBody: string;
  highRisk: string;
  critical: string;
  viewAll: string;
  checkedJustNow: string;
}

export const copy: Record<Language, Copy> = {
  English: {
    "loading": "Loading…",
    "tabScanner": "Check",
    "tabOwner": "Owner",
    "tabHistory": "History",
    "tabFamily": "Family",
    "tabSettings": "Settings",
    "title": "Check before you trust it",
    "placeholder": "https://example.com",
    "button": "Check",
    "checking": "Checking…",
    "safe": "Safe",
    "suspicious": "Suspicious",
    "dangerous": "Dangerous",
    "unknown": "Could not verify",
    "score": "Risk score",
    "reasons": "Why",
    "nextSteps": "What to do next",
    "nextSafe": "Nothing to do. Still check the address bar before you type a password.",
    "whySafe": "Nothing was found. The link was checked against public phishing lists, its redirects, HTTPS and what the page asks for.",
    "noteLabel": "Note",
    "nextSuspicious": "Do not enter passwords or card details. Open the site by typing the address yourself, or ask the person who sent it.",
    "nextDangerous": "Do not open it. Delete the message, and tell the person who sent it that their link is unsafe.",
    "nextDangerousMessage": "Do not reply and do not pay anything. Delete the message, and block the number it came from.",
    "deleteTitle": "Delete my account",
    "deleteSentence": "This deletes your account and everything in it: your profile, every check you have made, the reasons behind each one, your trusted contacts and your alerts. It cannot be undone.",
    "deleteButton": "Delete everything",
    "deleteCancel": "Keep my account",
    "deletedTitle": "Your account is deleted",
    "deletedBody": "Everything you had here is gone. You are signed out. If you sign up again you start with nothing.",
    "nextUnknown": "We could not check this link right now. Treat it as unsafe until you can check it again.",
    "recent": "Recent checks",
    "recentEmpty": "No links checked yet.",
    "invalidUrl": "That does not look like a site address. Try something like example.com, or paste the whole link.",
    "needAuth": "Sign in again to check links.",
    "serviceDown": "The check could not run. Try again in a moment.",
    "retry": "Try again",
    "offlineHit": "This address is in the offline copy from {date}.",
    "offlineMiss": "This address is not in the offline copy from {date}. With no connection it cannot be checked properly.",
    "offlineNoCopy": "There is no offline copy on this device yet, so this link was not checked.",
    "offlineNote": "Checked offline against a saved copy of the public blocklists. Connect to check it live.",
    "offlineCopyLabel": "Offline copy from {date}",
    "exportCsv": "Export CSV",
    "clearHistory": "Clear history",
    "emptyHistory": "Nothing checked yet.",
    "help": "How this works",
    "helpBody": "Every link is checked against public phishing blocklists, the domain's registration date, its redirects, its HTTPS certificate, and what the page asks for. The verdict comes from those checks alone. When a check cannot run, the link is not called safe.",
    "highRisk": "High risk",
    "critical": "Critical",
    "viewAll": "View all",
    "checkedJustNow": "just now"
  },
  Arabic: {
    "loading": "جارٍ التحميل…",
    "retry": "أعد المحاولة",
    "tabScanner": "فحص",
    "tabOwner": "المالك",
    "tabHistory": "السجل",
    "tabFamily": "العائلة",
    "tabSettings": "الإعدادات",
    "title": "تحقق قبل أن تثق",
    "placeholder": "https://example.com",
    "button": "تحقق",
    "checking": "جارٍ التحقق…",
    "safe": "سالم",
    "suspicious": "مشبوه",
    "dangerous": "خطر",
    "unknown": "تعذر التحقق",
    "score": "درجة الخطر",
    "reasons": "السبب",
    "nextSteps": "ما العمل الآن",
    "nextSafe": "لا شيء عليك فعله. لكن اقرأ العنوان جيداً قبل أن تكتب أي كلمة مرور.",
    "whySafe": "لم نجد شيئاً. قارنّا الرابط بقوائم الاحتيال العامة، وتحويلاته، وHTTPS، وما تطلبه الصفحة.",
    "noteLabel": "ملاحظة",
    "nextSuspicious": "لا تُدخل كلمات المرور ولا معلومات البنك. افتح الموقع بالعنوان الذي تعرفه، أو اسأل من أرسل لك الرابط.",
    "nextDangerous": "لا تفتحه. احذف الرسالة، وأخبر المُرسل أن رابطه غير آمن.",
    "nextDangerousMessage": "لا تُجب ولا ترسل مالاً. احذف الرسالة، واحظر الرقم الذي أتت منه.",
    "deleteTitle": "حذف حسابي",
    "deleteSentence": "سيُحذف حسابك وكل ما فيه: ملفك، وكل فحص قمت به، وأسبابه، وجهات الاتصال الموثوقة، وتنبيهاتك. لا يمكن استرجاعه.",
    "deleteButton": "احذف كل شيء",
    "deleteCancel": "أبقِ حسابي",
    "deletedTitle": "تم حذف الحساب",
    "deletedBody": "ذهب كل ما كان هنا. أُغلق حسابك. إذا سجلت من جديد تبدأ من الصفر.",
    "nextUnknown": "تعامل مع هذا الرابط بحذر حتى تتمكن من التحقق منه مرة أخرى.",
    "recent": "آخر التحققات",
    "recentEmpty": "لم يُفحص أي رابط بعد.",
    "invalidUrl": "هذا لا يبدو عنوان موقع. جرّب شيئاً مثل example.com، أو الصق الرابط كاملاً.",
    "needAuth": "سجّل الدخول من جديد لفحص الروابط.",
    "serviceDown": "تعذر إجراء الفحص. أعد المحاولة بعد قليل.",
    "offlineHit": "هذا العنوان موجود في النسخة دون إنترنت من {date}.",
    "offlineMiss": "هذا العنوان غير موجود في النسخة دون إنترنت من {date}. دون اتصال لا يمكن التحقق منه جيداً.",
    "offlineNoCopy": "لا توجد نسخة دون إنترنت على هذا الجهاز، لذلك لم يُفحص هذا الرابط.",
    "offlineNote": "فحص دون إنترنت على نسخة محفوظة من القوائم العامة. اتصل بالإنترنت للفحص المباشر.",
    "offlineCopyLabel": "نسخة دون إنترنت من {date}",
    "exportCsv": "تصدير CSV",
    "clearHistory": "حذف السجل",
    "emptyHistory": "لا شيء بعد.",
    "help": "كيف يعمل",
    "helpBody": "يُقارن كل رابط بقوائم الاحتيال العامة، وتاريخ تسجيل النطاق، وتحويلاته، وشهادة HTTPS، وما تطلبه الصفحة. الحكم يأتي من هذه الفحوصات وحدها. إذا تعذر فحص، لا يُعدّ الرابط آمناً.",
    "highRisk": "خطر مرتفع",
    "critical": "خطر بالغ",
    "viewAll": "عرض الكل",
    "checkedJustNow": "الآن"
  },
  French: {
    "loading": "Chargement…",
    "tabScanner": "Vérifier",
    "tabOwner": "Propriétaire",
    "tabHistory": "Historique",
    "tabFamily": "Famille",
    "tabSettings": "Réglages",
    "title": "Vérifiez avant de faire confiance",
    "placeholder": "https://example.com",
    "button": "Vérifier",
    "checking": "Vérification…",
    "safe": "Sûr",
    "suspicious": "Suspect",
    "dangerous": "Dangereux",
    "unknown": "Vérification impossible",
    "score": "Score de risque",
    "reasons": "Pourquoi",
    "nextSteps": "Que faire",
    "nextSafe": "Rien à faire. Vérifiez quand même l'adresse avant de saisir un mot de passe.",
    "whySafe": "Rien n'a été trouvé. Le lien a été comparé aux listes publiques d'hameçonnage, à ses redirections, à HTTPS et à ce que la page demande.",
    "noteLabel": "Remarque",
    "nextSuspicious": "Ne saisissez ni mot de passe ni carte bancaire. Ouvrez le site en tapant son adresse vous-même, ou demandez à la personne qui vous a envoyé le lien.",
    "nextDangerous": "Ne l'ouvrez pas. Supprimez le message et prévenez la personne qui vous l'a envoyé.",
    "nextDangerousMessage": "Ne répondez pas et n'envoyez pas d'argent. Supprimez le message et bloquez le numéro.",
    "deleteTitle": "Supprimer mon compte",
    "deleteSentence": "Cela supprime votre compte et tout ce qu'il contient : votre profil, toutes vos vérifications, les raisons de chacune, vos contacts de confiance et vos alertes. C'est définitif.",
    "deleteButton": "Tout supprimer",
    "deleteCancel": "Garder mon compte",
    "deletedTitle": "Votre compte est supprimé",
    "deletedBody": "Tout ce que vous aviez ici a disparu. Vous êtes déconnecté. Si vous vous inscrivez à nouveau, vous repartez de zéro.",
    "nextUnknown": "Nous ne pouvons pas vérifier ce lien maintenant. Considérez-le comme dangereux jusqu’à une nouvelle vérification.",
    "recent": "Vérifications récentes",
    "recentEmpty": "Aucun lien vérifié pour le moment.",
    "invalidUrl": "Cela ne ressemble pas à une adresse de site. Essayez par exemple example.com, ou collez le lien complet.",
    "needAuth": "Reconnectez-vous pour vérifier des liens.",
    "serviceDown": "La vérification n’a pas pu être effectuée. Réessayez dans un instant.",
    "retry": "Réessayer",
    "offlineHit": "Cette adresse figure dans la copie hors ligne du {date}.",
    "offlineMiss": "Cette adresse ne figure pas dans la copie hors ligne du {date}. Sans connexion, elle ne peut pas être vérifiée correctement.",
    "offlineNoCopy": "Aucune copie hors ligne n'est encore sur cet appareil, ce lien n'a donc pas été vérifié.",
    "offlineNote": "Vérifié hors ligne avec une copie enregistrée des listes publiques. Connectez-vous pour une vérification en direct.",
    "offlineCopyLabel": "Copie hors ligne du {date}",
    "exportCsv": "Exporter CSV",
    "clearHistory": "Effacer l'historique",
    "emptyHistory": "Rien pour le moment.",
    "help": "Comment ça marche",
    "helpBody": "Chaque lien est comparé à des listes publiques d'hameçonnage, à la date d'enregistrement du domaine, à ses redirections, à son certificat HTTPS et à ce que la page demande. Le verdict vient uniquement de ces vérifications. Si l'une d'elles ne peut pas s'exécuter, le lien n'est pas déclaré sûr.",
    "highRisk": "Risque élevé",
    "critical": "Critique",
    "viewAll": "Tout voir",
    "checkedJustNow": "à l'instant"
  },
  Spanish: {
    "loading": "Cargando…",
    "tabScanner": "Comprobar",
    "tabOwner": "Propietario",
    "tabHistory": "Historial",
    "tabFamily": "Familia",
    "tabSettings": "Ajustes",
    "title": "Comprueba antes de confiar",
    "placeholder": "https://example.com",
    "button": "Revisar",
    "checking": "Revisando…",
    "safe": "Seguro",
    "suspicious": "Sospechoso",
    "dangerous": "Peligroso",
    "unknown": "No se pudo verificar",
    "score": "Puntuación de riesgo",
    "reasons": "Por qué",
    "nextSteps": "Qué hacer",
    "nextSafe": "Nada que hacer. Aun así revisa la dirección antes de escribir una contraseña.",
    "whySafe": "No se encontró nada. El enlace se comparó con listas públicas de phishing, sus redirecciones, HTTPS y lo que pide la página.",
    "noteLabel": "Nota",
    "nextSuspicious": "No escribas contraseñas ni datos de tarjeta. Abre el sitio escribiendo tú la dirección, o pregunta a quien te envió el enlace.",
    "nextDangerous": "No lo abras. Borra el mensaje y avisa a quien te lo envió de que su enlace no es seguro.",
    "nextDangerousMessage": "No respondas y no pagues nada. Borra el mensaje y bloquea el número.",
    "deleteTitle": "Eliminar mi cuenta",
    "deleteSentence": "Esto elimina tu cuenta y todo lo que contiene: tu perfil, todas tus comprobaciones, los motivos de cada una, tus contactos de confianza y tus alertas. No se puede deshacer.",
    "deleteButton": "Eliminar todo",
    "deleteCancel": "Mantener mi cuenta",
    "deletedTitle": "Tu cuenta está eliminada",
    "deletedBody": "Todo lo que tenías aquí ha desaparecido. Has cerrado la sesión. Si vuelves a registrarte, empiezas de cero.",
    "nextUnknown": "Ahora mismo no podemos revisar este enlace. Trátalo como peligroso hasta que puedas revisarlo otra vez.",
    "recent": "Revisiones recientes",
    "recentEmpty": "Todavía no has revisado ningún enlace.",
    "invalidUrl": "Eso no parece la dirección de un sitio. Prueba con algo como example.com, o pega el enlace completo.",
    "needAuth": "Vuelve a iniciar sesión para revisar enlaces.",
    "serviceDown": "No se pudo hacer la revisión. Inténtalo en un momento.",
    "retry": "Reintentar",
    "offlineHit": "Esta dirección está en la copia sin conexión del {date}.",
    "offlineMiss": "Esta dirección no está en la copia sin conexión del {date}. Sin conexión no se puede comprobar bien.",
    "offlineNoCopy": "Todavía no hay una copia sin conexión en este dispositivo, así que este enlace no se comprobó.",
    "offlineNote": "Comprobado sin conexión con una copia guardada de las listas públicas. Conéctate para comprobarlo en directo.",
    "offlineCopyLabel": "Copia sin conexión del {date}",
    "exportCsv": "Exportar CSV",
    "clearHistory": "Borrar historial",
    "emptyHistory": "Nada por aquí todavía.",
    "help": "Cómo funciona",
    "helpBody": "Cada enlace se compara con listas públicas de phishing, la fecha de registro del dominio, sus redirecciones, su certificado HTTPS y lo que pide la página. El veredicto sale solo de esas comprobaciones. Si alguna no puede ejecutarse, el enlace no se da por seguro.",
    "highRisk": "Riesgo alto",
    "critical": "Crítico",
    "viewAll": "Ver todo",
    "checkedJustNow": "ahora mismo"
  },
  German: {
    "loading": "Wird geladen…",
    "tabScanner": "Prüfen",
    "tabOwner": "Eigentümer",
    "tabHistory": "Verlauf",
    "tabFamily": "Familie",
    "tabSettings": "Einstellungen",
    "title": "Prüfen, bevor du vertraust",
    "placeholder": "https://example.com",
    "button": "Prüfen",
    "checking": "Wird geprüft…",
    "safe": "Sicher",
    "suspicious": "Verdächtig",
    "dangerous": "Gefährlich",
    "unknown": "Nicht prüfbar",
    "score": "Risikowert",
    "reasons": "Warum",
    "nextSteps": "Was jetzt zu tun ist",
    "nextSafe": "Nichts zu tun. Prüfe trotzdem die Adresse, bevor du ein Passwort eingibst.",
    "whySafe": "Nichts gefunden. Der Link wurde mit öffentlichen Phishing-Listen, seinen Weiterleitungen, HTTPS und dem, was die Seite abfragt, abgeglichen.",
    "noteLabel": "Hinweis",
    "nextSuspicious": "Gib keine Passwörter oder Kartendaten ein. Öffne die Seite, indem du die Adresse selbst tippst, oder frage die Person, die den Link geschickt hat.",
    "nextDangerous": "Nicht öffnen. Lösche die Nachricht und sage der Person, die sie geschickt hat, dass ihr Link unsicher ist.",
    "nextDangerousMessage": "Antworte nicht und zahle nichts. Lösche die Nachricht und blockiere die Nummer.",
    "deleteTitle": "Mein Konto löschen",
    "deleteSentence": "Das löscht dein Konto und alles darin: dein Profil, jede Prüfung, die du gemacht hast, die Gründe dahinter, deine vertrauten Kontakte und deine Hinweise. Es lässt sich nicht rückgängig machen.",
    "deleteButton": "Alles löschen",
    "deleteCancel": "Konto behalten",
    "deletedTitle": "Dein Konto ist gelöscht",
    "deletedBody": "Alles, was du hier hattest, ist weg. Du bist abgemeldet. Wenn du dich neu anmeldest, fängst du bei null an.",
    "nextUnknown": "Dieser Link lässt sich gerade nicht prüfen. Behandle ihn als unsicher, bis du ihn erneut prüfen kannst.",
    "recent": "Letzte Prüfungen",
    "recentEmpty": "Noch keine Links geprüft.",
    "invalidUrl": "Das sieht nicht nach einer Website-Adresse aus. Versuche etwas wie example.com, oder füge den ganzen Link ein.",
    "needAuth": "Melde dich erneut an, um Links zu prüfen.",
    "serviceDown": "Die Prüfung konnte nicht laufen. Versuche es gleich noch einmal.",
    "retry": "Noch einmal",
    "offlineHit": "Diese Adresse steht in der Offline-Kopie vom {date}.",
    "offlineMiss": "Diese Adresse steht nicht in der Offline-Kopie vom {date}. Ohne Verbindung lässt sie sich nicht zuverlässig prüfen.",
    "offlineNoCopy": "Auf diesem Gerät liegt noch keine Offline-Kopie, deshalb wurde dieser Link nicht geprüft.",
    "offlineNote": "Offline gegen eine gespeicherte Kopie der öffentlichen Listen geprüft. Für eine Live-Prüfung verbinden.",
    "offlineCopyLabel": "Offline-Kopie vom {date}",
    "exportCsv": "CSV exportieren",
    "clearHistory": "Verlauf löschen",
    "emptyHistory": "Noch nichts vorhanden.",
    "help": "So funktioniert es",
    "helpBody": "Jeder Link wird mit öffentlichen Phishing-Listen, dem Registrierungsdatum der Domain, ihren Weiterleitungen, ihrem HTTPS-Zertifikat und dem, was die Seite abfragt, verglichen. Das Urteil stammt allein aus diesen Prüfungen. Lässt sich eine Prüfung nicht ausführen, gilt der Link nicht als sicher.",
    "highRisk": "Hohes Risiko",
    "critical": "Kritisch",
    "viewAll": "Alle ansehen",
    "checkedJustNow": "gerade eben"
  },
  Dutch: {
    "loading": "Laden…",
    "retry": "Opnieuw proberen",
    "tabScanner": "Controleren",
    "tabOwner": "Eigenaar",
    "tabHistory": "Geschiedenis",
    "tabFamily": "Familie",
    "tabSettings": "Instellingen",
    "title": "Controleer voordat je vertrouwt",
    "placeholder": "https://example.com",
    "button": "Controleren",
    "checking": "Bezig met checken…",
    "safe": "Veilig",
    "suspicious": "Verdacht",
    "dangerous": "Gevaarlijk",
    "unknown": "Niet te controleren",
    "score": "Risicoscore",
    "reasons": "Waarom",
    "nextSteps": "Wat nu te doen",
    "nextSafe": "Niets te doen. Controleer toch het adres voordat je een wachtwoord intypt.",
    "whySafe": "Niets gevonden. De link is vergeleken met openbare phishinglijsten, zijn doorverwijzingen, HTTPS en wat de pagina vraagt.",
    "noteLabel": "Let op",
    "nextSuspicious": "Vul geen wachtwoorden of kaartgegevens in. Open de site door het adres zelf te typen, of vraag het aan wie de link stuurde.",
    "nextDangerous": "Open hem niet. Verwijder het bericht en zeg tegen de afzender dat de link onveilig is.",
    "nextDangerousMessage": "Antwoord niet en betaal niets. Verwijder het bericht en blokkeer het nummer.",
    "deleteTitle": "Mijn account verwijderen",
    "deleteSentence": "Dit verwijdert je account en alles erin: je profiel, elke controle die je hebt gedaan, de redenen erachter, je vertrouwde contacten en je meldingen. Het kan niet ongedaan worden gemaakt.",
    "deleteButton": "Alles verwijderen",
    "deleteCancel": "Mijn account houden",
    "deletedTitle": "Je account is verwijderd",
    "deletedBody": "Alles wat je hier had is weg. Je bent uitgelogd. Als je je opnieuw aanmeldt, begin je met niets.",
    "nextUnknown": "We kunnen deze link nu niet checken. Behandel hem als onveilig tot je hem opnieuw kunt checken.",
    "recent": "Recente checks",
    "recentEmpty": "Nog geen links gecheckt.",
    "invalidUrl": "Dat lijkt geen websiteadres. Probeer iets als example.com, of plak de hele link.",
    "needAuth": "Log opnieuw in om links te checken.",
    "serviceDown": "De check kon niet worden uitgevoerd. Probeer het zo opnieuw.",
    "offlineHit": "Dit adres staat in de offlinekopie van {date}.",
    "offlineMiss": "Dit adres staat niet in de offlinekopie van {date}. Zonder verbinding kan het niet goed worden gecontroleerd.",
    "offlineNoCopy": "Er staat nog geen offlinekopie op dit apparaat, dus deze link is niet gecontroleerd.",
    "offlineNote": "Offline gecontroleerd tegen een bewaarde kopie van de openbare lijsten. Maak verbinding voor een live controle.",
    "offlineCopyLabel": "Offlinekopie van {date}",
    "exportCsv": "CSV exporteren",
    "clearHistory": "Geschiedenis wissen",
    "emptyHistory": "Nog niets hier.",
    "help": "Hoe dit werkt",
    "helpBody": "Elke link wordt vergeleken met openbare phishinglijsten, de registratiedatum van het domein, de doorverwijzingen, het HTTPS-certificaat en wat de pagina vraagt. Het oordeel komt alleen uit die controles. Kan een controle niet lopen, dan geldt de link niet als veilig.",
    "highRisk": "Hoog risico",
    "critical": "Kritiek",
    "viewAll": "Alles bekijken",
    "checkedJustNow": "zojuist"
  },
};
