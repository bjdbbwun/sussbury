// The words the app shell uses, in all six languages.
//
// Every string here is Modern Standard Arabic in Arabic, never Darija, and the
// counts carry their plural form instead of a bare number: «3 فحوصات» reads as
// Arabic, «3 فحص» does not.

import type { Language } from '../../i18n';

export type Tone = 'safe' | 'suspicious' | 'dangerous' | 'unknown';

export interface ShellCopy {
  /** The back control's accessible name on a screen opened over the tabs. */
  back: string;
  nav: { home: string; check: string; family: string; history: string; settings: string };
  reports?: { title: string };
  academy?: { title: string };
  notifications?: { title: string };
  about?: { title: string };
  home: {
    title: string;
    week: string;
    lastCheck: string;
    noCheck: string;
    stateEmpty: string;
    stateLoading?: string;
    stateEmptySub: string;
    stateDanger: string;
    stateDangerSub: string;
    stateUnsure: string;
    stateUnsureSub: string;
    stateCalm: string;
    stateCalmSub: string;
    checkTitle: string;
    checkSub: string;
    checkCta: string;
    recent: string;
    seeAll: string;
    recentEmpty: string;
    alerts: string;
  };
  history: {
    title: string;
    all: string;
    kindUrl: string;
    kindMessage: string;
    kindWallet: string;
    kindImage: string;
    kindPhone: string;
    empty: string;
    emptyBody: string;
    goCheck: string;
    export: string;
    clear: string;
    cleared: string;
    clearFailed: string;
    /** Said before a clear that cannot be taken back. */
    clearWarn: string;
    /** The badge on a row the person marked to keep. */
    savedMark: string;
  };
  family: {
    title: string;
    add: string;
    addTitle: string;
    name: string;
    relationship: string;
    phone: string;
    save: string;
    cancel: string;
    empty: string;
    emptyBody: string;
    member: string;
    call: string;
    text: string;
    remove: string;
    failed: string;
    alerts: string;
    noAlerts: string;
  };
  settings: {
    title: string;
    noName: string;
    account: string;
    name: string;
    email: string;
    app: string;
    language: string;
    theme: string;
    dark: string;
    light: string;
    notifications: string;
    notifOn: string;
    notifOff: string;
    notifDenied: string;
    notifUnsupported: string;
    privacy: string;
    privacyTitle: string;
    privacyKeeps: string;
    privacyNotKept: string;
    help: string;
    helpBody: string;
    about: string;
    aboutBody: string;
    signOut: string;
    delete: string;
    close: string;
  };
}

const AR: ShellCopy = {
  back: 'رجوع',
  nav: { home: 'الرئيسية', check: 'افحص', history: 'السجل', family: 'العائلة', settings: 'الإعدادات' },
  reports: { title: 'التقارير' },
  notifications: { title: 'الإشعارات' },
  about: { title: 'حول التطبيق' },
  academy: { title: 'الأكاديمية' },
  home: {
    title: 'سوسبري',
    week: 'هذا الأسبوع',
    lastCheck: 'آخر فحص',
    noCheck: 'لا فحص بعد',
    stateEmpty: 'جاهز للفحص',
    stateLoading: 'جارٍ التحميل…',
    stateEmptySub: 'لم يُجرَ أي فحص بعد. أول رسالة تفحصها تظهر هنا.',
    stateDanger: 'ظهر خطر خلال هذا الأسبوع',
    stateDangerSub: 'راجع السجل لتعرف ما وجدناه.',
    stateUnsure: 'هناك ما لم نتأكد منه',
    stateUnsureSub: 'نتيجة مشبوهة واحدة على الأقل في هذا الأسبوع.',
    stateCalm: 'لا شيء خطر هذا الأسبوع',
    stateCalmSub: 'كل ما فُحص خلال الأسبوع كان سليماً.',
    checkTitle: 'افحص رسالة أو رابطاً',
    checkSub: 'الصق ما وصلك قبل أن تثق به',
    checkCta: 'افحص الآن',
    recent: 'آخر النشاط',
    seeAll: 'عرض الكل',
    recentEmpty: 'لا نشاط بعد. أول فحص يظهر هنا.',
    alerts: 'تنبيه غير مقروء',
  },
  history: {
    title: 'السجل',
    all: 'الكل',
    kindUrl: 'رابط',
    kindMessage: 'رسالة',
    kindWallet: 'محفظة',
    kindImage: 'صورة',
    kindPhone: 'رقم',
    empty: 'لا سجل بعد',
    emptyBody: 'كل فحص تقوم به يُحفظ هنا بنتيجته ووقته.',
    goCheck: 'افحص الآن',
    export: 'تصدير',
    clear: 'مسح السجل',
    cleared: 'مُسح السجل',
    clearFailed: 'لم يُمسح. أعد المحاولة.',
    clearWarn: 'لا يمكن التراجع عن هذه العملية. سيُحذف السجل كله.',
    savedMark: 'محفوظ',
  },
  family: {
    title: 'العائلة',
    add: 'إضافة فرد',
    addTitle: 'إضافة فرد إلى الدائرة',
    name: 'الاسم',
    relationship: 'الصلة',
    phone: 'الرقم',
    save: 'أضف',
    cancel: 'إلغاء',
    empty: 'الدائرة فارغة',
    emptyBody: 'أضف من تهتم به، وستصلك التنبيهات عنهم.',
    member: 'عضو في الدائرة',
    call: 'اتصال',
    text: 'رسالة',
    remove: 'إزالة',
    failed: 'لم تُضف. أعد المحاولة.',
    alerts: 'تنبيه',
    noAlerts: 'لا تنبيهات',
  },
  settings: {
    title: 'الإعدادات',
    account: 'الحساب',
    name: 'الاسم',
    noName: 'حساب بلا اسم',
    email: 'البريد الإلكتروني',
    app: 'التطبيق',
    language: 'اللغة',
    theme: 'المظهر',
    dark: 'داكن',
    light: 'فاتح',
    notifications: 'الإشعارات',
    notifOn: 'مفعّلة',
    notifOff: 'غير مفعّلة',
    notifDenied: 'مرفوضة من المتصفح',
    notifUnsupported: 'غير مدعومة في هذا المتصفح',
    privacy: 'الخصوصية',
    privacyTitle: 'ما يُحفظ وما لا يُحفظ',
    privacyKeeps: 'يُحفظ: نتيجة الفحص، ونوعه، ومعاينة قصيرة، والتاريخ.',
    privacyNotKept: 'لا يُحفظ: نص الرسالة نفسه، ولا يُسجَّل.',
    help: 'المساعدة',
    helpBody: 'افحص أي رسالة أو رابط قبل أن تفتحه أو تجيب عليه. النتيجة تشرح السبب، وما لم نتأكد منه نقوله صراحة.',
    about: 'حول سوسبري',
    aboutBody: 'سوسبري يفحص الرسائل والروابط والصور ويقول لك السبب قبل أن تثق.',
    signOut: 'تسجيل الخروج',
    delete: 'حذف الحساب',
    close: 'إغلاق',
  },
};

const EN: ShellCopy = {
  back: 'Back',
  nav: { home: 'Home', check: 'Check', family: 'Family', history: 'History', settings: 'Settings' },
  reports: { title: 'Reports' },
  notifications: { title: 'Notifications' },
  about: { title: 'About' },
  academy: { title: 'Academy' },
  home: {
    title: 'Sussbury',
    week: 'This week',
    lastCheck: 'Last check',
    noCheck: 'No checks yet',
    stateEmpty: 'Ready to check',
    stateLoading: 'Loading…',
    stateEmptySub: 'Nothing checked yet. The first message you check shows up here.',
    stateDanger: 'Something dangerous this week',
    stateDangerSub: 'Open the history to see what we found.',
    stateUnsure: 'Something we could not confirm',
    stateUnsureSub: 'At least one suspicious result this week.',
    stateCalm: 'Nothing dangerous this week',
    stateCalmSub: 'Everything checked this week came back clear.',
    checkTitle: 'Check a message or a link',
    checkSub: 'Paste what reached you before you trust it',
    checkCta: 'Check now',
    recent: 'Recent activity',
    seeAll: 'See all',
    recentEmpty: 'No activity yet. Your first check appears here.',
    alerts: 'unread alert',
  },
  history: {
    title: 'History',
    all: 'All',
    kindUrl: 'Link',
    kindMessage: 'Message',
    kindWallet: 'Wallet',
    kindImage: 'Picture',
    kindPhone: 'Number',
    empty: 'No history yet',
    emptyBody: 'Every check you run is kept here with its result and time.',
    goCheck: 'Check now',
    export: 'Export',
    clear: 'Clear history',
    cleared: 'History cleared',
    clearFailed: 'Not cleared. Try again.',
    clearWarn: 'This cannot be undone. The whole history is deleted.',
    savedMark: 'Saved',
  },
  family: {
    title: 'Family',
    add: 'Add a member',
    addTitle: 'Add someone to the circle',
    name: 'Name',
    relationship: 'Relationship',
    phone: 'Number',
    save: 'Add',
    cancel: 'Cancel',
    empty: 'The circle is empty',
    emptyBody: 'Add the people you look after and their alerts reach you.',
    member: 'In the circle',
    call: 'Call',
    text: 'Message',
    remove: 'Remove',
    failed: 'Not added. Try again.',
    alerts: 'alert',
    noAlerts: 'No alerts',
  },
  settings: {
    title: 'Settings',
    account: 'Account',
    name: 'Name',
    noName: 'Account without a name',
    email: 'Email',
    app: 'App',
    language: 'Language',
    theme: 'Appearance',
    dark: 'Dark',
    light: 'Light',
    notifications: 'Notifications',
    notifOn: 'On',
    notifOff: 'Off',
    notifDenied: 'Blocked by the browser',
    notifUnsupported: 'Not supported in this browser',
    privacy: 'Privacy',
    privacyTitle: 'What is kept and what is not',
    privacyKeeps: 'Kept: the verdict, the kind of check, a short preview and the time.',
    privacyNotKept: 'Not kept: the message itself. It is never stored or logged.',
    help: 'Help',
    helpBody: 'Check any message or link before you open it or answer it. The result says why, and says plainly what we could not confirm.',
    about: 'About Sussbury',
    aboutBody: 'Sussbury checks messages, links and pictures, and tells you why before you trust them.',
    signOut: 'Sign out',
    delete: 'Delete account',
    close: 'Close',
  },
};

const FR: ShellCopy = {
  back: 'Retour',
  nav: { home: 'Accueil', check: 'Vérifier', family: 'Famille', history: 'Historique', settings: 'Réglages' },
  reports: { title: 'Rapports' },
  notifications: { title: 'Notifications' },
  about: { title: 'À propos' },
  academy: { title: 'Académie' },
  home: {
    title: 'Sussbury',
    week: 'Cette semaine',
    lastCheck: 'Dernière vérification',
    noCheck: 'Aucune vérification',
    stateEmpty: 'Prêt à vérifier',
    stateLoading: 'Chargement…',
    stateEmptySub: 'Rien de vérifié pour l’instant. Votre première vérification apparaîtra ici.',
    stateDanger: 'Un danger cette semaine',
    stateDangerSub: 'Ouvrez l’historique pour voir ce que nous avons trouvé.',
    stateUnsure: 'Quelque chose que nous n’avons pas pu confirmer',
    stateUnsureSub: 'Au moins un résultat douteux cette semaine.',
    stateCalm: 'Rien de dangereux cette semaine',
    stateCalmSub: 'Tout ce qui a été vérifié cette semaine était clair.',
    checkTitle: 'Vérifier un message ou un lien',
    checkSub: 'Collez ce que vous avez reçu avant de lui faire confiance',
    checkCta: 'Vérifier',
    recent: 'Activité récente',
    seeAll: 'Tout voir',
    recentEmpty: 'Aucune activité. Votre première vérification apparaîtra ici.',
    alerts: 'alerte non lue',
  },
  history: {
    title: 'Historique',
    all: 'Tout',
    kindUrl: 'Lien',
    kindMessage: 'Message',
    kindWallet: 'Portefeuille',
    kindImage: 'Image',
    kindPhone: 'Numéro',
    empty: 'Aucun historique',
    emptyBody: 'Chaque vérification est gardée ici avec son résultat et son heure.',
    goCheck: 'Vérifier',
    export: 'Exporter',
    clear: 'Effacer l’historique',
    cleared: 'Historique effacé',
    clearFailed: 'Non effacé. Réessayez.',
    clearWarn: 'Action irréversible. Tout l’historique sera supprimé.',
    savedMark: 'Enregistré',
  },
  family: {
    title: 'Famille',
    add: 'Ajouter un membre',
    addTitle: 'Ajouter quelqu’un au cercle',
    name: 'Nom',
    relationship: 'Lien',
    phone: 'Numéro',
    save: 'Ajouter',
    cancel: 'Annuler',
    empty: 'Le cercle est vide',
    emptyBody: 'Ajoutez les personnes dont vous vous occupez et leurs alertes vous parviennent.',
    member: 'Dans le cercle',
    call: 'Appeler',
    text: 'Message',
    remove: 'Retirer',
    failed: 'Non ajouté. Réessayez.',
    alerts: 'alerte',
    noAlerts: 'Aucune alerte',
  },
  settings: {
    title: 'Réglages',
    account: 'Compte',
    name: 'Nom',
    noName: 'Compte sans nom',
    email: 'E-mail',
    app: 'Application',
    language: 'Langue',
    theme: 'Apparence',
    dark: 'Sombre',
    light: 'Clair',
    notifications: 'Notifications',
    notifOn: 'Activées',
    notifOff: 'Désactivées',
    notifDenied: 'Bloquées par le navigateur',
    notifUnsupported: 'Non prises en charge ici',
    privacy: 'Confidentialité',
    privacyTitle: 'Ce qui est gardé et ce qui ne l’est pas',
    privacyKeeps: 'Gardé : le verdict, le type de vérification, un court aperçu et l’heure.',
    privacyNotKept: 'Pas gardé : le message lui-même. Il n’est ni stocké ni journalisé.',
    help: 'Aide',
    helpBody: 'Vérifiez tout message ou lien avant de l’ouvrir ou d’y répondre. Le résultat dit pourquoi, et dit clairement ce que nous n’avons pas pu confirmer.',
    about: 'À propos de Sussbury',
    aboutBody: 'Sussbury vérifie les messages, les liens et les images, et dit pourquoi avant que vous fassiez confiance.',
    signOut: 'Se déconnecter',
    delete: 'Supprimer le compte',
    close: 'Fermer',
  },
};

const DE: ShellCopy = {
  back: 'Zurück',
  nav: { home: 'Start', check: 'Prüfen', family: 'Familie', history: 'Verlauf', settings: 'Einstellungen' },
  reports: { title: 'Berichte' },
  notifications: { title: 'Mitteilungen' },
  about: { title: 'Über die App' },
  academy: { title: 'Akademie' },
  home: {
    title: 'Sussbury',
    week: 'Diese Woche',
    lastCheck: 'Letzte Prüfung',
    noCheck: 'Noch keine Prüfung',
    stateEmpty: 'Bereit zum Prüfen',
    stateLoading: 'Wird geladen…',
    stateEmptySub: 'Noch nichts geprüft. Die erste Prüfung erscheint hier.',
    stateDanger: 'Diese Woche eine Gefahr',
    stateDangerSub: 'Öffne den Verlauf, um zu sehen, was wir gefunden haben.',
    stateUnsure: 'Etwas, das wir nicht bestätigen konnten',
    stateUnsureSub: 'Mindestens ein verdächtiges Ergebnis diese Woche.',
    stateCalm: 'Diese Woche nichts Gefährliches',
    stateCalmSub: 'Alles, was diese Woche geprüft wurde, war unbedenklich.',
    checkTitle: 'Nachricht oder Link prüfen',
    checkSub: 'Füge ein, was dich erreicht hat, bevor du ihm vertraust',
    checkCta: 'Jetzt prüfen',
    recent: 'Letzte Aktivität',
    seeAll: 'Alle ansehen',
    recentEmpty: 'Noch keine Aktivität. Deine erste Prüfung erscheint hier.',
    alerts: 'ungelesener Hinweis',
  },
  history: {
    title: 'Verlauf',
    all: 'Alle',
    kindUrl: 'Link',
    kindMessage: 'Nachricht',
    kindWallet: 'Wallet',
    kindImage: 'Bild',
    kindPhone: 'Nummer',
    empty: 'Noch kein Verlauf',
    emptyBody: 'Jede Prüfung wird hier mit Ergebnis und Zeit aufbewahrt.',
    goCheck: 'Jetzt prüfen',
    export: 'Exportieren',
    clear: 'Verlauf löschen',
    cleared: 'Verlauf gelöscht',
    clearFailed: 'Nicht gelöscht. Nochmal versuchen.',
    clearWarn: 'Das lässt sich nicht rückgängig machen. Der ganze Verlauf wird gelöscht.',
    savedMark: 'Gespeichert',
  },
  family: {
    title: 'Familie',
    add: 'Person hinzufügen',
    addTitle: 'Jemanden zum Kreis hinzufügen',
    name: 'Name',
    relationship: 'Beziehung',
    phone: 'Nummer',
    save: 'Hinzufügen',
    cancel: 'Abbrechen',
    empty: 'Der Kreis ist leer',
    emptyBody: 'Füge die Menschen hinzu, auf die du achtest, dann erreichen dich ihre Hinweise.',
    member: 'Im Kreis',
    call: 'Anrufen',
    text: 'Nachricht',
    remove: 'Entfernen',
    failed: 'Nicht hinzugefügt. Nochmal versuchen.',
    alerts: 'Hinweis',
    noAlerts: 'Keine Hinweise',
  },
  settings: {
    title: 'Einstellungen',
    account: 'Konto',
    name: 'Name',
    noName: 'Konto ohne Namen',
    email: 'E-Mail',
    app: 'App',
    language: 'Sprache',
    theme: 'Darstellung',
    dark: 'Dunkel',
    light: 'Hell',
    notifications: 'Mitteilungen',
    notifOn: 'An',
    notifOff: 'Aus',
    notifDenied: 'Vom Browser blockiert',
    notifUnsupported: 'Hier nicht unterstützt',
    privacy: 'Privatsphäre',
    privacyTitle: 'Was gespeichert wird und was nicht',
    privacyKeeps: 'Gespeichert: das Ergebnis, die Art der Prüfung, eine kurze Vorschau und die Zeit.',
    privacyNotKept: 'Nicht gespeichert: die Nachricht selbst. Sie wird nicht gespeichert und nicht protokolliert.',
    help: 'Hilfe',
    helpBody: 'Prüfe jede Nachricht und jeden Link, bevor du ihn öffnest oder beantwortest. Das Ergebnis sagt warum, und sagt klar, was wir nicht bestätigen konnten.',
    about: 'Über Sussbury',
    aboutBody: 'Sussbury prüft Nachrichten, Links und Bilder und sagt dir warum, bevor du vertraust.',
    signOut: 'Abmelden',
    delete: 'Konto löschen',
    close: 'Schließen',
  },
};

const ES: ShellCopy = {
  back: 'Atrás',
  nav: { home: 'Inicio', check: 'Revisar', family: 'Familia', history: 'Historial', settings: 'Ajustes' },
  reports: { title: 'Informes' },
  notifications: { title: 'Avisos' },
  about: { title: 'Acerca de' },
  academy: { title: 'Academia' },
  home: {
    title: 'Sussbury',
    week: 'Esta semana',
    lastCheck: 'Última comprobación',
    noCheck: 'Aún no hay comprobaciones',
    stateEmpty: 'Listo para comprobar',
    stateLoading: 'Cargando…',
    stateEmptySub: 'Todavía no has comprobado nada. La primera aparecerá aquí.',
    stateDanger: 'Algo peligroso esta semana',
    stateDangerSub: 'Abre el historial para ver qué encontramos.',
    stateUnsure: 'Algo que no pudimos confirmar',
    stateUnsureSub: 'Al menos un resultado dudoso esta semana.',
    stateCalm: 'Nada peligroso esta semana',
    stateCalmSub: 'Todo lo comprobado esta semana salió limpio.',
    checkTitle: 'Comprueba un mensaje o un enlace',
    checkSub: 'Pega lo que te llegó antes de confiar en ello',
    checkCta: 'Comprobar ahora',
    recent: 'Actividad reciente',
    seeAll: 'Ver todo',
    recentEmpty: 'Aún no hay actividad. Tu primera comprobación aparecerá aquí.',
    alerts: 'aviso sin leer',
  },
  history: {
    title: 'Historial',
    all: 'Todo',
    kindUrl: 'Enlace',
    kindMessage: 'Mensaje',
    kindWallet: 'Cartera',
    kindImage: 'Imagen',
    kindPhone: 'Número',
    empty: 'Aún no hay historial',
    emptyBody: 'Cada comprobación se guarda aquí con su resultado y su hora.',
    goCheck: 'Comprobar ahora',
    export: 'Exportar',
    clear: 'Borrar historial',
    cleared: 'Historial borrado',
    clearFailed: 'No se borró. Inténtalo otra vez.',
    clearWarn: 'Esto no se puede deshacer. Se borrará todo el historial.',
    savedMark: 'Guardado',
  },
  family: {
    title: 'Familia',
    add: 'Añadir un miembro',
    addTitle: 'Añadir a alguien al círculo',
    name: 'Nombre',
    relationship: 'Relación',
    phone: 'Número',
    save: 'Añadir',
    cancel: 'Cancelar',
    empty: 'El círculo está vacío',
    emptyBody: 'Añade a las personas que cuidas y sus avisos te llegarán.',
    member: 'En el círculo',
    call: 'Llamar',
    text: 'Mensaje',
    remove: 'Quitar',
    failed: 'No se añadió. Inténtalo otra vez.',
    alerts: 'aviso',
    noAlerts: 'Sin avisos',
  },
  settings: {
    title: 'Ajustes',
    account: 'Cuenta',
    name: 'Nombre',
    noName: 'Cuenta sin nombre',
    email: 'Correo',
    app: 'Aplicación',
    language: 'Idioma',
    theme: 'Apariencia',
    dark: 'Oscuro',
    light: 'Claro',
    notifications: 'Notificaciones',
    notifOn: 'Activadas',
    notifOff: 'Desactivadas',
    notifDenied: 'Bloqueadas por el navegador',
    notifUnsupported: 'No compatible aquí',
    privacy: 'Privacidad',
    privacyTitle: 'Qué se guarda y qué no',
    privacyKeeps: 'Se guarda: el resultado, el tipo de comprobación, un avance corto y la hora.',
    privacyNotKept: 'No se guarda: el mensaje en sí. Nunca se almacena ni se registra.',
    help: 'Ayuda',
    helpBody: 'Comprueba cualquier mensaje o enlace antes de abrirlo o responderlo. El resultado dice por qué y dice con claridad qué no pudimos confirmar.',
    about: 'Acerca de Sussbury',
    aboutBody: 'Sussbury comprueba mensajes, enlaces e imágenes, y te dice por qué antes de que confíes.',
    signOut: 'Cerrar sesión',
    delete: 'Eliminar cuenta',
    close: 'Cerrar',
  },
};

const NL: ShellCopy = {
  back: 'Terug',
  nav: { home: 'Start', check: 'Controleren', family: 'Gezin', history: 'Geschiedenis', settings: 'Instellingen' },
  reports: { title: 'Rapporten' },
  notifications: { title: 'Meldingen' },
  about: { title: 'Over de app' },
  academy: { title: 'Academie' },
  home: {
    title: 'Sussbury',
    week: 'Deze week',
    lastCheck: 'Laatste controle',
    noCheck: 'Nog geen controle',
    stateEmpty: 'Klaar om te controleren',
    stateLoading: 'Laden…',
    stateEmptySub: 'Nog niets gecontroleerd. De eerste controle verschijnt hier.',
    stateDanger: 'Iets gevaarlijks deze week',
    stateDangerSub: 'Open de geschiedenis om te zien wat we vonden.',
    stateUnsure: 'Iets dat we niet konden bevestigen',
    stateUnsureSub: 'Minstens één verdacht resultaat deze week.',
    stateCalm: 'Niets gevaarlijks deze week',
    stateCalmSub: 'Alles wat deze week is gecontroleerd, was in orde.',
    checkTitle: 'Controleer een bericht of een link',
    checkSub: 'Plak wat je bereikte voordat je het vertrouwt',
    checkCta: 'Nu controleren',
    recent: 'Recente activiteit',
    seeAll: 'Alles zien',
    recentEmpty: 'Nog geen activiteit. Je eerste controle verschijnt hier.',
    alerts: 'ongelezen melding',
  },
  history: {
    title: 'Geschiedenis',
    all: 'Alles',
    kindUrl: 'Link',
    kindMessage: 'Bericht',
    kindWallet: 'Wallet',
    kindImage: 'Afbeelding',
    kindPhone: 'Nummer',
    empty: 'Nog geen geschiedenis',
    emptyBody: 'Elke controle wordt hier bewaard met resultaat en tijd.',
    goCheck: 'Nu controleren',
    export: 'Exporteren',
    clear: 'Geschiedenis wissen',
    cleared: 'Geschiedenis gewist',
    clearFailed: 'Niet gewist. Probeer opnieuw.',
    clearWarn: 'Dit kan niet ongedaan worden gemaakt. De hele geschiedenis wordt gewist.',
    savedMark: 'Opgeslagen',
  },
  family: {
    title: 'Gezin',
    add: 'Lid toevoegen',
    addTitle: 'Iemand aan de kring toevoegen',
    name: 'Naam',
    relationship: 'Relatie',
    phone: 'Nummer',
    save: 'Toevoegen',
    cancel: 'Annuleren',
    empty: 'De kring is leeg',
    emptyBody: 'Voeg de mensen toe op wie je let, dan bereiken hun meldingen jou.',
    member: 'In de kring',
    call: 'Bellen',
    text: 'Bericht',
    remove: 'Verwijderen',
    failed: 'Niet toegevoegd. Probeer opnieuw.',
    alerts: 'melding',
    noAlerts: 'Geen meldingen',
  },
  settings: {
    title: 'Instellingen',
    account: 'Account',
    name: 'Naam',
    noName: 'Account zonder naam',
    email: 'E-mail',
    app: 'App',
    language: 'Taal',
    theme: 'Weergave',
    dark: 'Donker',
    light: 'Licht',
    notifications: 'Meldingen',
    notifOn: 'Aan',
    notifOff: 'Uit',
    notifDenied: 'Geblokkeerd door de browser',
    notifUnsupported: 'Hier niet ondersteund',
    privacy: 'Privacy',
    privacyTitle: 'Wat wordt bewaard en wat niet',
    privacyKeeps: 'Bewaard: het resultaat, het soort controle, een korte voorbeeldtekst en de tijd.',
    privacyNotKept: 'Niet bewaard: het bericht zelf. Het wordt nooit opgeslagen of gelogd.',
    help: 'Hulp',
    helpBody: 'Controleer elk bericht of elke link voordat je hem opent of beantwoordt. Het resultaat zegt waarom, en zegt eerlijk wat we niet konden bevestigen.',
    about: 'Over Sussbury',
    aboutBody: 'Sussbury controleert berichten, links en afbeeldingen, en zegt waarom voordat je vertrouwt.',
    signOut: 'Afmelden',
    delete: 'Account verwijderen',
    close: 'Sluiten',
  },
};

export const SHELL: Record<Language, ShellCopy> = {
  Arabic: AR,
  English: EN,
  French: FR,
  German: DE,
  Spanish: ES,
  Dutch: NL,
};

export function shellCopy(language: Language): ShellCopy {
  return SHELL[language] ?? EN;
}

/**
 * Whether a stored preview is the type word itself rather than a preview.
 *
 * A message row keeps no text, so its preview was the word "message" in the
 * language the scan was made in. Next to the chip that now says the same word,
 * that reads as a contradiction: a picture row showed «صورة» on the chip and
 * «رسالة» above it. Every language is checked, because the row remembers the
 * language of the scan, not the one being read now.
 */
export function isKindWord(value: string): boolean {
  const word = value.trim();
  if (!word) return false;
  return Object.values(SHELL).some((copy) =>
    [copy.history.kindUrl, copy.history.kindMessage, copy.history.kindWallet, copy.history.kindImage].includes(word),
  );
}

/**
 * A count with its noun. Arabic needs four forms; the other five need two, and
 * a bare number in front of a singular noun is the one thing that reads wrong
 * in every one of them.
 */
const FORMS: Record<Language, Record<'checks' | 'alerts' | 'members', string[]>> = {
  Arabic: {
    checks: ['فحص', 'فحصان', 'فحوصات', 'فحصاً'],
    alerts: ['تنبيه', 'تنبيهان', 'تنبيهات', 'تنبيهاً'],
    members: ['عضو', 'عضوان', 'أعضاء', 'عضواً'],
  },
  English: { checks: ['check', 'checks'], alerts: ['alert', 'alerts'], members: ['member', 'members'] },
  French: { checks: ['vérification', 'vérifications'], alerts: ['alerte', 'alertes'], members: ['membre', 'membres'] },
  German: { checks: ['Prüfung', 'Prüfungen'], alerts: ['Hinweis', 'Hinweise'], members: ['Mitglied', 'Mitglieder'] },
  Spanish: { checks: ['comprobación', 'comprobaciones'], alerts: ['aviso', 'avisos'], members: ['miembro', 'miembros'] },
  Dutch: { checks: ['controle', 'controles'], alerts: ['melding', 'meldingen'], members: ['lid', 'leden'] },
};

export function countLabel(n: number, language: Language, kind: 'checks' | 'alerts' | 'members'): string {
  const forms = FORMS[language]?.[kind] ?? FORMS.English[kind];
  if (forms.length === 4) {
    const mod = n % 100;
    if (n === 1) return forms[0];
    if (n === 2) return forms[1];
    if (mod >= 3 && mod <= 10) return forms[2];
    return forms[3];
  }
  return n === 1 ? forms[0] : forms[1];
}

/** «3 فحوصات», «1 check», «0 checks». */
export function withCount(n: number, language: Language, kind: 'checks' | 'alerts' | 'members'): string {
  return `${n} ${countLabel(n, language, kind)}`;
}

/**
 * The header word on a finished check. The result is its own screen, so it says
 * its own name instead of keeping the name of the field it came from.
 */
const RESULT_TITLE: Record<string, string> = {
  ar: 'النتيجة',
  en: 'Result',
  fr: 'Résultat',
  es: 'Resultado',
  de: 'Ergebnis',
  nl: 'Resultaat',
};

const RESULT_LANG: Record<string, string> = {
  Arabic: 'ar',
  English: 'en',
  French: 'fr',
  Spanish: 'es',
  German: 'de',
  Dutch: 'nl',
};

export const resultTitle = (language: Language) => RESULT_TITLE[RESULT_LANG[language] ?? 'en'] ?? RESULT_TITLE.en;
