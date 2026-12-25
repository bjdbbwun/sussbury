// The same two documents in the five other languages.
//
// Written from the Arabic, section for section, in the same order and with the
// same claims. Nothing is added for a foreign reader and nothing is dropped:
// a person reading the English terms must be able to rely on the same
// sentences as a person reading the Arabic ones. The only thing that changes
// besides the language is the name of the country in the Latin script.
//
// The operator and the mailbox come from operator.ts, so the address is still
// written once for the whole app.

import { CONTACT_EMAIL } from '../lib/operator';
import type { LegalSection } from './legal-docs';

const OPERATOR = 'Sussbury';
const MAIL = CONTACT_EMAIL;

const LAW_EN = 'the Kingdom of Morocco';
const LAW_FR = 'Maroc';
const LAW_ES = 'Marruecos';
const LAW_DE = 'Marokko';
const LAW_NL = 'Marokko';

export const TERMS_EN: LegalSection[] = [
  {
    heading: 'Who we are, and what the service is',
    body: [
      `Sussbury is a service run by an operator named ${OPERATOR}, established in ${LAW_EN}.`,
      'The service checks a link, a message or a picture before you open it, and tells you what it found: known signs of fraud, a recently registered domain, or a name that resembles a well-known one. It also has a family layer: a small circle that is alerted when a check on one of its members comes back dangerous.',
      'The service is free today: no subscription and no payment. If that changes in the future, it will be announced before it takes effect, and nothing will be charged without your agreement.',
    ],
  },
  {
    heading: 'Permitted use',
    body: [
      'You use the service to check what reaches you, or what you are entitled to check.',
      'You may not check other people\u2019s messages or links without the right to do so, attempt to break into the service or go beyond its limits or disrupt it, use it in a heavy automated way that harms it or harms others, or use it to hurt anyone or to deceive.',
      'Anyone who does so may be barred from the service.',
    ],
  },
  {
    heading: 'The limits of the service',
    body: [
      'A check is an automated assessment, built on rules, lists and an outside analysis service. It is not a guarantee, not a court ruling, and not an accusation against a person.',
      'When we say \u201cwe found no evidence\u201d, we mean that we found nothing in our sources against this content, not that the content is absolutely safe. When we say \u201cdangerous\u201d, we mean that the signs match known fraud, not that anything has been proven against anyone.',
      'The final decision to open a link, send money or share information remains yours alone.',
    ],
  },
  {
    heading: 'The account and its deletion',
    body: [
      'You need an account to use the service. You are responsible for your password and for the device you sign in from.',
      'You can delete your account at any time from the settings, without giving a reason and without charge. Deletion removes your account, your check history and the evidence attached to it, the reports linked to your account, your profile data, and your link to the family circle. It also removes the linked phone report from the shared score; other reports may keep the score above the spam threshold. Each report loses half its weight every 30 days, and spam is shown while the total score is at least 0.25.',
      'We may keep what the law requires us to keep, and what no longer identifies a person.',
    ],
  },
  {
    heading: 'Liability',
    body: [
      'The service is provided \u201cas is\u201d. We do not guarantee that every fraud will be detected, that every result is correct, or that the service will not be interrupted.',
      'To the extent the law allows, we are not liable for a loss or a damage arising from relying on a check result alone, or from being unable to use the service.',
      'Nothing in these terms limits a liability that cannot be limited by law.',
    ],
  },
  {
    heading: 'Changes',
    body: [
      'These terms may change as the service changes. If a change is substantial, we tell you before it takes effect, and we show the date of the last update at the top of the page.',
      'Your continued use of the service after a change takes effect means you accept it.',
    ],
  },
  {
    heading: 'Governing law',
    body: [
      `These terms are governed by the laws of ${LAW_EN}, and any dispute is brought before its courts.`,
    ],
  },
  {
    heading: 'Contact',
    body: [
      `For any question about these terms, or for a request about your account: ${MAIL}`,
    ],
  },
];

export const PRIVACY_EN: LegalSection[] = [
  {
    heading: 'Who we are',
    body: [
      `Sussbury is a service run by an operator named ${OPERATOR}, established in ${LAW_EN}.`,
      `For any request about your data: ${MAIL}`,
    ],
  },
  {
    heading: 'What we collect',
    body: [
      'For each check: its type (a link, a message or a picture), the verdict it produced, its time, the score and the reasons for the verdict. For a check on a link we keep the host name and the path, not the whole page.',
      'For your account: your email address, the name you enter, and your phone number if you enter it yourself (it is optional).',
      'If you use the family circle: the phone number of the member you invite, the relationship you set, the level of what you share, and the alerts that were sent.',
      'Reports you submit about accounts and links remain linked to your account. A phone-number report is added to the shared registry described below.',
      'When you report a phone number, we store the number, category, current report count and report dates in a shared registry. Other users see the number, category and current count, but not your name or message text. The service keeps an internal reference to the existing report to avoid duplicate counts; users cannot see that reference. Each report loses half its weight every 30 days. The number is labelled spam while the combined score is at least 0.25. Two independent reports at least 24 hours apart show as multiple reports. If all reports arrive within 48 hours and none follow for 30 days, the number may be marked as possible caller-ID spoofing. Deleting your account removes its linked report and lowers the shared score.',
    ],
  },
  {
    heading: 'What we do not collect',
    body: [
      'The text of the message you check is not stored with us: we keep the verdict and its time only.',
      'The picture you check is not stored, and nothing of it remains after it has been read.',
      'We do not record calls, we do not read the address book, and we do not ask for your location unless you use the location level in an emergency.',
      'We use no tracking cookies and no advertising.',
    ],
  },
  {
    heading: 'An outside analysis service',
    body: [
      'When the rules are not enough to judge a message, its text, or the text read from a picture, is sent to an outside analysis service (Cloudflare) to be read automatically, and the verdict comes back.',
      'We do not store that text, and it is kept in the service\u2019s cache only as an anonymous verdict keyed by a digital fingerprint of the text, not the text itself.',
    ],
  },
  {
    heading: 'How long we keep it',
    body: [
      'Your check history stays in your account until you delete it or delete your account.',
      'The location of an emergency alert is deleted after twenty-four hours.',
      'When you delete your account, what the terms list is deleted: your account, your history, the reports linked to your account, your profile and your link to the circle. The linked phone report is removed from the shared score; other reports may keep the score above the spam threshold. Each report loses half its weight every 30 days, and spam is shown while the total score is at least 0.25.',
    ],
  },
  {
    heading: 'Your rights',
    body: [
      'You may ask for a copy of your data, ask for anything wrong to be corrected, ask for it to be deleted, and object to a particular processing.',
      `Write your request from the address registered on the account to ${MAIL}, and we answer within a reasonable time.`,
    ],
  },
  {
    heading: 'Local storage',
    body: [
      'We keep your language and your appearance in your browser, and a mark that you have finished the welcome screens. These are not tracking cookies, they are not sent to anyone, and they are cleared when you clear the site\u2019s data.',
    ],
  },
  {
    heading: 'Children',
    body: [
      'The service is not aimed at anyone under eighteen without the consent of their parents or of the person who has authority over them.',
    ],
  },
  {
    heading: 'Users in the European Union',
    body: [
      'If you use the service from the European Union, the processing of your data is subject to the General Data Protection Regulation (GDPR).',
      'The legal basis for the processing: our legitimate interest in protecting the user against fraud, and your consent when you give us your data of your own accord, the name, the phone number and the report you submit.',
      `You have the right to access your data, to have it corrected, erased, restricted or transferred, and to object to its processing. Write your request from the address registered on the account to ${MAIL}.`,
      'You may also complain to the data protection authority in your country of residence.',
      'Automated processing may take place outside your country of residence, including through the analysis service mentioned above. In every case we do not store the text of your message with us.',
    ],
  },
  {
    heading: 'Changes',
    body: [
      'If this policy changes substantially, we tell you before it takes effect, and we show the date of the last update at the top of the page.',
    ],
  },
];

export const TERMS_FR: LegalSection[] = [
  {
    heading: 'Qui nous sommes, et ce qu’est le service',
    body: [
      `Sussbury est un service exploité par un opérateur du nom de ${OPERATOR}, établi au ${LAW_FR}.`,
      'Le service vérifie un lien, un message ou une image avant que vous ne l’ouvriez, et vous dit ce qu’il a trouvé : des signes de fraude connus, un domaine récemment enregistré, ou un nom qui ressemble à un nom connu. Il comporte aussi une couche familiale : un petit cercle qui est alerté lorsqu’une vérification sur l’un de ses membres revient comme dangereuse.',
      'Le service est gratuit aujourd’hui : ni abonnement ni paiement. Si cela change à l’avenir, ce sera annoncé avant son entrée en vigueur, et rien ne sera débité sans votre accord.',
    ],
  },
  {
    heading: 'Usage autorisé',
    body: [
      'Vous utilisez le service pour vérifier ce qui vous parvient, ou ce que vous avez le droit de vérifier.',
      'Il est interdit de vérifier les messages ou les liens d’autrui sans y avoir droit, de tenter de pénétrer le service, de dépasser ses limites ou de le perturber, de l’utiliser de façon automatisée et intensive au point de lui nuire ou de nuire à autrui, ni de l’utiliser pour faire du mal à quelqu’un ou pour tromper.',
      'Quiconque y contrevient peut être privé du service.',
    ],
  },
  {
    heading: 'Les limites du service',
    body: [
      'Une vérification est une appréciation automatique, fondée sur des règles, des listes et un service d’analyse externe. Ce n’est ni une garantie, ni une décision de justice, ni une accusation contre une personne.',
      'Quand nous disons « nous n’avons trouvé aucune preuve », cela veut dire que nos sources ne contiennent rien contre ce contenu, et non que le contenu est absolument sûr. Quand nous disons « dangereux », cela veut dire que les signes correspondent à une fraude connue, et non que quelque chose a été prouvé contre qui que ce soit.',
      'La décision finale d’ouvrir un lien, d’envoyer de l’argent ou de partager une information vous revient à vous seul.',
    ],
  },
  {
    heading: 'Le compte et sa suppression',
    body: [
      'Un compte est nécessaire pour utiliser le service. Vous êtes responsable de votre mot de passe et de l’appareil depuis lequel vous vous connectez.',
      'Vous pouvez supprimer votre compte à tout moment depuis les réglages, sans motif et sans frais. La suppression efface votre compte, votre historique de vérifications et les preuves qui y sont liées, les signalements liés à votre compte, les données de votre profil et votre lien au cercle familial. Elle retire aussi le signalement téléphonique lié du score partagé ; d’autres signalements peuvent maintenir le score au-dessus du seuil spam. Le poids de chaque signalement est divisé par deux tous les 30 jours ; le spam est affiché tant que le score total atteint 0,25.',
      'Nous pouvons conserver ce que la loi nous oblige à conserver, et ce qui n’identifie plus une personne.',
    ],
  },
  {
    heading: 'Responsabilité',
    body: [
      'Le service est fourni « en l’état ». Nous ne garantissons pas que toute fraude sera détectée, ni que tout résultat est exact, ni que le service ne s’interrompra pas.',
      'Dans les limites permises par la loi, nous ne sommes pas responsables d’une perte ou d’un dommage résultant du seul fait de se fier à un résultat de vérification, ou de l’impossibilité d’utiliser le service.',
      'Rien dans ces conditions ne limite une responsabilité qui ne peut être limitée par la loi.',
    ],
  },
  {
    heading: 'Modifications',
    body: [
      'Ces conditions peuvent changer avec le service. Si un changement est important, nous vous en informons avant son entrée en vigueur, et nous indiquons la date de la dernière mise à jour en haut de la page.',
      'La poursuite de l’utilisation du service après l’entrée en vigueur d’un changement vaut acceptation.',
    ],
  },
  {
    heading: 'Droit applicable',
    body: [
      `Ces conditions sont régies par les lois du ${LAW_FR}, et tout litige est porté devant ses tribunaux.`,
    ],
  },
  {
    heading: 'Contact',
    body: [
      `Pour toute question sur ces conditions, ou pour une demande concernant votre compte : ${MAIL}`,
    ],
  },
];

export const PRIVACY_FR: LegalSection[] = [
  {
    heading: 'Qui nous sommes',
    body: [
      `Sussbury est un service exploité par un opérateur du nom de ${OPERATOR}, établi au ${LAW_FR}.`,
      `Pour toute demande concernant vos données : ${MAIL}`,
    ],
  },
  {
    heading: 'Ce que nous collectons',
    body: [
      'Pour chaque vérification : son type (un lien, un message ou une image), la conclusion à laquelle elle a abouti, son heure, le score et les raisons de la conclusion. Pour une vérification de lien, nous conservons le nom d’hôte et le chemin, pas la page entière.',
      'Pour votre compte : votre adresse e-mail, le nom que vous saisissez et votre numéro de téléphone si vous le saisissez vous-même (il est facultatif).',
      'Si vous utilisez le cercle familial : le numéro de téléphone du membre que vous invitez, la relation que vous définissez, le niveau de ce que vous partagez et les alertes envoyées.',
      'Les signalements que vous faites au sujet d’un compte ou d’un lien restent liés à votre compte. Un signalement de numéro de téléphone est ajouté au registre partagé décrit ci-dessous.',
      'Lorsque vous signalez un numéro, nous conservons le numéro, la catégorie, le nombre actuel et les dates des signalements dans un registre partagé. Les autres utilisateurs voient le numéro, la catégorie et le nombre actuel, mais pas votre nom ni le texte de votre message. Le service conserve une référence interne au signalement existant afin d’éviter les doublons ; les utilisateurs ne peuvent pas voir cette référence. Le poids de chaque signalement est divisé par deux tous les 30 jours. Le numéro est étiqueté spam si le score combiné atteint 0,25. Deux signalements indépendants espacés d’au moins 24 heures sont présentés comme multiples. Si tous les signalements arrivent dans une période de 48 heures et qu’aucun ne suit pendant 30 jours, le numéro peut être signalé comme usurpation possible de l’identifiant d’appelant. La suppression de votre compte retire le signalement lié et réduit le score partagé.',
    ],
  },
  {
    heading: 'Ce que nous ne collectons pas',
    body: [
      'Le texte du message que vous vérifiez n’est pas conservé chez nous : nous gardons la conclusion et son heure, rien de plus.',
      'L’image que vous vérifiez n’est pas conservée, et il n’en reste rien après sa lecture.',
      'Nous n’enregistrons pas les appels, nous ne lisons pas le carnet de contacts, et nous ne demandons pas votre position sauf si vous utilisez le niveau de position en cas d’urgence.',
      'Nous n’utilisons ni cookies de suivi ni publicité.',
    ],
  },
  {
    heading: 'Un service d’analyse externe',
    body: [
      'Lorsque les règles ne suffisent pas à juger un message, son texte, ou le texte lu dans une image, est envoyé à un service d’analyse externe (Cloudflare) pour être lu automatiquement, puis la conclusion revient.',
      'Nous ne conservons pas ce texte, et il n’est gardé dans le cache du service que sous la forme d’une conclusion anonyme dont la clé est une empreinte numérique du texte, non le texte lui-même.',
    ],
  },
  {
    heading: 'Durée de conservation',
    body: [
      'L’historique de vos vérifications reste dans votre compte jusqu’à ce que vous l’effaciez ou supprimiez votre compte.',
      'La position d’une alerte d’urgence est supprimée au bout de vingt-quatre heures.',
      'Lorsque vous supprimez votre compte, ce que les conditions énumèrent est effacé : votre compte, votre historique, les signalements liés à votre compte, votre profil et votre lien au cercle. Le signalement téléphonique lié est retiré du score partagé ; d’autres signalements peuvent maintenir le score au-dessus du seuil spam. Le poids de chaque signalement est divisé par deux tous les 30 jours ; le spam est affiché tant que le score total atteint 0,25.',
    ],
  },
  {
    heading: 'Vos droits',
    body: [
      'Vous pouvez demander une copie de vos données, demander la correction de ce qui est inexact, demander leur effacement et vous opposer à un traitement donné.',
      `Écrivez votre demande depuis l’adresse enregistrée sur le compte à ${MAIL}, et nous répondons dans un délai raisonnable.`,
    ],
  },
  {
    heading: 'Stockage local',
    body: [
      'Nous conservons dans votre navigateur votre langue et votre apparence, ainsi qu’une marque indiquant que vous avez terminé les écrans d’accueil. Ce ne sont pas des cookies de suivi, ils ne sont envoyés à personne et ils disparaissent quand vous effacez les données du site.',
    ],
  },
  {
    heading: 'Enfants',
    body: [
      'Le service ne s’adresse pas aux personnes de moins de dix-huit ans sans l’accord de leurs parents ou de la personne qui a autorité sur elles.',
    ],
  },
  {
    heading: 'Utilisateurs dans l’Union européenne',
    body: [
      'Si vous utilisez le service depuis l’Union européenne, le traitement de vos données relève du règlement général sur la protection des données (RGPD).',
      'Base légale du traitement : notre intérêt légitime à protéger l’utilisateur contre la fraude, et votre consentement lorsque vous nous donnez vos données de votre plein gré — le nom, le numéro de téléphone et le signalement que vous faites.',
      `Vous avez le droit d’accéder à vos données, de les faire rectifier, effacer, limiter ou transférer, et de vous opposer à leur traitement. Écrivez votre demande depuis l’adresse enregistrée sur le compte à ${MAIL}.`,
      'Vous pouvez aussi saisir l’autorité de protection des données compétente dans votre pays de résidence.',
      'Le traitement automatisé peut avoir lieu hors de votre pays de résidence, notamment par le service d’analyse mentionné plus haut. En tout état de cause, nous ne conservons pas chez nous le texte de votre message.',
    ],
  },
  {
    heading: 'Modifications',
    body: [
      'Si cette politique change de façon importante, nous vous en informons avant son entrée en vigueur, et nous indiquons la date de la dernière mise à jour en haut de la page.',
    ],
  },
];

export const TERMS_ES: LegalSection[] = [
  {
    heading: 'Quiénes somos y qué es el servicio',
    body: [
      `Sussbury es un servicio gestionado por un operador llamado ${OPERATOR}, establecido en ${LAW_ES}.`,
      'El servicio comprueba un enlace, un mensaje o una imagen antes de que los abras, y te dice lo que ha encontrado: señales de fraude conocidas, un dominio registrado hace poco o un nombre que se parece a uno conocido. También tiene una capa familiar: un círculo pequeño al que se avisa cuando una comprobación sobre uno de sus miembros resulta peligrosa.',
      'El servicio es gratuito hoy: ni suscripción ni pago. Si eso cambia en el futuro, se anunciará antes de que entre en vigor, y no se cobrará nada sin tu acuerdo.',
    ],
  },
  {
    heading: 'Uso permitido',
    body: [
      'Usas el servicio para comprobar lo que te llega, o lo que tienes derecho a comprobar.',
      'No puedes comprobar mensajes o enlaces de otras personas sin tener derecho a ello, ni intentar entrar en el servicio, superar sus límites o interrumpirlo, ni usarlo de forma automatizada e intensiva que le perjudique o perjudique a otros, ni usarlo para dañar a alguien o para engañar.',
      'Quien lo haga puede quedar excluido del servicio.',
    ],
  },
  {
    heading: 'Los límites del servicio',
    body: [
      'Una comprobación es una valoración automática, basada en reglas, listas y un servicio de análisis externo. No es una garantía, ni una decisión judicial, ni una acusación contra una persona.',
      'Cuando decimos «no hemos encontrado pruebas», queremos decir que no hemos encontrado nada en nuestras fuentes contra este contenido, no que el contenido sea absolutamente seguro. Cuando decimos «peligroso», queremos decir que las señales coinciden con un fraude conocido, no que se haya probado algo contra nadie.',
      'La decisión final de abrir un enlace, enviar dinero o compartir una información sigue siendo solo tuya.',
    ],
  },
  {
    heading: 'La cuenta y su eliminación',
    body: [
      'Necesitas una cuenta para usar el servicio. Eres responsable de tu contraseña y del dispositivo desde el que entras.',
      'Puedes eliminar tu cuenta en cualquier momento desde los ajustes, sin dar motivos y sin coste. La eliminación borra tu cuenta, tu historial de comprobaciones y las pruebas asociadas, los avisos vinculados a tu cuenta, los datos de tu perfil y tu vínculo con el círculo familiar. Al eliminar la cuenta se quita del score compartido el aviso telefónico vinculado; otros avisos pueden mantener el score por encima del umbral de spam. El peso de cada aviso se reduce a la mitad cada 30 días y se muestra spam mientras la puntuación total sea al menos 0,25.',
      'Podemos conservar lo que la ley nos obliga a conservar, y lo que ya no identifica a una persona.',
    ],
  },
  {
    heading: 'Responsabilidad',
    body: [
      'El servicio se presta «tal cual». No garantizamos que se detecte todo fraude, ni que todo resultado sea correcto, ni que el servicio no se interrumpa.',
      'En la medida en que la ley lo permite, no respondemos de una pérdida o un daño que derive de confiar solo en un resultado de comprobación, ni de no poder usar el servicio.',
      'Nada en estos términos limita una responsabilidad que la ley no permita limitar.',
    ],
  },
  {
    heading: 'Cambios',
    body: [
      'Estos términos pueden cambiar con el servicio. Si el cambio es sustancial, te avisamos antes de que entre en vigor, e indicamos la fecha de la última actualización en la parte superior de la página.',
      'Si sigues usando el servicio después de que un cambio entre en vigor, lo aceptas.',
    ],
  },
  {
    heading: 'Ley aplicable',
    body: [
      `Estos términos se rigen por las leyes de ${LAW_ES}, y cualquier disputa se somete a sus tribunales.`,
    ],
  },
  {
    heading: 'Contacto',
    body: [
      `Para cualquier pregunta sobre estos términos, o para una solicitud relativa a tu cuenta: ${MAIL}`,
    ],
  },
];

export const PRIVACY_ES: LegalSection[] = [
  {
    heading: 'Quiénes somos',
    body: [
      `Sussbury es un servicio gestionado por un operador llamado ${OPERATOR}, establecido en ${LAW_ES}.`,
      `Para cualquier solicitud relativa a tus datos: ${MAIL}`,
    ],
  },
  {
    heading: 'Qué recogemos',
    body: [
      'De cada comprobación: su tipo (un enlace, un mensaje o una imagen), el veredicto al que llegó, su hora, la puntuación y los motivos del veredicto. En una comprobación de enlace guardamos el nombre del host y la ruta, no la página entera.',
      'De tu cuenta: tu dirección de correo, el nombre que escribes y tu número de teléfono si lo introduces tú (es opcional).',
      'Si usas el círculo familiar: el número de teléfono del miembro al que invitas, la relación que defines, el nivel de lo que compartes y los avisos enviados.',
      'Los avisos que envías sobre cuentas y enlaces siguen vinculados a tu cuenta. El aviso sobre un número de teléfono se añade al registro compartido que se describe abajo.',
      'Cuando denuncias un número de teléfono, guardamos el número, la categoría, el recuento actual y las fechas de las denuncias en un registro compartido. Otros usuarios ven el número, la categoría y el recuento actual, pero no tu nombre ni el texto de tu mensaje. El servicio conserva una referencia interna al aviso existente para evitar duplicados; los usuarios no pueden verla. El peso de cada denuncia se reduce a la mitad cada 30 días. El número se etiqueta como spam si la puntuación combinada alcanza 0,25. Dos denuncias independientes separadas por al menos 24 horas aparecen como varias denuncias. Si todas llegan en 48 horas y no llega ninguna más durante 30 días, el número puede marcarse como posible suplantación del identificador de llamada. Al eliminar tu cuenta se borra el aviso vinculado y baja la puntuación compartida.',
    ],
  },
  {
    heading: 'Qué no recogemos',
    body: [
      'El texto del mensaje que compruebas no se guarda de nuestro lado: guardamos el veredicto y su hora.',
      'La imagen que compruebas no se guarda, y no queda nada de ella después de leerla.',
      'No grabamos llamadas, no leemos la agenda de contactos y no pedimos tu ubicación salvo que uses el nivel de ubicación en una emergencia.',
      'No usamos cookies de seguimiento ni publicidad.',
    ],
  },
  {
    heading: 'Un servicio de análisis externo',
    body: [
      'Cuando las reglas no bastan para juzgar un mensaje, su texto, o el texto leído de una imagen, se envía a un servicio de análisis externo (Cloudflare) para que lo lea automáticamente, y vuelve el veredicto.',
      'No guardamos ese texto, y en la caché del servicio solo queda un veredicto anónimo cuya clave es una huella digital del texto, no el texto.',
    ],
  },
  {
    heading: 'Cuánto tiempo lo guardamos',
    body: [
      'Tu historial de comprobaciones permanece en tu cuenta hasta que lo borres o elimines tu cuenta.',
      'La ubicación de un aviso de emergencia se borra a las veinticuatro horas.',
      'Cuando eliminas tu cuenta se borra lo que enumeran los términos: tu cuenta, tu historial, los avisos vinculados a tu cuenta, tu perfil y tu vínculo con el círculo. El aviso telefónico vinculado se quita de la puntuación compartida; otros avisos pueden mantenerla por encima del umbral de spam. El peso de cada aviso se reduce a la mitad cada 30 días y se muestra spam mientras la puntuación total sea al menos 0,25.',
    ],
  },
  {
    heading: 'Tus derechos',
    body: [
      'Puedes pedir una copia de tus datos, pedir que se corrija lo que está mal, pedir que se borren y oponerte a un tratamiento concreto.',
      `Escribe tu solicitud desde la dirección registrada en la cuenta a ${MAIL}, y respondemos en un plazo razonable.`,
    ],
  },
  {
    heading: 'Almacenamiento local',
    body: [
      'Guardamos en tu navegador tu idioma y tu apariencia, y una marca de que has terminado las pantallas de bienvenida. No son cookies de seguimiento, no se envían a nadie y desaparecen cuando borras los datos del sitio.',
    ],
  },
  {
    heading: 'Menores',
    body: [
      'El servicio no se dirige a menores de dieciocho años sin el consentimiento de sus padres o de quien tenga autoridad sobre ellos.',
    ],
  },
  {
    heading: 'Usuarios en la Unión Europea',
    body: [
      'Si usas el servicio desde la Unión Europea, el tratamiento de tus datos se rige por el Reglamento General de Protección de Datos (RGPD).',
      'Base jurídica del tratamiento: nuestro interés legítimo en proteger al usuario contra el fraude, y tu consentimiento cuando nos das tus datos por tu propia voluntad: el nombre, el número de teléfono y el aviso que envías.',
      `Tienes derecho a acceder a tus datos, a que se rectifiquen, se supriman, se limite su tratamiento, a su portabilidad y a oponerte a él. Escribe tu solicitud desde la dirección registrada en la cuenta a ${MAIL}.`,
      'También puedes reclamar ante la autoridad de protección de datos competente de tu país de residencia.',
      'El tratamiento automatizado puede realizarse fuera de tu país de residencia, incluso a través del servicio de análisis mencionado arriba. En todo caso, no guardamos de nuestro lado el texto de tu mensaje.',
    ],
  },
  {
    heading: 'Cambios',
    body: [
      'Si esta política cambia de forma sustancial, te avisamos antes de que entre en vigor, e indicamos la fecha de la última actualización en la parte superior de la página.',
    ],
  },
];

export const TERMS_DE: LegalSection[] = [
  {
    heading: 'Wer wir sind und was der Dienst ist',
    body: [
      `Sussbury ist ein Dienst eines Betreibers namens ${OPERATOR} mit Sitz in ${LAW_DE}.`,
      'Der Dienst prüft einen Link, eine Nachricht oder ein Bild, bevor du es öffnest, und sagt dir, was er gefunden hat: bekannte Betrugsmerkmale, eine frisch registrierte Domain oder einen Namen, der einem bekannten ähnelt. Dazu kommt eine Familienebene: ein kleiner Kreis, der alarmiert wird, wenn eine Prüfung auf eines seiner Mitglieder gefährlich ausfällt.',
      'Der Dienst ist heute kostenlos: kein Abonnement und keine Zahlung. Ändert sich das künftig, wird es vor dem Inkrafttreten angekündigt, und nichts wird ohne deine Zustimmung abgebucht.',
    ],
  },
  {
    heading: 'Zulässige Nutzung',
    body: [
      'Du nutzt den Dienst, um zu prüfen, was dich erreicht, oder was zu prüfen du berechtigt bist.',
      'Es ist nicht erlaubt, Nachrichten oder Links anderer ohne Berechtigung zu prüfen, in den Dienst einzudringen, seine Grenzen zu überschreiten oder ihn zu stören, ihn in massiver automatisierter Weise zu nutzen, die ihm oder anderen schadet, oder ihn zu benutzen, um jemandem zu schaden oder zu täuschen.',
      'Wer dagegen verstößt, kann vom Dienst ausgeschlossen werden.',
    ],
  },
  {
    heading: 'Die Grenzen des Dienstes',
    body: [
      'Eine Prüfung ist eine automatische Einschätzung, gestützt auf Regeln, Listen und einen externen Analysedienst. Sie ist keine Garantie, kein Gerichtsurteil und keine Anschuldigung gegen eine Person.',
      'Wenn wir sagen „wir haben keine Belege gefunden“, heißt das, dass unsere Quellen nichts gegen diesen Inhalt enthalten, nicht dass der Inhalt völlig sicher ist. Wenn wir „gefährlich“ sagen, heißt das, dass die Merkmale zu bekanntem Betrug passen, nicht dass jemandem etwas nachgewiesen wurde.',
      'Die letzte Entscheidung, einen Link zu öffnen, Geld zu senden oder eine Information zu teilen, bleibt allein bei dir.',
    ],
  },
  {
    heading: 'Das Konto und seine Löschung',
    body: [
      'Du brauchst ein Konto, um den Dienst zu nutzen. Du bist für dein Passwort und für das Gerät verantwortlich, von dem du dich anmeldest.',
      'Du kannst dein Konto jederzeit in den Einstellungen löschen, ohne Angabe von Gründen und ohne Kosten. Die Löschung entfernt dein Konto, deinen Prüfverlauf und die dazugehörigen Belege, die mit deinem Konto verknüpften Meldungen, deine Profildaten und deine Verbindung zum Familienkreis. Dabei wird die verknüpfte Telefonmeldung aus dem gemeinsamen Score entfernt; andere Meldungen können den Score über der Spam-Schwelle halten. Das Gewicht jeder Meldung halbiert sich alle 30 Tage; Spam wird angezeigt, solange der Gesamtwert mindestens 0,25 beträgt.',
      'Wir können aufbewahren, was uns das Gesetz aufzubewahren verpflichtet, und was keine Person mehr erkennen lässt.',
    ],
  },
  {
    heading: 'Haftung',
    body: [
      'Der Dienst wird „wie besehen“ bereitgestellt. Wir garantieren nicht, dass jeder Betrug erkannt wird, dass jedes Ergebnis richtig ist oder dass der Dienst nicht unterbrochen wird.',
      'Soweit das Gesetz es zulässt, haften wir nicht für einen Verlust oder Schaden, der daraus entsteht, dass man sich allein auf ein Prüfergebnis verlässt, oder daraus, dass der Dienst nicht genutzt werden kann.',
      'Nichts in diesen Bedingungen beschränkt eine Haftung, die gesetzlich nicht beschränkt werden darf.',
    ],
  },
  {
    heading: 'Änderungen',
    body: [
      'Diese Bedingungen können sich mit dem Dienst ändern. Ist eine Änderung wesentlich, sagen wir es dir vor dem Inkrafttreten, und wir nennen das Datum der letzten Aktualisierung oben auf der Seite.',
      'Wenn du den Dienst nach dem Inkrafttreten einer Änderung weiter nutzt, nimmst du sie an.',
    ],
  },
  {
    heading: 'Anwendbares Recht',
    body: [
      `Diese Bedingungen unterliegen den Gesetzen von ${LAW_DE}, und Streitigkeiten werden vor dessen Gerichten ausgetragen.`,
    ],
  },
  {
    heading: 'Kontakt',
    body: [
      `Für Fragen zu diesen Bedingungen oder für ein Anliegen zu deinem Konto: ${MAIL}`,
    ],
  },
];

export const PRIVACY_DE: LegalSection[] = [
  {
    heading: 'Wer wir sind',
    body: [
      `Sussbury ist ein Dienst eines Betreibers namens ${OPERATOR} mit Sitz in ${LAW_DE}.`,
      `Für jedes Anliegen zu deinen Daten: ${MAIL}`,
    ],
  },
  {
    heading: 'Was wir erheben',
    body: [
      'Zu jeder Prüfung: ihre Art (ein Link, eine Nachricht oder ein Bild), das Ergebnis, zu dem sie kam, ihre Zeit, die Bewertung und die Gründe für das Ergebnis. Bei einer Link-Prüfung speichern wir den Hostnamen und den Pfad, nicht die ganze Seite.',
      'Zu deinem Konto: deine E-Mail-Adresse, den Namen, den du eingibst, und deine Telefonnummer, wenn du sie selbst eingibst (sie ist freiwillig).',
      'Wenn du den Familienkreis nutzt: die Telefonnummer des Mitglieds, das du einlädst, die Beziehung, die du festlegst, die Stufe dessen, was du teilst, und die gesendeten Alarme.',
      'Meldungen zu Konten und Links, die du machst, bleiben mit deinem Konto verknüpft. Eine Meldung zu einer Telefonnummer wird in das unten beschriebene gemeinsame Register aufgenommen.',
      'Wenn du eine Telefonnummer meldest, speichern wir Nummer, Kategorie, aktuelle Meldezahl und Meldedaten in einem gemeinsamen Register. Andere Nutzer sehen Nummer, Kategorie und aktuelle Meldezahl, aber nicht deinen Namen oder Nachrichtentext. Der Dienst behält eine interne Referenz zur vorhandenen Meldung, um doppelte Zählungen zu verhindern; Nutzer können sie nicht sehen. Das Gewicht jeder Meldung halbiert sich alle 30 Tage. Die Nummer wird als Spam markiert, wenn der Gesamtwert mindestens 0,25 beträgt. Zwei unabhängige Meldungen mit mindestens 24 Stunden Abstand werden als mehrere Meldungen angezeigt. Wenn alle Meldungen innerhalb von 48 Stunden eingehen und 30 Tage lang keine weitere folgt, kann die Nummer als mögliche Caller-ID-Fälschung markiert werden. Wenn du dein Konto löschst, wird die verknüpfte Meldung entfernt und der gemeinsame Score sinkt.',
    ],
  },
  {
    heading: 'Was wir nicht erheben',
    body: [
      'Der Text der Nachricht, die du prüfst, wird bei uns nicht gespeichert: wir behalten nur das Ergebnis und seine Zeit.',
      'Das Bild, das du prüfst, wird nicht gespeichert, und nach dem Lesen bleibt nichts davon übrig.',
      'Wir zeichnen keine Anrufe auf, wir lesen das Adressbuch nicht, und wir fragen deinen Standort nicht ab, außer du nutzt die Standortstufe im Notfall.',
      'Wir verwenden keine Tracking-Cookies und keine Werbung.',
    ],
  },
  {
    heading: 'Ein externer Analysedienst',
    body: [
      'Reichen die Regeln nicht aus, um eine Nachricht zu beurteilen, wird ihr Text, oder der aus einem Bild gelesene Text, an einen externen Analysedienst (Cloudflare) gesendet, dort automatisch gelesen, und das Ergebnis kommt zurück.',
      'Wir speichern diesen Text nicht, und im Zwischenspeicher des Dienstes bleibt er nur als anonymes Ergebnis, dessen Schlüssel ein digitaler Fingerabdruck des Textes ist, nicht der Text selbst.',
    ],
  },
  {
    heading: 'Wie lange wir es aufbewahren',
    body: [
      'Dein Prüfverlauf bleibt in deinem Konto, bis du ihn löschst oder dein Konto löschst.',
      'Der Standort eines Notfallalarms wird nach vierundzwanzig Stunden gelöscht.',
      'Wenn du dein Konto löschst, werden die in den Bedingungen genannten Daten gelöscht: dein Konto, dein Verlauf, die mit deinem Konto verknüpften Meldungen, dein Profil und deine Verbindung zum Kreis. Die verknüpfte Telefonmeldung wird aus dem gemeinsamen Score entfernt; andere Meldungen können ihn über der Spam-Schwelle halten. Das Gewicht jeder Meldung halbiert sich alle 30 Tage; Spam wird angezeigt, solange der Gesamtwert mindestens 0,25 beträgt.',
    ],
  },
  {
    heading: 'Deine Rechte',
    body: [
      'Du kannst eine Kopie deiner Daten verlangen, die Berichtigung von Falschem verlangen, ihre Löschung verlangen und einer bestimmten Verarbeitung widersprechen.',
      `Schreib dein Anliegen von der im Konto registrierten Adresse an ${MAIL}, und wir antworten innerhalb einer angemessenen Frist.`,
    ],
  },
  {
    heading: 'Lokale Speicherung',
    body: [
      'Wir speichern in deinem Browser deine Sprache und dein Erscheinungsbild sowie eine Markierung, dass du die Begrüßungsbildschirme abgeschlossen hast. Das sind keine Tracking-Cookies, sie werden an niemanden gesendet und verschwinden, wenn du die Daten der Seite löschst.',
    ],
  },
  {
    heading: 'Kinder',
    body: [
      'Der Dienst richtet sich nicht an Personen unter achtzehn Jahren ohne die Zustimmung ihrer Eltern oder der Person, die die Aufsicht über sie hat.',
    ],
  },
  {
    heading: 'Nutzer in der Europäischen Union',
    body: [
      'Wenn du den Dienst aus der Europäischen Union nutzt, unterliegt die Verarbeitung deiner Daten der Datenschutz-Grundverordnung (DSGVO).',
      'Rechtsgrundlage der Verarbeitung: unser berechtigtes Interesse, den Nutzer vor Betrug zu schützen, und deine Einwilligung, wenn du uns deine Daten aus eigenem Antrieb gibst — den Namen, die Telefonnummer und die Meldung, die du machst.',
      `Du hast das Recht auf Auskunft über deine Daten, auf Berichtigung, Löschung, Einschränkung der Verarbeitung, auf Übertragbarkeit und auf Widerspruch. Schreib dein Anliegen von der im Konto registrierten Adresse an ${MAIL}.`,
      'Du kannst dich auch bei der zuständigen Datenschutzbehörde deines Wohnsitzlandes beschweren.',
      'Die automatisierte Verarbeitung kann außerhalb deines Wohnsitzlandes stattfinden, auch über den oben genannten Analysedienst. In jedem Fall speichern wir den Text deiner Nachricht nicht bei uns.',
    ],
  },
  {
    heading: 'Änderungen',
    body: [
      'Ändert sich diese Erklärung wesentlich, sagen wir es dir vor dem Inkrafttreten, und wir nennen das Datum der letzten Aktualisierung oben auf der Seite.',
    ],
  },
];

export const TERMS_NL: LegalSection[] = [
  {
    heading: 'Wie we zijn en wat de dienst is',
    body: [
      `Sussbury is een dienst van een beheerder met de naam ${OPERATOR}, gevestigd in ${LAW_NL}.`,
      'De dienst controleert een link, een bericht of een afbeelding voordat je die opent, en vertelt je wat hij heeft gevonden: bekende tekenen van fraude, een pas geregistreerd domein, of een naam die op een bekende lijkt. Er is ook een familielaag: een kleine kring die een melding krijgt wanneer een controle op een van haar leden gevaarlijk uitvalt.',
      'De dienst is vandaag gratis: geen abonnement en geen betaling. Verandert dat in de toekomst, dan wordt het aangekondigd voordat het ingaat, en er wordt niets afgeschreven zonder jouw instemming.',
    ],
  },
  {
    heading: 'Toegestaan gebruik',
    body: [
      'Je gebruikt de dienst om te controleren wat bij jou binnenkomt, of wat je het recht hebt te controleren.',
      'Je mag berichten of links van anderen niet controleren zonder het recht daartoe, niet proberen in de dienst binnen te dringen of de grenzen ervan te overschrijden of hem te verstoren, hem niet op zware geautomatiseerde wijze gebruiken die hem of anderen schaadt, en hem niet gebruiken om iemand te schaden of te misleiden.',
      'Wie dat doet, kan van de dienst worden uitgesloten.',
    ],
  },
  {
    heading: 'De grenzen van de dienst',
    body: [
      'Een controle is een automatische beoordeling, gebaseerd op regels, lijsten en een externe analysedienst. Het is geen garantie, geen rechterlijke uitspraak en geen beschuldiging tegen een persoon.',
      'Als we zeggen „we hebben geen bewijs gevonden“, bedoelen we dat onze bronnen niets tegen deze inhoud bevatten, niet dat de inhoud volstrekt veilig is. Als we „gevaarlijk“ zeggen, bedoelen we dat de tekenen bij bekende fraude passen, niet dat er iets tegen iemand is bewezen.',
      'De laatste beslissing om een link te openen, geld te sturen of informatie te delen blijft alleen aan jou.',
    ],
  },
  {
    heading: 'Het account en het verwijderen ervan',
    body: [
      'Je hebt een account nodig om de dienst te gebruiken. Je bent verantwoordelijk voor je wachtwoord en voor het toestel waarmee je inlogt.',
      'Je kunt je account op elk moment verwijderen in de instellingen, zonder reden en zonder kosten. Verwijderen wist je account, je controlegeschiedenis en de bijbehorende bewijzen, de meldingen die aan je account zijn gekoppeld, je profielgegevens en je band met de familiekring. De gekoppelde telefoonmelding wordt uit de gedeelde score verwijderd; andere meldingen kunnen de score boven de spamdrempel houden. Het gewicht van elke melding halveert elke 30 dagen; spam wordt getoond zolang de totaalscore minstens 0,25 is.',
      'We kunnen bewaren wat de wet ons verplicht te bewaren, en wat geen persoon meer identificeert.',
    ],
  },
  {
    heading: 'Aansprakelijkheid',
    body: [
      'De dienst wordt geleverd „zoals hij is“. We garanderen niet dat elke fraude wordt ontdekt, dat elk resultaat juist is, of dat de dienst niet wordt onderbroken.',
      'Voor zover de wet dat toestaat, zijn we niet aansprakelijk voor verlies of schade die voortkomt uit het vertrouwen op een controleresultaat alleen, of uit het niet kunnen gebruiken van de dienst.',
      'Niets in deze voorwaarden beperkt een aansprakelijkheid die de wet niet laat beperken.',
    ],
  },
  {
    heading: 'Wijzigingen',
    body: [
      'Deze voorwaarden kunnen veranderen met de dienst. Is een wijziging ingrijpend, dan zeggen we het je voordat ze ingaat, en we noemen de datum van de laatste bijwerking bovenaan de pagina.',
      'Blijf je de dienst gebruiken nadat een wijziging ingaat, dan aanvaard je die.',
    ],
  },
  {
    heading: 'Toepasselijk recht',
    body: [
      `Deze voorwaarden worden beheerst door de wetten van ${LAW_NL}, en een geschil wordt aan zijn rechtbanken voorgelegd.`,
    ],
  },
  {
    heading: 'Contact',
    body: [
      `Voor een vraag over deze voorwaarden, of voor een verzoek over je account: ${MAIL}`,
    ],
  },
];

export const PRIVACY_NL: LegalSection[] = [
  {
    heading: 'Wie we zijn',
    body: [
      `Sussbury is een dienst van een beheerder met de naam ${OPERATOR}, gevestigd in ${LAW_NL}.`,
      `Voor elk verzoek over je gegevens: ${MAIL}`,
    ],
  },
  {
    heading: 'Wat we verzamelen',
    body: [
      'Per controle: het soort (een link, een bericht of een afbeelding), de uitslag, de tijd, de score en de redenen voor de uitslag. Bij een controle van een link bewaren we de hostnaam en het pad, niet de hele pagina.',
      'Voor je account: je e-mailadres, de naam die je invult, en je telefoonnummer als je dat zelf invult (het is optioneel).',
      'Als je de familiekring gebruikt: het telefoonnummer van het lid dat je uitnodigt, de relatie die je instelt, het niveau van wat je deelt, en de meldingen die zijn verstuurd.',
      'Meldingen die je doet over accounts en links blijven aan je account gekoppeld. Een melding over een telefoonnummer wordt toegevoegd aan het gedeelde register dat hieronder staat.',
      'Als je een telefoonnummer meldt, bewaren we het nummer, de categorie, het actuele aantal en de meldingsdatums in een gedeeld register. Andere gebruikers kunnen het nummer, de categorie en het actuele aantal zien, maar niet je naam of berichttekst. De dienst bewaart een interne verwijzing naar de bestaande melding om dubbele telling te voorkomen; gebruikers kunnen die niet zien. Het gewicht van elke melding halveert elke 30 dagen. Het nummer krijgt het label spam wanneer de totaalscore minstens 0,25 is. Twee onafhankelijke meldingen met minstens 24 uur ertussen worden als meerdere meldingen getoond. Als alle meldingen binnen 48 uur binnenkomen en er 30 dagen geen nieuwe volgt, kan het nummer als mogelijke nummervervalsing worden gemarkeerd. Als je je account verwijdert, wordt de gekoppelde melding verwijderd en daalt de gedeelde score.',
    ],
  },
  {
    heading: 'Wat we niet verzamelen',
    body: [
      'De tekst van het bericht dat je controleert wordt bij ons niet bewaard: we houden alleen de uitslag en de tijd.',
      'De afbeelding die je controleert wordt niet bewaard, en er blijft niets van over na het lezen.',
      'We nemen geen gesprekken op, we lezen het adresboek niet, en we vragen je locatie niet op tenzij je het locatieniveau bij een noodgeval gebruikt.',
      'We gebruiken geen trackingcookies en geen advertenties.',
    ],
  },
  {
    heading: 'Een externe analysedienst',
    body: [
      'Als de regels niet volstaan om een bericht te beoordelen, wordt de tekst ervan, of de uit een afbeelding gelezen tekst, naar een externe analysedienst (Cloudflare) gestuurd om automatisch te worden gelezen, en de uitslag komt terug.',
      'We bewaren die tekst niet, en in de cache van de dienst blijft hij alleen als een anonieme uitslag waarvan de sleutel een digitale vingerafdruk van de tekst is, niet de tekst zelf.',
    ],
  },
  {
    heading: 'Hoe lang we het bewaren',
    body: [
      'Je controlegeschiedenis blijft in je account tot je die wist of je account verwijdert.',
      'De locatie van een noodgevalmelding wordt na vierentwintig uur verwijderd.',
      'Als je je account verwijdert, wordt gewist wat de voorwaarden opsommen: je account, je geschiedenis, de meldingen die aan je account zijn gekoppeld, je profiel en je band met de kring. De gekoppelde telefoonmelding wordt uit de gedeelde score verwijderd; andere meldingen kunnen die boven de spamdrempel houden. Het gewicht van elke melding halveert elke 30 dagen; spam wordt getoond zolang de totaalscore minstens 0,25 is.',
    ],
  },
  {
    heading: 'Je rechten',
    body: [
      'Je kunt een kopie van je gegevens vragen, correctie vragen van wat onjuist is, verwijdering vragen, en bezwaar maken tegen een bepaalde verwerking.',
      `Schrijf je verzoek vanaf het adres dat op het account staat naar ${MAIL}, en we antwoorden binnen een redelijke termijn.`,
    ],
  },
  {
    heading: 'Lokale opslag',
    body: [
      'We bewaren in je browser je taal en je uiterlijk, en een aanduiding dat je de welkomstschermen hebt afgerond. Dat zijn geen trackingcookies, ze worden aan niemand gestuurd, en ze verdwijnen wanneer je de gegevens van de site wist.',
    ],
  },
  {
    heading: 'Kinderen',
    body: [
      'De dienst is niet gericht op personen onder de achttien zonder de instemming van hun ouders of van wie het gezag over hen heeft.',
    ],
  },
  {
    heading: 'Gebruikers in de Europese Unie',
    body: [
      'Gebruik je de dienst vanuit de Europese Unie, dan valt de verwerking van je gegevens onder de Algemene verordening gegevensbescherming (AVG).',
      'Rechtsgrond van de verwerking: ons gerechtvaardigd belang om de gebruiker tegen fraude te beschermen, en je instemming wanneer je ons je gegevens uit eigen beweging geeft — de naam, het telefoonnummer en de melding die je doet.',
      `Je hebt recht op inzage in je gegevens, op correctie, wissing, beperking van de verwerking, op overdraagbaarheid en op bezwaar. Schrijf je verzoek vanaf het adres dat op het account staat naar ${MAIL}.`,
      'Je kunt ook klagen bij de gegevensbeschermingsautoriteit in je land van verblijf.',
      'De automatische verwerking kan buiten je land van verblijf plaatsvinden, onder meer via de hierboven genoemde analysedienst. In elk geval bewaren we de tekst van je bericht niet bij ons.',
    ],
  },
  {
    heading: 'Wijzigingen',
    body: [
      'Verandert dit beleid ingrijpend, dan zeggen we het je voordat het ingaat, en we noemen de datum van de laatste bijwerking bovenaan de pagina.',
    ],
  },
];
