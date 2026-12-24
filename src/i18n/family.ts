import type { Language } from './copy';

// The family screen's words in the six languages. The screen is rebuilt on
// the design system next; its words moved here first so that the one screen
// about people never falls back to English.
export interface FamilyCopy {
  title: string;
  lede: string;
  circle: string;
  circleEmpty: string;
  circleLoading: string;
  circleError: string;
  addTitle: string;
  addName: string;
  addNamePlaceholder: string;
  addRelation: string;
  addRelationPlaceholder: string;
  addPhone: string;
  addPhonePlaceholder: string;
  addEmail: string;
  addSubmit: string;
  call: string;
  remove: string;
  watching: string;
  linkTitle: string;
  linkLede: string;
  inviteEmailLabel: string;
  inviteSubmit: string;
  inviteWorking: string;
  inviteCodeLabel: string;
  inviteHint: string;
  inviteCopy: string;
  inviteCopied: string;
  acceptLabel: string;
  acceptPlaceholder: string;
  acceptSubmit: string;
  acceptDone: string;
  acceptNoName: string;
  linkFailed: string;
  noAlerts: string;
  sosAlert: string;
  /** The label for an alert recorded while the SOS button still existed. */
  sosManual: string;
  threatAlert: string;
}

export const familyCopy: Record<Language, FamilyCopy> = {
  "English": {
    "title": "Family",
    "lede": "The people you call first, and the SOS that reaches them.",
    "circle": "Your circle",
    "circleEmpty": "Nobody added yet. Add one number at least, so the SOS has somewhere to go.",
    "circleLoading": "Loading your circle…",
    "circleError": "Could not reach your circle. Nothing was saved. Try again.",
    "addTitle": "Add someone",
    "addName": "Name",
    "addNamePlaceholder": "e.g. Hassan, my uncle",
    "addRelation": "Who they are to you",
    "addRelationPlaceholder": "e.g. brother, daughter, doctor",
    "addPhone": "Phone number",
    "addPhonePlaceholder": "+212 6…",
    "addEmail": "Email (optional)",
    "addSubmit": "Add",
    "call": "Call",
    "remove": "Remove",
    "watching": "People you look after",
    "linkTitle": "Link a family account",
    "linkLede": "A link takes both sides: one person creates an invite, the other accepts it from their own account.",
    "inviteEmailLabel": "Their email",
    "inviteSubmit": "Create an invite",
    "inviteWorking": "Working…",
    "inviteCodeLabel": "Send them this code",
    "inviteHint": "Six characters. They open Family, type the code and accept. It lasts seven days.",
    "inviteCopy": "Copy",
    "inviteCopied": "Copied",
    "acceptLabel": "Have a code?",
    "acceptPlaceholder": "The six-character code",
    "acceptSubmit": "Accept the invite",
    "acceptDone": "Linked to {name}.",
    "acceptNoName": "The link was made.",
    "linkFailed": "This invite is not usable.",
    "noAlerts": "No alerts recorded.",
    "sosAlert": "SOS pressed",
    "sosManual": "Distress request",
    "threatAlert": "Alert recorded"
  },
  "Arabic": {
    "title": "العائلة",
    "lede": "من تتصل بهم أولاً، والاستغاثة التي تصل إليهم.",
    "circle": "دائرتك",
    "circleEmpty": "لم تُضف أحداً بعد. أضف رقماً واحداً على الأقل حتى تصل الاستغاثة إلى أحد.",
    "circleLoading": "جارٍ تحميل دائرتك…",
    "circleError": "تعذر الوصول إلى دائرتك. لم يُحفظ شيء. أعد المحاولة.",
    "addTitle": "أضف شخصاً",
    "addName": "الاسم",
    "addNamePlaceholder": "مثلاً: خالي حسن",
    "addRelation": "صلته بك",
    "addRelationPlaceholder": "مثلاً: أخي، ابنتي، الطبيب",
    "addPhone": "الهاتف",
    "addPhonePlaceholder": "+212 6…",
    "addEmail": "البريد الإلكتروني (اختياري)",
    "addSubmit": "أضف",
    "call": "اتصل",
    "remove": "احذف",
    "watching": "من تحميهم",
    "linkTitle": "ربط حساب من العائلة",
    "linkLede": "الربط يحتاج الطرفين: أحدهم ينشئ دعوة، والآخر يقبلها من حسابه.",
    "inviteEmailLabel": "بريده الإلكتروني",
    "inviteSubmit": "أنشئ دعوة",
    "inviteWorking": "جارٍ العمل…",
    "inviteCodeLabel": "أرسل إليه هذا الرمز",
    "inviteHint": "ستة أحرف. يفتح «العائلة»، ويكتب الرمز، ويقبل. الدعوة صالحة سبعة أيام.",
    "inviteCopy": "نسخ",
    "inviteCopied": "نُسخ",
    "acceptLabel": "لديك رمز؟",
    "acceptPlaceholder": "رمز الدعوة، ستة أحرف",
    "acceptSubmit": "اقبل الدعوة",
    "acceptDone": "تم الربط بـ {name}.",
    "acceptNoName": "تم الربط.",
    "linkFailed": "هذه الدعوة غير صالحة للاستعمال.",
    "noAlerts": "لم يُسجَّل أي تنبيه.",
    "sosAlert": "استغاثة",
    "sosManual": "طلب نجدة",
    "threatAlert": "تنبيه مسجل"
  },
  "French": {
    "title": "Famille",
    "lede": "Les personnes que vous appelez en premier, et l’alerte qui les atteint.",
    "circle": "Votre cercle",
    "circleEmpty": "Personne pour le moment. Ajoutez au moins un numéro, pour que l’alerte ait où aller.",
    "circleLoading": "Chargement de votre cercle…",
    "circleError": "Votre cercle est injoignable. Rien n’a été enregistré. Réessayez.",
    "addTitle": "Ajouter une personne",
    "addName": "Nom",
    "addNamePlaceholder": "par ex. Hassan, mon oncle",
    "addRelation": "Ce qu’elle est pour vous",
    "addRelationPlaceholder": "par ex. frère, fille, médecin",
    "addPhone": "Numéro de téléphone",
    "addPhonePlaceholder": "+212 6…",
    "addEmail": "E-mail (facultatif)",
    "addSubmit": "Ajouter",
    "call": "Appeler",
    "remove": "Retirer",
    "watching": "Les personnes dont vous prenez soin",
    "linkTitle": "Lier un compte famille",
    "linkLede": "Un lien se fait des deux côtés : l’un crée une invitation, l’autre l’accepte depuis son propre compte.",
    "inviteEmailLabel": "Son e-mail",
    "inviteSubmit": "Créer une invitation",
    "inviteWorking": "En cours…",
    "inviteCodeLabel": "Envoyez-lui ce code",
    "inviteHint": "Six caractères. La personne ouvre Famille, saisit le code et accepte. Valable sept jours.",
    "inviteCopy": "Copier",
    "inviteCopied": "Copié",
    "acceptLabel": "Vous avez un code ?",
    "acceptPlaceholder": "Le code de six caractères",
    "acceptSubmit": "Accepter l’invitation",
    "acceptDone": "Lié à {name}.",
    "acceptNoName": "Le lien est fait.",
    "linkFailed": "Cette invitation n’est pas utilisable.",
    "noAlerts": "Aucune alerte enregistrée.",
    "sosAlert": "Alerte déclenchée",
    "sosManual": "Demande d’aide",
    "threatAlert": "Alerte enregistrée"
  },
  "Spanish": {
    "title": "Familia",
    "lede": "Las personas a las que llamas primero, y la alerta que les llega.",
    "circle": "Tu círculo",
    "circleEmpty": "Todavía no hay nadie. Añade al menos un número, para que la alerta tenga a dónde ir.",
    "circleLoading": "Cargando tu círculo…",
    "circleError": "No se pudo acceder a tu círculo. No se guardó nada. Inténtalo de nuevo.",
    "addTitle": "Añadir a alguien",
    "addName": "Nombre",
    "addNamePlaceholder": "p. ej. Hassan, mi tío",
    "addRelation": "Qué es para ti",
    "addRelationPlaceholder": "p. ej. hermano, hija, médico",
    "addPhone": "Número de teléfono",
    "addPhonePlaceholder": "+212 6…",
    "addEmail": "Correo (opcional)",
    "addSubmit": "Añadir",
    "call": "Llamar",
    "remove": "Quitar",
    "watching": "Las personas que cuidas",
    "linkTitle": "Vincular una cuenta familiar",
    "linkLede": "Un vínculo se hace entre dos: una persona crea la invitación y la otra la acepta desde su propia cuenta.",
    "inviteEmailLabel": "Su correo",
    "inviteSubmit": "Crear una invitación",
    "inviteWorking": "Procesando…",
    "inviteCodeLabel": "Envíale este código",
    "inviteHint": "Seis caracteres. Abre Familia, escribe el código y acepta. Dura siete días.",
    "inviteCopy": "Copiar",
    "inviteCopied": "Copiado",
    "acceptLabel": "¿Tienes un código?",
    "acceptPlaceholder": "El código de seis caracteres",
    "acceptSubmit": "Aceptar la invitación",
    "acceptDone": "Vinculado a {name}.",
    "acceptNoName": "El vínculo está hecho.",
    "linkFailed": "Esta invitación no se puede usar.",
    "noAlerts": "No hay alertas registradas.",
    "sosAlert": "Alerta enviada",
    "sosManual": "Petición de ayuda",
    "threatAlert": "Alerta registrada"
  },
  "German": {
    "title": "Familie",
    "lede": "Die Menschen, die du zuerst anrufst, und der Alarm, der sie erreicht.",
    "circle": "Dein Kreis",
    "circleEmpty": "Noch niemand. Füge mindestens eine Nummer hinzu, damit der Alarm ankommt.",
    "circleLoading": "Dein Kreis wird geladen…",
    "circleError": "Dein Kreis war nicht erreichbar. Es wurde nichts gespeichert. Versuch es noch einmal.",
    "addTitle": "Jemanden hinzufügen",
    "addName": "Name",
    "addNamePlaceholder": "z. B. Hassan, mein Onkel",
    "addRelation": "Was diese Person für dich ist",
    "addRelationPlaceholder": "z. B. Bruder, Tochter, Arzt",
    "addPhone": "Telefonnummer",
    "addPhonePlaceholder": "+212 6…",
    "addEmail": "E-Mail (optional)",
    "addSubmit": "Hinzufügen",
    "call": "Anrufen",
    "remove": "Entfernen",
    "watching": "Menschen, auf die du achtest",
    "linkTitle": "Ein Familienkonto verbinden",
    "linkLede": "Eine Verbindung braucht beide Seiten: eine Person erstellt die Einladung, die andere nimmt sie im eigenen Konto an.",
    "inviteEmailLabel": "Die E-Mail-Adresse",
    "inviteSubmit": "Einladung erstellen",
    "inviteWorking": "Läuft…",
    "inviteCodeLabel": "Schicke diesen Code",
    "inviteHint": "Sechs Zeichen. Die Person öffnet Familie, gibt den Code ein und nimmt an. Sieben Tage gültig.",
    "inviteCopy": "Kopieren",
    "inviteCopied": "Kopiert",
    "acceptLabel": "Du hast einen Code?",
    "acceptPlaceholder": "Der Code aus sechs Zeichen",
    "acceptSubmit": "Einladung annehmen",
    "acceptDone": "Verbunden mit {name}.",
    "acceptNoName": "Die Verbindung steht.",
    "linkFailed": "Diese Einladung ist nicht verwendbar.",
    "noAlerts": "Keine Alarme gespeichert.",
    "sosAlert": "Alarm ausgelöst",
    "sosManual": "Hilferuf",
    "threatAlert": "Alarm gespeichert"
  },
  "Dutch": {
    "title": "Gezin",
    "lede": "De mensen die je het eerst belt, en de melding die hen bereikt.",
    "circle": "Je kring",
    "circleEmpty": "Nog niemand. Voeg minstens één nummer toe, zodat de melding ergens aankomt.",
    "circleLoading": "Je kring wordt geladen…",
    "circleError": "Je kring was niet bereikbaar. Er is niets opgeslagen. Probeer het opnieuw.",
    "addTitle": "Iemand toevoegen",
    "addName": "Naam",
    "addNamePlaceholder": "bv. Hassan, mijn oom",
    "addRelation": "Wie die persoon voor je is",
    "addRelationPlaceholder": "bv. broer, dochter, arts",
    "addPhone": "Telefoonnummer",
    "addPhonePlaceholder": "+212 6…",
    "addEmail": "E-mail (optioneel)",
    "addSubmit": "Toevoegen",
    "call": "Bellen",
    "remove": "Verwijderen",
    "watching": "Mensen op wie je let",
    "linkTitle": "Een gezinsaccount koppelen",
    "linkLede": "Een koppeling heeft twee kanten: de een maakt de uitnodiging, de ander accepteert die vanuit het eigen account.",
    "inviteEmailLabel": "Het e-mailadres",
    "inviteSubmit": "Uitnodiging maken",
    "inviteWorking": "Bezig…",
    "inviteCodeLabel": "Stuur deze code",
    "inviteHint": "Zes tekens. De persoon opent Gezin, voert de code in en accepteert. Zeven dagen geldig.",
    "inviteCopy": "Kopiëren",
    "inviteCopied": "Gekopieerd",
    "acceptLabel": "Heb je een code?",
    "acceptPlaceholder": "De code van zes tekens",
    "acceptSubmit": "Uitnodiging accepteren",
    "acceptDone": "Gekoppeld aan {name}.",
    "acceptNoName": "De koppeling is gemaakt.",
    "linkFailed": "Deze uitnodiging is niet te gebruiken.",
    "noAlerts": "Geen meldingen vastgelegd.",
    "sosAlert": "Melding verstuurd",
    "sosManual": "Hulpverzoek",
    "threatAlert": "Melding vastgelegd"
  }
};
