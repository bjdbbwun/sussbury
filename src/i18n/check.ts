// The check screen's own tables: the two fields, the sentence under each
// verdict, the dead-domain line, the message a person sends to a parent, and
// the line about where a link redirects. Six languages, no fallback to English.
/* eslint-disable */

export const inputCopy = {
  "English": {
    "serviceDown": "The check service is down on our side. Nothing was judged about what you sent. Try again in a moment.",
        "pasteEmpty": "There is nothing in the clipboard. Copy a message or a link, then try again.",
    "shareCopied": "Copied. Paste it wherever you want.",
    "shareFailed": "Could not copy. Select the text and copy it yourself.",
    "messageLabel": "The message",
    "messagePlaceholder": "Paste the whole message as it arrived, from SMS, WhatsApp or email",
    "messagePrivacy": "The message goes to an external service to be judged when the rules cannot tell. We do not save the message text: the answer, its time and the kind of check are kept. Do not paste verification codes or card numbers.",
    "linkLabel": "The link",
    "senderLabel": "Where did it come from? (optional)",
    "senderPlaceholder": "The sender's number, for example 0612345678 or 4747",
    "senderHint": "Leave it empty and the text is checked as it is. If you fill it, we compare it with the numbers institutions publish. The number is not saved.",
    "both": "Both are filled in, so the message is checked, and the link inside it.",
    "imageLabel": "A picture",
    "imageButton": "Choose a screenshot",
    "imageReading": "Reading the picture",
    "imageProgress": "Reading… {percent}%",
    "imageReadText": "This is what we read in the picture. Correct it if the reading is wrong.",
    "imageReadQr": "The picture carries a QR code that opens {url}, and it was checked.",
    "imageUnreadable": "We could not read a clear message in this picture. Try a sharper one, or paste the text.",
    "imageWrongType": "That is not an image. Choose a screenshot or a photo.",
    "imageReaderDown": "The text reader could not start on this device. Paste the text instead, and it will be checked the same way.",
    "imageTooBig": "We could not shrink this picture enough. Try a smaller one, or paste the text.",
    "imageSignIn": "Sign in first, then the picture can be read.",
    "imageRateLimit": "Too many pictures in a short time. Wait a minute and try again.",
    "imageServer": "We could not read the picture this time. Try again now, and if it keeps failing, photograph only the part that has the message.",
    "imageFormat": "This browser cannot open this picture format. Save it as JPG, or paste the text.",
    "imageLimit": "We read the file itself before anything opens it. No app can stop a flaw in the phone’s own image reader, so this refuses a program dressed as a picture, and says what the file really is. A picture you send is read once and never stored."
  },
  "Arabic": {
    "serviceDown": "خدمة الفحص متوقفة عندنا الآن. لم يصدر أي حكم على ما أرسلته. أعد المحاولة بعد قليل.",
        "pasteEmpty": "لا يوجد نص في الحافظة. انسخ رسالة أو رابطًا ثم أعد المحاولة.",
    "shareCopied": "نُسخ النص. الصقه حيث تريد.",
    "shareFailed": "تعذّر النسخ. حدّد النص وانسخه يدويًا.",
    "messageLabel": "الرسالة",
    "messagePlaceholder": "الصق الرسالة كاملة كما وصلت، من SMS أو WhatsApp أو البريد",
    "messagePrivacy": "تُرسل الرسالة إلى خدمة خارجية للحكم عليها عندما لا تكفي القواعد. لا نحفظ نص الرسالة: يبقى الحكم ووقته ونوع الفحص. لا تلصق هنا رموز التحقق أو أرقام البطاقات.",
    "linkLabel": "الرابط",
    "senderLabel": "من أين وصلتك؟ (اختياري)",
    "senderPlaceholder": "رقم المرسل، مثل 0612345678 أو 4747",
    "senderHint": "إن تركته فارغاً، يُفحص النص كما هو. وإن ملأته، نقارنه بالأرقام التي تنشرها المؤسسات. الرقم لا يُحفظ.",
    "both": "الاثنان مملوءان، لذلك نفحص الرسالة والرابط الذي فيها.",
    "imageLabel": "صورة",
    "imageButton": "اختر صورة من هاتفك",
    "imageReading": "نقرأ الصورة",
    "imageProgress": "جارٍ القراءة… {percent}%",
    "imageReadText": "هذا ما قرأناه في الصورة. صحّحه إن كانت القراءة خاطئة.",
    "imageReadQr": "الصورة فيها رمز QR يفتح ⁨{url}⁩، وقد فُحص.",
    "imageUnreadable": "لم نقرأ رسالة واضحة في هذه الصورة. جرّب صورة أوضح، أو الصق النص.",
    "imageWrongType": "هذا ليس ملف صورة. اختر صورة من لقطات الشاشة أو من الكاميرا.",
    "imageReaderDown": "تعذر تشغيل قارئ النص على هذا الجهاز. الصق النص بدلاً من الصورة، وسيُفحص بنفس الطريقة.",
    "imageTooBig": "لم نتمكن من تصغير هذه الصورة بما يكفي. جرّب صورة أصغر، أو الصق النص.",
    "imageSignIn": "سجّل الدخول أولاً حتى تُقرأ الصورة.",
    "imageRateLimit": "صور كثيرة في وقت قصير. انتظر دقيقة ثم أعد المحاولة.",
    "imageServer": "تعذّر علينا قراءة الصورة هذه المرة. أعد المحاولة الآن، وإن تكرّر الأمر فصوّر الجزء الذي فيه الرسالة فقط.",
    "imageFormat": "هذا المتصفح لا يفتح هذه الصيغة. احفظها بصيغة JPG، أو الصق النص.",
    "imageLimit": "نفحص الملف نفسه قبل أن يُفتح. لا يستطيع أي تطبيق أن يمنع خللاً في قارئ الصور داخل الهاتف، لذلك نرفض ملفاً يتنكّر في صورة، ونقول ما هو الملف فعلاً. الصورة التي ترسلها تُقرأ مرة واحدة ولا تُخزَّن."
  },
  "French": {
    "serviceDown": "Le service de vérification est en panne de notre côté. Rien n’a été jugé sur ce que vous avez envoyé. Réessayez dans un instant.",
        "pasteEmpty": "Le presse-papiers est vide. Copiez un message ou un lien, puis réessayez.",
    "shareCopied": "Copié. Collez-le où vous voulez.",
    "shareFailed": "La copie a échoué. Sélectionnez le texte et copiez-le vous-même.",
    "messageLabel": "Le message",
    "messagePlaceholder": "Collez le message entier tel qu’il est arrivé, par SMS, WhatsApp ou e-mail",
    "messagePrivacy": "Le message est envoyé à un service externe pour être jugé quand les règles ne suffisent pas. Nous ne gardons pas le texte : le verdict, son heure et le type de vérification restent. Ne collez pas de codes de vérification ni de numéros de carte.",
    "linkLabel": "Le lien",
    "senderLabel": "D'où vient-il ? (facultatif)",
    "senderPlaceholder": "Le numéro de l'expéditeur, par exemple 0612345678 ou 4747",
    "senderHint": "Laissez vide et le texte est vérifié tel quel. Si vous le remplissez, nous le comparons aux numéros publiés par les institutions. Le numéro n'est pas conservé.",
    "both": "Les deux sont remplis : c’est le message qui est vérifié, et le lien qu’il contient.",
    "imageLabel": "Une image",
    "imageButton": "Choisir une capture d’écran",
    "imageReading": "Lecture de l’image",
    "imageProgress": "Lecture… {percent} %",
    "imageReadText": "Voici ce que nous avons lu dans l’image. Corrigez si la lecture est fausse.",
    "imageReadQr": "L’image contient un QR code qui ouvre {url}, et il a été vérifié.",
    "imageUnreadable": "Nous n’avons pas lu de message clair dans cette image. Essayez une image plus nette, ou collez le texte.",
    "imageWrongType": "Ce n’est pas une image. Choisissez une capture d’écran ou une photo.",
    "imageReaderDown": "Le lecteur de texte n’a pas pu démarrer sur cet appareil. Collez le texte à la place : il sera vérifié de la même façon.",
    "imageTooBig": "Nous n’avons pas pu prendre cette image : elle dépasse ce que le lecteur accepte. Essayez-en une plus petite, ou collez le texte.",
    "imageSignIn": "Connectez-vous d’abord, puis l’image pourra être lue.",
    "imageRateLimit": "Trop d’images en peu de temps. Patientez une minute et réessayez.",
    "imageServer": "Nous n’avons pas pu lire l’image cette fois. Réessayez maintenant ; si cela se répète, ne photographiez que la partie avec le message.",
    "imageFormat": "Ce navigateur n’ouvre pas ce format d’image. Enregistrez-la en JPG, ou collez le texte.",
    "imageLimit": "Nous lisons le fichier lui-même avant qu’il ne soit ouvert. Aucune application ne peut empêcher un défaut du lecteur d’images du téléphone : nous refusons donc un programme déguisé en photo, et nous disons ce qu’est le fichier. Une image envoyée est lue une fois et n’est pas conservée."
  },
  "Spanish": {
    "serviceDown": "El servicio de comprobación está caído por nuestra parte. No se ha juzgado nada de lo que enviaste. Inténtalo de nuevo en un momento.",
        "pasteEmpty": "No hay nada en el portapapeles. Copia un mensaje o un enlace e inténtalo de nuevo.",
    "shareCopied": "Copiado. Pégalo donde quieras.",
    "shareFailed": "No se pudo copiar. Selecciona el texto y cópialo tú.",
    "messageLabel": "El mensaje",
    "messagePlaceholder": "Pega el mensaje completo tal como llegó, de SMS, WhatsApp o correo",
    "messagePrivacy": "El mensaje se envía a un servicio externo para juzgarlo cuando las reglas no bastan. No guardamos el texto: quedan el veredicto, su hora y el tipo de comprobación. No pegues códigos de verificación ni números de tarjeta.",
    "linkLabel": "El enlace",
    "senderLabel": "¿De dónde llegó? (opcional)",
    "senderPlaceholder": "El número del remitente, por ejemplo 0612345678 o 4747",
    "senderHint": "Si lo dejas vacío, el texto se comprueba tal cual. Si lo rellenas, lo comparamos con los números que publican las instituciones. El número no se guarda.",
    "both": "Los dos están rellenos: se revisa el mensaje y el enlace que contiene.",
    "imageLabel": "Una imagen",
    "imageButton": "Elegir una captura de pantalla",
    "imageReading": "Leyendo la imagen",
    "imageProgress": "Leyendo… {percent} %",
    "imageReadText": "Esto es lo que leímos en la imagen. Corrígelo si la lectura es incorrecta.",
    "imageReadQr": "La imagen lleva un código QR que abre {url}, y se ha revisado.",
    "imageUnreadable": "No leímos un mensaje claro en esta imagen. Prueba con una más nítida, o pega el texto.",
    "imageWrongType": "Eso no es una imagen. Elige una captura de pantalla o una foto.",
    "imageReaderDown": "El lector de texto no pudo iniciarse en este dispositivo. Pega el texto y se revisará igual.",
    "imageTooBig": "No pudimos tomar esta imagen: es mayor de lo que el lector acepta. Prueba con una más pequeña, o pega el texto.",
    "imageSignIn": "Inicia sesión primero y la imagen se podrá leer.",
    "imageRateLimit": "Demasiadas imágenes en poco tiempo. Espera un minuto y vuelve a intentarlo.",
    "imageServer": "Esta vez no pudimos leer la imagen. Inténtalo ahora y, si vuelve a fallar, fotografía solo la parte que tiene el mensaje.",
    "imageFormat": "Este navegador no abre este formato de imagen. Guárdala como JPG, o pega el texto.",
    "imageLimit": "Leemos el archivo antes de que se abra. Ninguna aplicación puede evitar un fallo del lector de imágenes del teléfono, así que rechazamos un programa disfrazado de foto y decimos qué es el archivo. La imagen que envías se lee una vez y no se guarda."
  },
  "German": {
    "serviceDown": "Der Prüfdienst ist auf unserer Seite ausgefallen. Über das Gesendete wurde nichts geurteilt. Versuch es gleich noch einmal.",
        "pasteEmpty": "Die Zwischenablage ist leer. Kopiere eine Nachricht oder einen Link und versuch es erneut.",
    "shareCopied": "Kopiert. Füge es ein, wo du willst.",
    "shareFailed": "Kopieren war nicht möglich. Markiere den Text und kopiere ihn selbst.",
    "messageLabel": "Die Nachricht",
    "messagePlaceholder": "Füge die ganze Nachricht ein, so wie sie kam, aus SMS, WhatsApp oder E-Mail",
    "messagePrivacy": "Die Nachricht geht zur Beurteilung an einen externen Dienst, wenn die Regeln nicht reichen. Den Text speichern wir nicht: gespeichert werden das Urteil, seine Zeit und die Art der Prüfung. Füge keine Bestätigungscodes oder Kartennummern ein.",
    "linkLabel": "Der Link",
    "senderLabel": "Woher kam sie? (optional)",
    "senderPlaceholder": "Die Nummer des Absenders, zum Beispiel 0612345678 oder 4747",
    "senderHint": "Bleibt das Feld leer, wird der Text so geprüft, wie er ist. Wird es ausgefüllt, vergleichen wir die Nummer mit den Nummern, die Institutionen veröffentlichen. Die Nummer wird nicht gespeichert.",
    "both": "Beides ist ausgefüllt: geprüft wird die Nachricht und der Link darin.",
    "imageLabel": "Ein Bild",
    "imageButton": "Screenshot auswählen",
    "imageReading": "Das Bild wird gelesen",
    "imageProgress": "Wird gelesen… {percent} %",
    "imageReadText": "Das haben wir im Bild gelesen. Korrigiere es, wenn es falsch gelesen wurde.",
    "imageReadQr": "Das Bild enthält einen QR-Code, der {url} öffnet, und er wurde geprüft.",
    "imageUnreadable": "Wir konnten in diesem Bild keine klare Nachricht lesen. Versuche ein schärferes Bild oder füge den Text ein.",
    "imageWrongType": "Das ist kein Bild. Wähle einen Screenshot oder ein Foto.",
    "imageReaderDown": "Der Textleser konnte auf diesem Gerät nicht starten. Füge stattdessen den Text ein; er wird genauso geprüft.",
    "imageTooBig": "Wir konnten dieses Bild nicht annehmen: es ist größer, als der Leser zulässt. Versuche ein kleineres oder füge den Text ein.",
    "imageSignIn": "Melde dich zuerst an, dann kann das Bild gelesen werden.",
    "imageRateLimit": "Zu viele Bilder in kurzer Zeit. Warte eine Minute und versuche es erneut.",
    "imageServer": "Diesmal konnten wir das Bild nicht lesen. Versuche es jetzt erneut, und falls es wieder scheitert, fotografiere nur den Teil mit der Nachricht.",
    "imageFormat": "Dieser Browser öffnet dieses Bildformat nicht. Speichere es als JPG oder füge den Text ein.",
    "imageLimit": "Wir lesen die Datei selbst, bevor etwas sie öffnet. Keine App kann einen Fehler im Bildbetrachter des Telefons verhindern, deshalb lehnen wir ein Programm im Foto-Gewand ab und sagen, was die Datei wirklich ist. Ein gesendetes Bild wird einmal gelesen und nicht gespeichert."
  },
  "Dutch": {
    "serviceDown": "De controledienst ligt aan onze kant plat. Er is niets geoordeeld over wat je stuurde. Probeer het zo opnieuw.",
        "pasteEmpty": "Er staat niets in het klembord. Kopieer een bericht of een link en probeer het opnieuw.",
    "shareCopied": "Gekopieerd. Plak het waar je wilt.",
    "shareFailed": "Kopiëren lukte niet. Selecteer de tekst en kopieer hem zelf.",
    "messageLabel": "Het bericht",
    "messagePlaceholder": "Plak het hele bericht zoals het aankwam, uit sms, WhatsApp of e-mail",
    "messagePrivacy": "Het bericht gaat naar een externe dienst om te beoordelen wanneer de regels niet genoeg zeggen. De tekst bewaren we niet: bewaard worden het oordeel, het tijdstip en het soort controle. Plak geen verificatiecodes of kaartnummers.",
    "linkLabel": "De link",
    "senderLabel": "Waar kwam het vandaan? (optioneel)",
    "senderPlaceholder": "Het nummer van de afzender, bijvoorbeeld 0612345678 of 4747",
    "senderHint": "Laat je het leeg, dan wordt de tekst zo gecontroleerd. Vul je het in, dan vergelijken we het met de nummers die instellingen publiceren. Het nummer wordt niet bewaard.",
    "both": "Beide zijn ingevuld: het bericht wordt gecontroleerd, en de link erin.",
    "imageLabel": "Een afbeelding",
    "imageButton": "Kies een schermafbeelding",
    "imageReading": "De afbeelding wordt gelezen",
    "imageProgress": "Lezen… {percent}%",
    "imageReadText": "Dit lazen we in de afbeelding. Verbeter het als het verkeerd is gelezen.",
    "imageReadQr": "De afbeelding bevat een QR-code die {url} opent, en die is gecontroleerd.",
    "imageUnreadable": "We lazen geen duidelijke boodschap in deze afbeelding. Probeer een scherpere, of plak de tekst.",
    "imageWrongType": "Dat is geen afbeelding. Kies een schermafbeelding of een foto.",
    "imageReaderDown": "De tekstlezer kon op dit apparaat niet starten. Plak de tekst; die wordt hetzelfde gecontroleerd.",
    "imageTooBig": "We konden deze afbeelding niet aannemen: hij is groter dan de lezer toestaat. Probeer een kleinere, of plak de tekst.",
    "imageSignIn": "Log eerst in, dan kan de afbeelding worden gelezen.",
    "imageRateLimit": "Te veel afbeeldingen in korte tijd. Wacht een minuut en probeer opnieuw.",
    "imageServer": "We konden de afbeelding deze keer niet lezen. Probeer het nu opnieuw, en fotografeer anders alleen het deel met het bericht.",
    "imageFormat": "Deze browser opent dit afbeeldingsformaat niet. Sla het op als JPG, of plak de tekst.",
    "imageLimit": "We lezen het bestand zelf voordat er iets opent. Geen enkele app kan een fout in de beeldlezer van de telefoon voorkomen, dus weigeren we een programma dat zich als foto voordoet, en zeggen we wat het bestand echt is. Een verstuurde afbeelding wordt één keer gelezen en niet bewaard."
  }
} as const;

export const verdictLine = {
  "English": {
    "dangerous": "This link shows signs of a scam. Do not enter any information and do not send money.",
    "safe": "The checks that ran found no known warning sign. Stay careful with any sudden request.",
    "unknown": "We could not verify this link. Do not enter personal or banking information."
  },
  "Arabic": {
    "dangerous": "هذا الرابط فيه علامات احتيال. لا تُدخل أي معلومات ولا ترسل مالاً.",
    "safe": "الفحوصات التي جرت لم تجد أي علامة خطر معروفة. ابق حذراً من أي طلب مفاجئ.",
    "unknown": "تعذر التحقق من هذا الرابط. لا تُدخل معلومات شخصية أو بنكية."
  },
  "French": {
    "dangerous": "Ce lien présente des signes d'arnaque. Ne saisissez aucune information et n'envoyez pas d'argent.",
    "safe": "Les vérifications effectuées n'ont trouvé aucun signe d'alerte connu. Restez prudent face à toute demande soudaine.",
    "unknown": "Nous n'avons pas pu vérifier ce lien. Ne saisissez aucune information personnelle ou bancaire."
  },
  "Spanish": {
    "dangerous": "Este enlace tiene señales de estafa. No introduzcas información ni envíes dinero.",
    "safe": "Las comprobaciones realizadas no encontraron ninguna señal de peligro conocida. Sigue con cuidado ante cualquier petición repentina.",
    "unknown": "No pudimos verificar este enlace. No introduzcas datos personales ni bancarios."
  },
  "German": {
    "dangerous": "Dieser Link zeigt Anzeichen eines Betrugs. Gib keine Daten ein und schicke kein Geld.",
    "safe": "Die durchgeführten Prüfungen fanden kein bekanntes Warnzeichen. Bleib vorsichtig bei jeder plötzlichen Aufforderung.",
    "unknown": "Wir konnten diesen Link nicht prüfen. Gib keine persönlichen oder Bankdaten ein."
  },
  "Dutch": {
    "dangerous": "Deze link vertoont tekenen van oplichting. Vul geen gegevens in en stuur geen geld.",
    "safe": "De uitgevoerde controles vonden geen bekend waarschuwingssignaal. Blijf voorzichtig bij elk plotseling verzoek.",
    "unknown": "We konden deze link niet controleren. Vul geen persoonlijke of bankgegevens in."
  }
} as const;

export const phoneVerdictLine = {
  "English": {
    "dangerous": "This number is reported as a scam. Do not call it back, do not send money, and do not share a code.",
    "safe": "No reports on this number. That is not the same as safe: check it another way you know.",
    "unknown": "Nothing is on file for this number. That is not the same as safe: check it another way you know."
  },
  "Arabic": {
    "dangerous": "هذا الرقم مُبلَّغ عنه كنصب. لا تعاود الاتصال به، ولا ترسل مالاً، ولا تشارك أي رمز.",
    "safe": "لا بلاغات عن هذا الرقم. غياب البلاغات لا يعني أنه آمن: تحقق بقناة أخرى تعرفها.",
    "unknown": "لا شيء مسجَّل عن هذا الرقم. غياب البلاغات لا يعني أنه آمن: تحقق بقناة أخرى تعرفها."
  },
  "French": {
    "dangerous": "Ce numéro est signalé comme une arnaque. Ne rappelez pas, n'envoyez pas d'argent et ne partagez aucun code.",
    "safe": "Aucun signalement pour ce numéro. Ce n'est pas la même chose que sûr : vérifiez par un autre canal que vous connaissez.",
    "unknown": "Aucun signalement pour ce numéro. Ce n'est pas la même chose que sûr : vérifiez par un autre canal que vous connaissez."
  },
  "Spanish": {
    "dangerous": "Este número está denunciado como estafa. No vuelvas a llamar, no envíes dinero y no compartas ningún código.",
    "safe": "No hay denuncias sobre este número. Eso no significa que sea seguro: compruébalo por otro canal que conozcas.",
    "unknown": "No hay denuncias sobre este número. Eso no significa que sea seguro: compruébalo por otro canal que conozcas."
  },
  "German": {
    "dangerous": "Diese Nummer ist als Betrug gemeldet. Ruf nicht zurück, schick kein Geld und gib keinen Code weiter.",
    "safe": "Zu dieser Nummer liegt nichts vor. Das ist nicht dasselbe wie sicher: prüfe sie über einen anderen Weg, den du kennst.",
    "unknown": "Zu dieser Nummer liegt nichts vor. Das ist nicht dasselbe wie sicher: prüfe sie über einen anderen Weg, den du kennst."
  },
  "Dutch": {
    "dangerous": "Dit nummer is gemeld als oplichting. Bel niet terug, stuur geen geld en deel geen code.",
    "safe": "Over dit nummer is niets bekend. Dat is niet hetzelfde als veilig: controleer het via een ander kanaal dat je kent.",
    "unknown": "Over dit nummer is niets bekend. Dat is niet hetzelfde als veilig: controleer het via een ander kanaal dat je kent."
  }
} as const;

export const imageVerdictLine = {
  "English": {
    "dangerous": "This picture shows signs of a scam. Do not open the link in it and do not send money.",
    "safe": "We found no known warning sign in this picture. Stay careful with any sudden request.",
    "unknown": "We could not verify this picture. Do not open any link in it."
  },
  "Arabic": {
    "dangerous": "هذه الصورة فيها علامات احتيال. لا تفتح الرابط الذي فيها ولا ترسل مالاً.",
    "safe": "لم نجد علامة خطر معروفة في هذه الصورة. ابق حذراً من أي طلب مفاجئ.",
    "unknown": "تعذر التحقق من هذه الصورة. لا تفتح أي رابط فيها."
  },
  "French": {
    "dangerous": "Cette image présente des signes d'arnaque. N'ouvrez pas le lien qu'elle contient et n'envoyez pas d'argent.",
    "safe": "Aucun signe d'alerte connu dans cette image. Restez prudent face à toute demande soudaine.",
    "unknown": "Nous n'avons pas pu vérifier cette image. N'ouvrez aucun lien qu'elle contient."
  },
  "Spanish": {
    "dangerous": "Esta imagen tiene señales de estafa. No abras el enlace que contiene ni envíes dinero.",
    "safe": "No encontramos ninguna señal de peligro conocida en esta imagen. Sigue con cuidado ante cualquier petición repentina.",
    "unknown": "No pudimos verificar esta imagen. No abras ningún enlace que contenga."
  },
  "German": {
    "dangerous": "Dieses Bild zeigt Anzeichen eines Betrugs. Öffne den Link darin nicht und schicke kein Geld.",
    "safe": "Wir fanden kein bekanntes Warnzeichen in diesem Bild. Bleib vorsichtig bei jeder plötzlichen Aufforderung.",
    "unknown": "Wir konnten dieses Bild nicht prüfen. Öffne keinen Link darin."
  },
  "Dutch": {
    "dangerous": "Deze afbeelding vertoont tekenen van oplichting. Open de link erin niet en stuur geen geld.",
    "safe": "We vonden geen bekend waarschuwingssignaal in deze afbeelding. Blijf voorzichtig bij elk plotseling verzoek.",
    "unknown": "We konden deze afbeelding niet controleren. Open geen link erin."
  }
} as const;

// A number we do not check is not a verdict. The sentence has to say why, or the
// person reads «we could not verify» as a judgement on the number they hold.
export const phoneCheckCopy = {
  "English": { "notMoroccan": "This is not a Moroccan number. We do not check numbers from other countries." },
  "Arabic": { "notMoroccan": "هذا الرقم ليس مغربيًا. لا نفحص أرقام بلدان أخرى." },
  "French": { "notMoroccan": "Ce n'est pas un numéro marocain. Nous ne vérifions pas les numéros d'autres pays." },
  "Spanish": { "notMoroccan": "Este no es un número marroquí. No comprobamos números de otros países." },
  "German": { "notMoroccan": "Das ist keine marokkanische Nummer. Wir prüfen keine Nummern aus anderen Ländern." },
  "Dutch": { "notMoroccan": "Dit is geen Marokkaans nummer. We controleren geen nummers uit andere landen." }
} as const;

export const fileVerdictLine = {
  "English": {
    "dangerous": "This file is not a picture. Do not open it and do not forward it.",
    "safe": "This file is a picture and nothing is appended to it. Reading it is the next step.",
    "unknown": "We could not read this file. Do not open it."
  },
  "Arabic": {
    "dangerous": "هذا الملف ليس صورة. لا تفتحه ولا تُمرّره لأحد.",
    "safe": "هذا الملف صورة، ولا شيء مضاف بعدها. القراءة هي الخطوة التالية.",
    "unknown": "تعذر قراءة هذا الملف. لا تفتحه."
  },
  "French": {
    "dangerous": "Ce fichier n'est pas une image. Ne l'ouvrez pas et ne le transmettez pas.",
    "safe": "Ce fichier est une image et rien n'y est ajouté. La lecture est l'étape suivante.",
    "unknown": "Nous n’avons pas pu lire ce fichier. Ne l’ouvrez pas."
  },
  "Spanish": {
    "dangerous": "Este archivo no es una imagen. No lo abras ni lo reenvíes.",
    "safe": "Este archivo es una imagen y no lleva nada añadido. El siguiente paso es leerla.",
    "unknown": "No pudimos leer este archivo. No lo abras."
  },
  "German": {
    "dangerous": "Diese Datei ist kein Bild. Öffne sie nicht und leite sie nicht weiter.",
    "safe": "Diese Datei ist ein Bild, und es wurde nichts angehängt. Der nächste Schritt ist, es zu lesen.",
    "unknown": "Wir konnten diese Datei nicht lesen. Öffne sie nicht."
  },
  "Dutch": {
    "dangerous": "Dit bestand is geen afbeelding. Open het niet en stuur het niet door.",
    "safe": "Dit bestand is een afbeelding en er is niets aan toegevoegd. De volgende stap is lezen.",
    "unknown": "We konden dit bestand niet lezen. Open het niet."
  }
} as const;

export const messageVerdictLine = {
  "English": {
    "dangerous": "This message shows signs of a scam. Do not reply, do not send money and do not share any code.",
    "safe": "The checks that ran found no known warning sign. Stay careful with any sudden request.",
    "unknown": "We could not read this message. Do not reply and do not share any code.",
    "unsure": "We could not confirm this message. Treat it as unsafe until you can check it yourself.",
    "noKnownSign": "We read this message and found no known sign of danger. Stay careful with any sudden request."
  },
  "Arabic": {
    "dangerous": "هذه الرسالة فيها علامات احتيال. لا تُجب، ولا ترسل مالاً، ولا تشارك أي رمز.",
    "safe": "الفحوصات التي جرت لم تجد أي علامة خطر معروفة. ابق حذراً من أي طلب مفاجئ.",
    "unknown": "تعذر قراءة هذه الرسالة. لا تُجب ولا تشارك أي رمز.",
    "unsure": "لم نتمكن من التأكد. تعامل مع هذه الرسالة بحذر حتى تتحقق منها بنفسك.",
    "noKnownSign": "قرأنا هذه الرسالة ولم نجد أي علامة خطر معروفة. ابق حذراً من أي طلب مفاجئ."
  },
  "French": {
    "dangerous": "Ce message présente des signes d’arnaque. Ne répondez pas, n’envoyez pas d’argent et ne partagez aucun code.",
    "safe": "Les vérifications n’ont trouvé aucun signe d’alerte connu. Restez prudent devant toute demande soudaine.",
    "unknown": "Nous n’avons pas pu lire ce message. Ne répondez pas et ne partagez aucun code.",
    "unsure": "Nous n’avons pas pu confirmer ce message. Traitez-le comme dangereux jusqu’à ce que vous puissiez vérifier vous-même.",
    "noKnownSign": "Nous avons lu ce message et n’avons trouvé aucun signe de danger connu. Restez prudent devant toute demande soudaine."
  },
  "Spanish": {
    "dangerous": "Este mensaje muestra señales de estafa. No respondas, no envíes dinero y no compartas ningún código.",
    "safe": "Las comprobaciones realizadas no encontraron ninguna señal de peligro conocida. Sigue con cuidado ante cualquier petición repentina.",
    "unknown": "No pudimos leer este mensaje. No respondas y no compartas ningún código.",
    "unsure": "No pudimos confirmar este mensaje. Trátalo como peligroso hasta que puedas comprobarlo tú mismo.",
    "noKnownSign": "Leímos este mensaje y no encontramos ninguna señal de peligro conocida. Sigue con cuidado ante cualquier petición repentina."
  },
  "German": {
    "dangerous": "Diese Nachricht zeigt Anzeichen eines Betrugs. Antworte nicht, schicke kein Geld und gib keinen Code weiter.",
    "safe": "Die durchgeführten Prüfungen fanden kein bekanntes Warnzeichen. Bleib vorsichtig bei jeder plötzlichen Aufforderung.",
    "unknown": "Wir konnten diese Nachricht nicht lesen. Antworte nicht und gib keinen Code weiter.",
    "unsure": "Wir konnten diese Nachricht nicht bestätigen. Behandle sie als unsicher, bis du sie selbst prüfen kannst.",
    "noKnownSign": "Wir haben die Nachricht gelesen und kein bekanntes Warnzeichen gefunden. Bleib vorsichtig bei jeder plötzlichen Aufforderung."
  },
  "Dutch": {
    "dangerous": "Dit bericht vertoont tekenen van oplichting. Reageer niet, stuur geen geld en deel geen code.",
    "safe": "De uitgevoerde controles vonden geen bekend waarschuwingssignaal. Blijf voorzichtig bij elk plotseling verzoek.",
    "unknown": "We konden dit bericht niet lezen. Reageer niet en deel geen code.",
    "unsure": "We konden dit bericht niet bevestigen. Behandel het als onveilig tot je het zelf kunt controleren.",
    "noKnownSign": "We hebben het bericht gelezen en geen bekend waarschuwingssignaal gevonden. Blijf voorzichtig bij elk plotseling verzoek."
  }
} as const;

export const deadDomain = {
  "English": "This domain is not registered right now, so its content cannot be checked. A site that is gone is not proof that it was never a scam.",
  "Arabic": "هذا النطاق غير مسجَّل حاليًا، ولا يمكن فحص محتواه. غياب الموقع لا يعني أنه لم يكن احتيالًا.",
  "French": "Ce domaine n'est pas enregistré actuellement, donc son contenu ne peut pas être vérifié. Un site disparu ne prouve pas qu'il n'a jamais été une arnaque.",
  "Spanish": "Este dominio no está registrado ahora mismo, así que su contenido no se puede comprobar. Que un sitio desaparezca no prueba que nunca fuera una estafa.",
  "German": "Diese Domain ist derzeit nicht registriert, deshalb lässt sich ihr Inhalt nicht prüfen. Eine verschwundene Seite beweist nicht, dass sie nie ein Betrug war.",
  "Dutch": "Dit domein is op dit moment niet geregistreerd, dus de inhoud kan niet worden gecontroleerd. Een verdwenen site bewijst niet dat het nooit een scam was."
} as const;

export const parentShare = {
  "English": {
    "dangerous": "Dad, this link is a scam. Do not pay anything and do not give anyone a code. Call me if anything else arrives. From Tersok",
    "suspicious": "Dad, this link looks suspicious. Do not pay anything and do not give anyone a code. Call me if anything else arrives. From Tersok",
    "button": "Send it to Dad",
    "hint": "WhatsApp opens with the text in it. You can change it before sending."
  },
  "Arabic": {
    "dangerous": "بابا، هذا الرابط احتيالي. لا تدفع أي مال ولا تعطِ أي كود لأي شخص. اتصل بي إذا وصلك شيء آخر. من ترسوك",
    "suspicious": "بابا، هذا الرابط مشبوه. لا تدفع أي مال ولا تعطِ أي كود لأي شخص. اتصل بي إذا وصلك شيء آخر. من ترسوك",
    "button": "أرسل التحذير إلى والدك",
    "hint": "يفتح واتساب والنص جاهز، ويمكنك تعديله قبل الإرسال."
  },
  "French": {
    "dangerous": "Papa, ce lien est une arnaque. Ne paie rien et ne donne aucun code à personne. Appelle-moi si autre chose arrive. De la part de Tersok",
    "suspicious": "Papa, ce lien est suspect. Ne paie rien et ne donne aucun code à personne. Appelle-moi si autre chose arrive. De la part de Tersok",
    "button": "Envoyer à Papa",
    "hint": "WhatsApp s'ouvre avec le texte. Vous pouvez le modifier avant d'envoyer."
  },
  "Spanish": {
    "dangerous": "Papá, este enlace es una estafa. No pagues nada y no le des ningún código a nadie. Llámame si llega algo más. De parte de Tersok",
    "suspicious": "Papá, este enlace parece sospechoso. No pagues nada y no le des ningún código a nadie. Llámame si llega algo más. De parte de Tersok",
    "button": "Enviárselo a papá",
    "hint": "WhatsApp se abre con el texto escrito. Puedes cambiarlo antes de enviarlo."
  },
  "German": {
    "dangerous": "Papa, dieser Link ist Betrug. Zahle nichts und gib niemandem einen Code. Ruf mich an, wenn noch etwas kommt. Von Tersok",
    "suspicious": "Papa, dieser Link sieht verdächtig aus. Zahle nichts und gib niemandem einen Code. Ruf mich an, wenn noch etwas kommt. Von Tersok",
    "button": "An Papa senden",
    "hint": "WhatsApp öffnet sich mit dem Text. Du kannst ihn vor dem Senden ändern."
  },
  "Dutch": {
    "dangerous": "Pap, deze link is oplichting. Betaal niets en geef niemand een code. Bel me als er nog iets komt. Van Tersok",
    "suspicious": "Pap, deze link lijkt verdacht. Betaal niets en geef niemand een code. Bel me als er nog iets komt. Van Tersok",
    "button": "Naar pap sturen",
    "hint": "WhatsApp opent met de tekst erin. Je kunt die nog aanpassen voordat je verstuurt."
  }
} as const;

export const redirectLine = {
  "English": {
    "line": "The link goes through {from} and arrives at {to}.",
    "unread": "The link goes through {from} to {to}, and that page did not open."
  },
  "Arabic": {
    "line": "يمر الرابط عبر ⁨{from}⁩ ويصل إلى ⁨{to}⁩.",
    "unread": "يمر الرابط عبر ⁨{from}⁩ ويصل إلى ⁨{to}⁩، لكن الصفحة لم تُفتح."
  },
  "French": {
    "line": "Le lien passe par {from} et arrive sur {to}.",
    "unread": "Le lien passe par {from} vers {to}, et cette page ne s'est pas ouverte."
  },
  "Spanish": {
    "line": "El enlace pasa por {from} y llega a {to}.",
    "unread": "El enlace pasa por {from} hacia {to}, y esa página no se abrió."
  },
  "German": {
    "line": "Der Link läuft über {from} und landet bei {to}.",
    "unread": "Der Link läuft über {from} zu {to}, und diese Seite hat sich nicht geöffnet."
  },
  "Dutch": {
    "line": "De link gaat via {from} naar {to}.",
    "unread": "De link gaat via {from} naar {to}, en die pagina ging niet open."
  }
} as const;
