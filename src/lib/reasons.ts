// Turns the codes the scan returns into one short sentence each, in the
// reader's language. Every sentence restates a measured fact: nothing here
// adds a claim the server did not check.

export interface ScanSignal {
  code: string;
  /** "proof" is a request no legitimate service makes, which the engine ranks above "high". */
  severity: 'proof' | 'high' | 'medium' | 'low' | 'info';
  params?: Record<string, string | number>;
}

type Lang = 'en' | 'ar' | 'fr' | 'es' | 'de' | 'nl';

const LANG_BY_NAME: Record<string, Lang> = {
  English: 'en',
  Arabic: 'ar',
  French: 'fr',
  Spanish: 'es',
  German: 'de',
  Dutch: 'nl',
};

const TEMPLATES: Record<Lang, Record<string, string>> = {
  en: {
    LISTED_BLOCKLIST: 'This address is on a public list of known bad domains ({source}).',
    LISTED_CANDIDATE: 'This name is on a list of lookalike domains, not on a list of sites seen phishing. The resemblance is a lead, not proof.',
    PAGE_DOMAIN_FOR_SALE: 'The domain is offered for sale, and we found no evidence it has been used to phish.',
    CONTENT_BRAND_TITLE: 'The page title says {brand}. The site does not belong to them.',
    CONTENT_FREE_HOST: 'This site runs on free hosting ({host}).',
    CONTENT_FREE_HOST_CREDENTIALS: 'This site runs on free hosting ({host}) and asks for a password.',
    CONTENT_SCAM_PHRASES: 'The page uses phrases that scams use ({phrase}).',
    CONTENT_URGENCY_DEMAND: 'The page pushes you to act immediately.',
    CONTENT_HIDDEN_EMBED: 'The page hides a form or a frame.',
    CONTENT_OFFSITE_PAYMENT: 'Payment goes to a personal account, not a shop.',
    PROOF_SEED_PHRASE: 'It asks for your seed phrase. No legitimate service ever does.',
    PROOF_CARD_PIN: 'It asks for your card PIN. Banks do not ask for a PIN online.',
    PROOF_GIFT_CARD_PAYMENT: 'It asks to be paid with a gift card code.',
    PROOF_REMOTE_INSTALL: 'It asks you to install remote-access software.',
    PROOF_CRYPTO_PAYMENT: 'It asks for crypto to be sent to the address it shows.',
    CONTENT_FORM_OFFSITE_BRAND: 'The form on this page sends what you type to {host}, which is neither this site nor the brand it names.',
    CONTENT_FORM_OFFSITE: 'The form on this page sends what you type to {host}, a different site.',
    HTTPS_DOWNGRADE: 'Opening it went from an encrypted connection to an unencrypted one on the same site.',
    HTTPS_DOWNGRADE_OFFSITE: 'Opening it went from an encrypted connection to an unencrypted one on {host}.',
    OWNED_DOMAIN_NOT_READ: 'This is the brand’s own domain. The page could not be read today, and the ownership is the evidence.',
    CERT_AGE_NEW: 'The security certificate for this site was issued {days} days ago ({issuer}).',
    REDIRECT_THROUGH_SHORTENER: 'Opening it went through a link shortener ({host}), which hides where it leads.',
    REDIRECT_TO_FREE_HOST: 'It redirects to a site on free hosting ({host}).',
    HOSTING_DISPOSABLE: 'The domain’s nameservers belong to a free or throwaway provider ({nameserver}).',
    NEW_AND_IMITATING: 'It is new and it imitates a brand, which is the shape of a scam rather than a new business.',
    CONTENT_WALLET_DEPOSIT: 'The page asks for crypto to be sent to a wallet address ({chain}), and offers a return or a countdown.',
    CONTENT_WALLET_ADDRESS: 'The page shows a wallet address ({chain}) and asks for money.',
    CONTENT_TECH_SUPPORT: 'The page pairs a phone number with remote-access software ({tool}), the shape of a tech-support scam.',
    WALLET_ADDRESS_FORMAT: 'That is a wallet address on {chain}.',
    WALLET_NO_REPUTATION: 'We hold no list of known scam wallets, so we cannot say whether this address has been used in one.',
    WALLET_ADDRESS_AMBIGUOUS: 'That address fits more than one chain ({chains}), so nothing about it can be checked.',
    MSG_CREDENTIAL_ASK: 'The message asks for a password, a code or your account details.',
    FILE_NOT_AN_IMAGE: 'This file is a {kind}, not a picture, whatever the name says. A program or an archive does not open as a photo.',
    FILE_TYPE_MISMATCH: 'The file is named {declared}, but what is inside is not a picture.',
    FILE_TRAILING_PAYLOAD: '{bytes} bytes of a {kind} are appended after the picture. The picture opens normally; the rest is not part of it.',
    FILE_TRAILING_DATA: '{bytes} bytes of other data are appended after the picture, and they are not part of it.',
    MSG_JOB_BAIT: 'The message offers a job with a pay figure and a number to write to. The work does not exist.',
    MSG_ACCOUNT_SECURITY_ASK: 'The message says a transaction was suspicious and asks you to secure the account.',
    MSG_GOODS_UNREACHABLE: 'The seller wants a deposit, or a booking paid up front, for something they keep out of reach: they are away, or the keys are with someone else.',
    MSG_PARCEL_NOTICE: 'The message is about a delivery, which is how a smish gets a link opened.',
    MSG_NOTHING_FOUND: 'We found nothing suspicious in it, and that does not mean it is safe.',
    MSG_OTP_ASK: 'The message asks for a code that arrived by SMS. A bank never asks for one.',
    MSG_SECRECY: 'It tells you not to tell anyone, which is how a scam keeps the person quiet.',
    MSG_INSTITUTION_CLAIM: 'It says it comes from a bank or a company.',
    MSG_SENDER_MISMATCH: 'The message says it comes from {institution}, but it arrived from {number}, which {institution} does not publish.',
    MSG_PAYMENT_ASK: 'The message asks for a payment.',
    MSG_ACCOUNT_THREAT: 'The message threatens that your account will be closed or suspended.',
    MSG_PRIZE: 'The message says you have won something.',
    MSG_URGENCY: 'The message puts a deadline on you.',
    MSG_IMPERSONATION: 'The message claims to be from a company or a service.',
    MSG_SHORTENER: 'The link in the message is shortened, so you cannot see where it goes.',
    MSG_LINK: 'The message contains a link.',
    PAGE_TEMPLATE_MATCH: 'This page is built like {brand}’s own page (structure match {score} of 100), and it is not on {brand}’s domain.',
    SHAPE_AUTHORITY_ASK: 'It speaks as an institution and asks for something only that institution could give, which is the shape of an impersonation.',
    SHAPE_DEADLINE_MONEY: 'It puts a deadline on a payment, which is how a fee demand is written.',
    SHAPE_SELLER_AWAY: 'It wants money for goods the sender cannot show you, because they say they are away.',
    SHAPE_RAIL_TO_NUMBER: 'It sends the money to a counter payment service at a phone number, not to an account in a name.',
    PHONE_OFFICIAL_CHANNEL: 'The number {number} in the message is {purpose} for {institution}. That does not prove the message came from them, so call the number you already know.',
    PHONE_NOT_IN_REGISTRY: 'We hold no registry entry for the number {number} in this message.',
    DNS_NO_RECORD: 'This domain is not registered right now, so its content cannot be checked. A site that is gone is not proof that it was never a scam.',
    DOMAIN_AGE_NEW: 'The domain was registered {days} days ago.',
    DOMAIN_AGE_YOUNG: 'The domain was registered {days} days ago, which is recent.',
    DOMAIN_AGE_UNKNOWN: 'The registry did not return a registration date.',
    BRAND_IMPERSONATION: 'The domain imitates {brand} without belonging to it.',
    DESTINATION_BRAND: 'The link leads to {host}, which imitates {brand}.',
    PAGE_JS_SHELL: 'We read the HTML of this page and it was almost empty: a script builds the form, so we did not see what a browser would show.',
    MANY_REDIRECTS: 'Opening it went through {count} redirects.',
    CROSS_DOMAIN_REDIRECT: 'It redirected to another domain ({count} redirects).',
    NO_HTTPS: 'The site does not use HTTPS, so the connection is not encrypted.',
    RAW_IP_LOGIN_PATH: 'The address is a bare IP number, not a site name, and it carries a sign-in path.',
    RAW_IP_NO_TLS: 'The address is a bare IP number and the connection is not encrypted.',
    PUNYCODE_HOST: 'The site name is written in encoded characters ({host}), a way to make one name look like another.',
    SHORTENER_LINK: 'It is a shortened link ({host}), so the real destination stays hidden until it opens.',
    PASSWORD_FIELD_NO_TLS: 'The page asks for a password and the connection is not encrypted.',
    PAGE_PASSWORD_FIELD: 'The page asks for a password.',
    PAGE_CARD_FIELD: 'The page asks for card details.',
    PAGE_CROSS_ORIGIN_FORM: 'The page sends what you type to another domain.',
    PAGE_UNREACHABLE: 'The page could not be opened, so its content was not checked.',
    PAGE_LOGIN_WALL: 'The page is a sign-in, a bot check or a script-only shell, so its content could not be read.',
    FILE_NOT_READ: 'This link opens a {kind} file rather than a page. Its contents were not read.',
    FILE_HOST_UNKNOWN: 'We hold nothing on the host serving this file ({host}), so the file itself is unchecked.',
    WRAPPED_LINK_UNREACHABLE: 'This link goes through {wrapper} to {destination}, and that destination could not be opened.',
    FEED_HIT_NOT_CHECKED: 'This address is on a public list of known bad domains, and the page could not be opened where it was stored, so it could not be checked.',
    FEED_ERROR_BRAND_OWNED: 'A public list flagged this address, but it belongs to {brand}, so the entry is treated as a feed error, not as evidence.',
    NO_SIGNALS: 'None of the checks found a problem.',
    URL_INVALID: 'That is not a valid web address.',
    MSG_COMPENSATION: 'It offers a payout from a fund that does not write to people, and asks you to act on it: a link, a call, or your bank details.',
    MSG_INVESTMENT: 'It shows a profit and asks for a fee to release it, which is how these platforms take the money.',
    MSG_ADVANCED_FEE: 'It offers a prize or a payout and wants a payment before it releases it, which is the advance-fee shape.',
    AI_ESTIMATE: 'A language model estimates: {sentence}',
    VERIFIED_DOMAIN: 'The domain is proven to belong to {brand}.',
    VERIFIED_DOMAIN_LISTED: 'A blocklist names this domain, but the domain is proven to belong to {brand}. That is a list error, and it is flagged for review.',
    AI_READ: 'The rules did not recognise this message, so a language model read it as well.',
    AI_UNDECIDED: 'The model could not decide either, so this message stays unconfirmed.',
    AI_UNAVAILABLE: 'The deeper read did not run, so this message stays unconfirmed.',
    AI_DAILY_CAP: "The automated verification set aside for today has run out, so this check stayed without a verdict. Check it again tomorrow for a full verdict.",
  },
  ar: {
    LISTED_BLOCKLIST: 'هذا العنوان مدرج في قائمة عامة للنطاقات الضارة المعروفة (⁨{source}⁩).',
    LISTED_CANDIDATE: 'هذا الاسم موجود في قائمة نطاقات مشابهة، لا في قائمة مواقع شوهدت تنصب. التشابه قرينة وليس دليلاً.',
    PAGE_DOMAIN_FOR_SALE: 'النطاق معروض للبيع، ولم نجد دليلاً على استعماله في النصب.',
    CONTENT_BRAND_TITLE: 'عنوان الصفحة يذكر ⁨{brand}⁩ لكن الموقع ليس تابعاً لها.',
    CONTENT_FREE_HOST: 'هذا الموقع يعمل على استضافة مجانية (⁨{host}⁩).',
    CONTENT_FREE_HOST_CREDENTIALS: 'هذا الموقع يعمل على استضافة مجانية (⁨{host}⁩) ويطلب كلمة المرور.',
    CONTENT_SCAM_PHRASES: 'الصفحة تستخدم عبارات احتيال (⁨{phrase}⁩).',
    CONTENT_URGENCY_DEMAND: 'الصفحة تضغط عليك للتصرف بسرعة.',
    CONTENT_HIDDEN_EMBED: 'الصفحة تخفي نموذجاً أو إطاراً.',
    CONTENT_OFFSITE_PAYMENT: 'المال يُحوَّل إلى حساب شخصي، لا إلى متجر.',
    PROOF_SEED_PHRASE: 'يطلب منك عبارة الاسترجاع. لا خدمة مشروعة تطلبها.',
    PROOF_CARD_PIN: 'يطلب الرمز السري للبطاقة. البنوك لا تطلبه عبر الإنترنت.',
    PROOF_GIFT_CARD_PAYMENT: 'يطلب الدفع برمز بطاقة هدايا.',
    PROOF_REMOTE_INSTALL: 'يطلب منك تثبيت برنامج تحكم عن بُعد.',
    PROOF_CRYPTO_PAYMENT: 'يطلب إرسال عملة رقمية إلى العنوان المعروض.',
    CONTENT_FORM_OFFSITE_BRAND: 'النموذج في هذه الصفحة يرسل ما تكتبه إلى ⁨{host}⁩ وهو ليس هذا الموقع ولا العلامة المذكورة.',
    CONTENT_FORM_OFFSITE: 'النموذج في هذه الصفحة يرسل ما تكتبه إلى ⁨{host}⁩ وهو موقع آخر.',
    HTTPS_DOWNGRADE: 'عند فتحه، انتقل الاتصال من مشفر إلى غير مشفر في الموقع نفسه.',
    HTTPS_DOWNGRADE_OFFSITE: 'عند فتحه، انتقل الاتصال من مشفر إلى غير مشفر في ⁨{host}⁩.',
    OWNED_DOMAIN_NOT_READ: 'هذا نطاق تابع للعلامة نفسها. تعذر قراءة الصفحة اليوم، والملكية هي الدليل.',
    CERT_AGE_NEW: 'شهادة الأمان لهذا الموقع صدرت {daysAgo} (⁨{issuer}⁩).',
    REDIRECT_THROUGH_SHORTENER: 'عند فتحه مرّ عبر مختصر روابط (⁨{host}⁩)، وهذا يخفي وجهته.',
    REDIRECT_TO_FREE_HOST: 'يحوّل إلى موقع على استضافة مجانية (⁨{host}⁩).',
    HOSTING_DISPOSABLE: 'خوادم الأسماء للنطاق تابعة لمزود مجاني أو مؤقت (⁨{nameserver}⁩).',
    NEW_AND_IMITATING: 'جديد ويقلّد علامة، وهذا شكل الاحتيال لا شركة جديدة.',
    CONTENT_WALLET_DEPOSIT: 'الصفحة تطلب إرسال عملة رقمية إلى عنوان محفظة (⁨{chain}⁩)، وتعرض ربحاً أو عداً تنازلياً.',
    CONTENT_WALLET_ADDRESS: 'الصفحة تعرض عنوان محفظة (⁨{chain}⁩) وتطلب مالاً.',
    CONTENT_TECH_SUPPORT: 'الصفحة تجمع رقم هاتف مع برنامج تحكم عن بُعد (⁨{tool}⁩)، وهذا شكل احتيال الدعم التقني.',
    WALLET_ADDRESS_FORMAT: 'هذا عنوان محفظة على ⁨{chain}⁩.',
    WALLET_NO_REPUTATION: 'لا نملك قائمة بالمحافظ المعروفة بالاحتيال، لذلك لا يمكن القول إن هذا العنوان استُخدم في احتيال.',
    WALLET_ADDRESS_AMBIGUOUS: 'هذا العنوان يصلح لأكثر من شبكة (⁨{chains}⁩)، لذلك لا يمكن التحقق من شيء بشأنه.',
    MSG_CREDENTIAL_ASK: 'الرسالة تطلب كلمة المرور أو رمزاً أو معلومات الحساب.',
    FILE_NOT_AN_IMAGE: 'هذا الملف ⁨{kind}⁩ وليس صورة، مهما كان الاسم. البرنامج أو الأرشيف لا يُفتح كصورة.',
    FILE_TYPE_MISMATCH: 'الملف مسمّى ⁨{declared}⁩، لكن ما بداخله ليس صورة.',
    FILE_TRAILING_PAYLOAD: 'بعد الصورة مضافة ⁨{bytes}⁩ بايت من ⁨{kind}⁩. الصورة تُفتح عادي، والباقي ليس منها.',
    FILE_TRAILING_DATA: 'بعد الصورة مضافة ⁨{bytes}⁩ بايت من بيانات أخرى، وليست جزءاً منها.',
    MSG_JOB_BAIT: 'الرسالة تعرض عملاً بمبلغ مالي ورقم للتواصل. العمل غير موجود.',
    MSG_ACCOUNT_SECURITY_ASK: 'الرسالة تقول إن هناك عملية مشبوهة وتطلب منك تأمين الحساب.',
    MSG_GOODS_UNREACHABLE: 'البائع يطلب ضماناً أو حجزاً مدفوعاً مسبقاً لشيء لا يمكنك رؤيته: هو خارج البلاد، أو المفاتيح عند شخص آخر.',
    MSG_PARCEL_NOTICE: 'الرسالة عن شحنة أو توصيل، وهكذا يُدفع الشخص لفتح رابط.',
    MSG_NOTHING_FOUND: 'لا شيء مريب في هذه الرسالة، وهذا لا يعني أنها آمنة.',
    MSG_OTP_ASK: 'الرسالة تطلب رمزاً وصلك في رسالة نصية. البنك لا يطلب ذلك أبداً.',
    MSG_SECRECY: 'تطلب منك ألا تخبر أحداً، وهكذا يمنع المحتال الضحية من الكلام.',
    MSG_INSTITUTION_CLAIM: 'تقول إنها من بنك أو شركة.',
    MSG_SENDER_MISMATCH: 'الرسالة تقول إنها من ⁨{institution}⁩، لكنها وصلت من ⁨{number}⁩، وهو رقم لا تنشره ⁨{institution}⁩.',
    MSG_PAYMENT_ASK: 'الرسالة تطلب مالاً.',
    MSG_ACCOUNT_THREAT: 'الرسالة تهدد بأن حسابك سيُغلق أو يُوقف.',
    MSG_PRIZE: 'الرسالة تقول إنك ربحت شيئاً.',
    MSG_URGENCY: 'الرسالة تحدد لك وقتاً ضيقاً.',
    MSG_IMPERSONATION: 'الرسالة تقول إنها من شركة أو خدمة.',
    MSG_SHORTENER: 'الرابط في الرسالة مختصر، فلا ترى وجهته.',
    MSG_LINK: 'الرسالة تحتوي على رابط.',
    PAGE_TEMPLATE_MATCH: 'هذه الصفحة مبنية مثل صفحة {brand} نفسها (تطابق البنية {score} من 100)، وهي ليست على نطاق {brand}.',
    SHAPE_AUTHORITY_ASK: 'الرسالة تتحدث باسم مؤسسة وتطلب شيئاً لا يطلبه إلا هي، وهذا شكل انتحال المؤسسة.',
    SHAPE_DEADLINE_MONEY: 'الرسالة تضع مهلة على دفع، وهذا شكل طلب رسم.',
    SHAPE_SELLER_AWAY: 'الرسالة تطلب مالاً مقابل شيء لا يستطيع المرسل أن يريك إياه، لأنه يقول إنه خارج البلد.',
    SHAPE_RAIL_TO_NUMBER: 'الرسالة توجه المال إلى خدمة تحويل عند رقم هاتف، لا إلى حساب باسم صاحبه.',
    PHONE_OFFICIAL_CHANNEL: 'الرقم ⁨{number}⁩ مكتوب في الرسالة، وهو {purpose} لدى {institution}. لكن هذا لا يثبت أن الرسالة منهم، اتصل بالرقم الذي تعرفه.',
    PHONE_NOT_IN_REGISTRY: 'الرقم ⁨{number}⁩ المذكور في الرسالة غير موجود في سجلنا.',
    DNS_NO_RECORD: 'هذا النطاق غير مسجَّل حاليًا، ولا يمكن فحص محتواه. غياب الموقع لا يعني أنه لم يكن احتيالًا.',
    DOMAIN_AGE_NEW: 'النطاق مسجل {daysAgo}.',
    DOMAIN_AGE_YOUNG: 'النطاق مسجل {daysAgo}، وهذا قريب.',
    DOMAIN_AGE_UNKNOWN: 'السجل لم يُرجع تاريخ التسجيل.',
    BRAND_IMPERSONATION: 'النطاق يقلد ⁨{brand}⁩ وليس تابعاً لها.',
    DESTINATION_BRAND: 'الرابط يؤدي إلى ⁨{host}⁩، وهو نطاق يقلد ⁨{brand}⁩.',
    PAGE_JS_SHELL: 'قرأنا الصفحة بصيغة HTML فوجدناها شبه فارغة: سكربت هو الذي يبني النموذج، فلم نرَ ما يعرضه المتصفح.',
    MANY_REDIRECTS: 'عند فتحه مرّ عبر ⁨{count}⁩ تحويلات.',
    CROSS_DOMAIN_REDIRECT: 'حوّل إلى نطاق آخر (⁨{count}⁩ تحويلات).',
    NO_HTTPS: 'الموقع لا يستخدم HTTPS، أي أن الاتصال غير مشفر.',
    RAW_IP_LOGIN_PATH: 'العنوان رقم IP مباشر وليس اسم موقع، ويحمل مسار تسجيل دخول.',
    RAW_IP_NO_TLS: 'العنوان رقم IP مباشر، والاتصال غير مشفّر.',
    PUNYCODE_HOST: 'اسم الموقع مكتوب بمحارف مرمّزة ({host})، وهي طريقة لجعل اسم يشبه اسماً آخر.',
    SHORTENER_LINK: 'الرابط مختصر ({host})، لذا يبقى العنوان الحقيقي مخفياً حتى يُفتح.',
    PASSWORD_FIELD_NO_TLS: 'الصفحة تطلب كلمة مرور والاتصال غير مشفّر.',
    PAGE_PASSWORD_FIELD: 'الصفحة تطلب كلمة المرور.',
    PAGE_CARD_FIELD: 'الصفحة تطلب بيانات البطاقة.',
    PAGE_CROSS_ORIGIN_FORM: 'الصفحة ترسل ما تكتبه إلى نطاق آخر.',
    PAGE_UNREACHABLE: 'تعذر فتح الصفحة، لذلك لم يُقرأ محتواها.',
    PAGE_LOGIN_WALL: 'الصفحة صفحة دخول أو تحقق أو هيكل برمجي فقط، لذلك تعذر قراءة محتواها.',
    FILE_NOT_READ: 'هذا الرابط يفتح ملف ⁨{kind}⁩ لا صفحة. لم يُقرأ محتواه.',
    FILE_HOST_UNKNOWN: 'لا نملك معلومات عن مستضيف هذا الملف (⁨{host}⁩)، لذلك لم يُفحص الملف.',
    WRAPPED_LINK_UNREACHABLE: 'هذا الرابط يمر عبر ⁨{wrapper}⁩ إلى ⁨{destination}⁩، وتعذر فتح الوجهة.',
    FEED_HIT_NOT_CHECKED: 'هذا العنوان مدرج في قائمة عامة للنطاقات الضارة، وتعذر فتح الصفحة حيث كانت محفوظة، لذلك لم تُفحص.',
    FEED_ERROR_BRAND_OWNED: 'قائمة عامة أشارت إلى هذا العنوان، لكنه تابع لـ⁨{brand}⁩، لذلك يُعامَل الإدراج كخطأ في القائمة لا كدليل.',
    NO_SIGNALS: 'لم يجد الفحص أي مشكلة.',
    URL_INVALID: 'هذا ليس عنوان ويب صحيحاً.',
    MSG_COMPENSATION: 'تعرض عليك تعويضاً من صندوق لا يراسل الناس، وتطلب منك أن تتحرك: رابطاً أو اتصالاً أو معلوماتك البنكية.',
    MSG_INVESTMENT: 'تُظهر ربحاً وتطلب رسوماً للإفراج عنه، وهكذا تأخذ هذه المنصات المال.',
    MSG_ADVANCED_FEE: 'تعرض جائزة أو مبلغاً وتطلب دفعاً قبل أن تسلّمه، وهذا شكل الدفع المسبق.',
    AI_ESTIMATE: 'تقدير من نموذج لغوي: {sentence}',
    VERIFIED_DOMAIN: 'النطاق مُثبَت أنه يخص {brand}.',
    VERIFIED_DOMAIN_LISTED: 'لائحة حجب تذكر هذا النطاق، لكن النطاق مُثبَت أنه يخص {brand}. هذا خطأ في اللائحة، وقد سُجّل للمراجعة.',
    AI_READ: 'القواعد لم تتعرف على هذه الرسالة، لذلك قرأها نموذج لغوي أيضاً.',
    AI_UNDECIDED: 'لم يستطع النموذج أن يحسم الأمر أيضاً، لذلك بقيت الرسالة غير مؤكدة.',
    AI_UNAVAILABLE: 'لم يتم الفحص الإضافي، لذلك بقيت الرسالة غير مؤكدة.',
    AI_DAILY_CAP: 'انتهى التحقق الآلي المخصص لهذا اليوم، فبقي هذا الفحص بلا حكم. أعد الفحص غداً ليأخذ حكمه الكامل.',
  },
  fr: {
    CONTENT_BRAND_TITLE: "Le titre de la page mentionne {brand}. Le site ne lui appartient pas.",
    CONTENT_FREE_HOST: "Ce site tourne sur un hébergement gratuit ({host}).",
    CONTENT_FREE_HOST_CREDENTIALS: "Ce site tourne sur un hébergement gratuit ({host}) et demande un mot de passe.",
    CONTENT_SCAM_PHRASES: "La page emploie des formules typiques des arnaques ({phrase}).",
    CONTENT_URGENCY_DEMAND: "La page vous pousse à agir tout de suite.",
    CONTENT_HIDDEN_EMBED: "La page cache un formulaire ou un cadre.",
    CONTENT_OFFSITE_PAYMENT: "L’argent part vers un compte personnel, pas vers une boutique.",
    PROOF_SEED_PHRASE: "Il demande votre phrase de récupération. Aucun service légitime ne le fait.",
    PROOF_CARD_PIN: "Il demande le code de votre carte. Une banque ne demande jamais ce code en ligne.",
    PROOF_GIFT_CARD_PAYMENT: "Il demande un paiement par code de carte cadeau.",
    PROOF_REMOTE_INSTALL: "Il vous demande d’installer un logiciel de prise en main à distance.",
    PROOF_CRYPTO_PAYMENT: "Il demande d’envoyer de la cryptomonnaie à l’adresse qu’il affiche.",
    CONTENT_FORM_OFFSITE_BRAND: "Le formulaire de cette page envoie ce que vous saisissez à {host}, qui n’est ni ce site ni la marque citée.",
    CONTENT_FORM_OFFSITE: "Le formulaire de cette page envoie ce que vous saisissez à {host}, un autre site.",
    HTTPS_DOWNGRADE: "À l’ouverture, la connexion est passée de chiffrée à non chiffrée sur le même site.",
    HTTPS_DOWNGRADE_OFFSITE: "À l’ouverture, la connexion est passée de chiffrée à non chiffrée sur {host}.",
    OWNED_DOMAIN_NOT_READ: "C’est le domaine de la marque elle-même. La page n’a pas pu être lue aujourd’hui, et la propriété du domaine est la preuve.",
    CERT_AGE_NEW: "Le certificat de sécurité de ce site a été délivré il y a {days} jours ({issuer}).",
    REDIRECT_THROUGH_SHORTENER: "À l’ouverture, il est passé par un raccourcisseur de liens ({host}), ce qui cache sa destination.",
    REDIRECT_TO_FREE_HOST: "Il redirige vers un site sur un hébergement gratuit ({host}).",
    HOSTING_DISPOSABLE: "Les serveurs de noms du domaine appartiennent à un fournisseur gratuit ou jetable ({nameserver}).",
    NEW_AND_IMITATING: "Il est récent et il imite une marque : c’est la forme d’une arnaque, pas celle d’une nouvelle entreprise.",
    CONTENT_WALLET_DEPOSIT: "La page demande d’envoyer de la cryptomonnaie à une adresse de portefeuille ({chain}), et promet un rendement ou un compte à rebours.",
    CONTENT_WALLET_ADDRESS: 'La page affiche une adresse de portefeuille ({chain}) et demande de l’argent.',
    CONTENT_TECH_SUPPORT: "La page associe un numéro de téléphone à un logiciel de prise en main à distance ({tool}), la forme de l’arnaque au faux support technique.",
    WALLET_ADDRESS_FORMAT: "C’est une adresse de portefeuille sur {chain}.",
    WALLET_NO_REPUTATION: "Nous n’avons pas de liste de portefeuilles connus pour des arnaques : nous ne pouvons donc pas dire si cette adresse a servi à en commettre une.",
    WALLET_ADDRESS_AMBIGUOUS: 'Cette adresse correspond à plusieurs chaînes ({chains}), donc rien ne peut être vérifié à son sujet.',
    MSG_CREDENTIAL_ASK: 'Le message demande un mot de passe, un code ou les informations de votre compte.',
    FILE_NOT_AN_IMAGE: "Ce fichier est un {kind}, pas une image, quel que soit son nom. Un programme ou une archive ne s'ouvre pas comme une photo.",
    FILE_TYPE_MISMATCH: "Le fichier s'appelle {declared}, mais son contenu n'est pas une image.",
    FILE_TRAILING_PAYLOAD: '{bytes} octets de {kind} sont ajoutés après l’image. L’image s’ouvre normalement ; le reste n’en fait pas partie.',
    FILE_TRAILING_DATA: "{bytes} octets d'autres données sont ajoutés après l'image, et n'en font pas partie.",
    MSG_JOB_BAIT: "Le message propose un travail avec un montant et un numéro à contacter. Ce travail n'existe pas.",
    MSG_ACCOUNT_SECURITY_ASK: 'Le message signale une opération suspecte et vous demande de sécuriser le compte.',
    MSG_GOODS_UNREACHABLE: "Le vendeur demande un acompte pour un bien qu'il garde hors de portée : il est à l'étranger, ou les clés sont chez quelqu'un d'autre.",
    MSG_PARCEL_NOTICE: "Le message parle d'un colis, ce qui est le moyen de faire ouvrir un lien.",
    MSG_OTP_ASK: 'Le message demande un code reçu par SMS. Une banque ne le demande jamais.',
    MSG_SECRECY: "Il vous demande de n'en parler à personne : c'est ainsi qu'une arnaque fait taire la personne.",
    MSG_INSTITUTION_CLAIM: "Il dit venir d'une banque ou d'une entreprise.",
    MSG_SENDER_MISMATCH: "Le message dit venir de {institution}, mais il arrive de {number}, un numéro que {institution} ne publie pas.",
    MSG_PAYMENT_ASK: "Le message demande de l'argent.",
    MSG_ACCOUNT_THREAT: 'Le message menace de fermer ou de suspendre votre compte.',
    MSG_PRIZE: 'Le message dit que vous avez gagné quelque chose.',
    MSG_URGENCY: 'Le message vous impose une échéance.',
    MSG_IMPERSONATION: "Le message prétend venir d'une entreprise ou d'un service.",
    MSG_SHORTENER: 'Le lien du message est raccourci, vous ne pouvez pas voir où il mène.',
    MSG_LINK: 'Le message contient un lien.',
    PAGE_TEMPLATE_MATCH: 'Cette page est construite comme celle de {brand} (structure identique à {score} sur 100), et elle n’est pas sur son domaine.',
    SHAPE_AUTHORITY_ASK: "Il parle au nom d'une institution et demande ce que seule cette institution demanderait : c'est la forme de l'usurpation.",
    SHAPE_DEADLINE_MONEY: 'Il fixe une échéance à un paiement, ce qui est la forme d’une demande de frais.',
    SHAPE_SELLER_AWAY: "Il demande de l'argent pour un bien que l'expéditeur ne peut pas montrer, parce qu'il dit être à l'étranger.",
    SHAPE_RAIL_TO_NUMBER: "Il envoie l'argent vers un service de paiement au comptoir, à un numéro de téléphone, et non vers un compte au nom de quelqu'un.",
    LISTED_BLOCKLIST: 'Cette adresse figure sur une liste publique de domaines malveillants connus ({source}).',
    LISTED_CANDIDATE: 'Ce nom figure sur une liste de domaines ressemblants, pas sur une liste de sites pris en train d’hameçonner. La ressemblance est un indice, pas une preuve.',
    PAGE_DOMAIN_FOR_SALE: 'Le domaine est mis en vente, et rien ne montre qu’il ait servi à hameçonner.',
    DNS_NO_RECORD: 'Ce domaine n\'est pas enregistré actuellement, donc son contenu ne peut pas être vérifié. Un site disparu ne prouve pas qu\'il n\'a jamais été une arnaque.',
    DOMAIN_AGE_NEW: 'Le domaine a été enregistré il y a {days} jours.',
    DOMAIN_AGE_YOUNG: 'Le domaine a été enregistré il y a {days} jours, ce qui est récent.',
    DOMAIN_AGE_UNKNOWN: 'Le registre n\'a pas renvoyé de date d\'enregistrement.',
    BRAND_IMPERSONATION: 'Le domaine imite {brand} sans lui appartenir.',
    DESTINATION_BRAND: 'Le lien mène à {host}, qui imite {brand}.',
    PAGE_JS_SHELL: "Nous avons lu le HTML de cette page et il était presque vide : un script construit le formulaire, donc nous n'avons pas vu ce qu'un navigateur afficherait.",
    MANY_REDIRECTS: 'L\'ouverture est passée par {count} redirections.',
    CROSS_DOMAIN_REDIRECT: 'Elle a redirigé vers un autre domaine ({count} redirections).',
    NO_HTTPS: 'Le site n\'utilise pas HTTPS, la connexion n\'est donc pas chiffrée.',
    RAW_IP_LOGIN_PATH: 'L\'adresse est un numéro IP brut, pas un nom de site, et elle porte un chemin de connexion.',
    RAW_IP_NO_TLS: 'L\'adresse est un numéro IP brut et la connexion n\'est pas chiffrée.',
    PUNYCODE_HOST: 'Le nom du site est écrit en caractères encodés ({host}), un moyen de faire ressembler un nom à un autre.',
    SHORTENER_LINK: 'C\'est un lien raccourci ({host}) : la destination réelle reste cachée jusqu\'à l\'ouverture.',
    PASSWORD_FIELD_NO_TLS: 'La page demande un mot de passe et la connexion n\'est pas chiffrée.',
    PAGE_PASSWORD_FIELD: 'La page demande un mot de passe.',
    PAGE_CARD_FIELD: 'La page demande des données de carte.',
    PAGE_CROSS_ORIGIN_FORM: 'La page envoie ce que vous saisissez vers un autre domaine.',
    PAGE_UNREACHABLE: 'La page n\'a pas pu être ouverte, son contenu n\'a donc pas été vérifié.',
    PAGE_LOGIN_WALL: 'La page est un écran de connexion, de vérification ou une coquille sans contenu lisible, son contenu n\'a donc pas pu être lu.',
    FILE_NOT_READ: 'Ce lien ouvre un fichier {kind}, pas une page. Son contenu n\'a pas été lu.',
    FILE_HOST_UNKNOWN: 'Nous n\'avons rien sur l\'hébergeur de ce fichier ({host}), le fichier n\'est donc pas vérifié.',
    WRAPPED_LINK_UNREACHABLE: 'Ce lien passe par {wrapper} vers {destination}, et cette destination n\'a pas pu être ouverte.',
    FEED_HIT_NOT_CHECKED: 'Cette adresse figure sur une liste publique de domaines dangereux, et la page n\'a pas pu être ouverte là où elle était enregistrée, elle n\'a donc pas pu être vérifiée.',
    FEED_ERROR_BRAND_OWNED: 'Une liste publique a signalé cette adresse, mais elle appartient à {brand} : l’entrée est traitée comme une erreur de liste, pas comme une preuve.',
    NO_SIGNALS: 'Aucune des vérifications n\'a trouvé de problème.',
    PHONE_OFFICIAL_CHANNEL: "Le numéro {number} du message est {purpose} de {institution}. Cela ne prouve pas que le message vient d'eux : appelez le numéro que vous connaissez déjà.",
    PHONE_NOT_IN_REGISTRY: "Nous n'avons aucune entrée de registre pour le numéro {number} de ce message.", 
    URL_INVALID: 'Ce n\'est pas une adresse web valide.',
    MSG_COMPENSATION: "Il annonce une indemnisation d'un organisme qui n'écrit pas aux gens, et vous demande d'agir : un lien, un appel ou vos coordonnées bancaires.",
    MSG_INVESTMENT: "Il affiche un gain et demande des frais pour le débloquer : c'est ainsi que ces plateformes prennent l'argent.",
    MSG_ADVANCED_FEE: "Il annonce un prix ou une somme et demande un paiement avant de le remettre : c'est la forme de l'acompte exigé d'avance.",
    MSG_NOTHING_FOUND: 'Nous n’avons rien trouvé de suspect, ce qui ne veut pas dire que c’est sûr.',
    AI_ESTIMATE: 'Estimation d’un modèle de langage : {sentence}',
    VERIFIED_DOMAIN: 'Le domaine est prouvé comme appartenant à {brand}.',
    VERIFIED_DOMAIN_LISTED: 'Une liste de blocage cite ce domaine, mais il est prouvé qu’il appartient à {brand}. C’est une erreur de liste, signalée pour vérification.',
    AI_READ: "Les règles n'ont pas reconnu ce message, un modèle de langage l'a donc lu aussi.",
    AI_UNDECIDED: "Le modèle n'a pas pu trancher non plus, ce message reste donc non confirmé.",
    AI_UNAVAILABLE: "La lecture approfondie n'a pas eu lieu, ce message reste donc non confirmé.",
    AI_DAILY_CAP: "La vérification automatique prévue pour aujourd'hui est épuisée : ce contrôle reste donc sans verdict. Refaites-le demain pour un verdict complet.",
  },
  es: {
    CONTENT_BRAND_TITLE: 'El título de la página dice {brand}. El sitio no pertenece a esa marca.',
    CONTENT_FREE_HOST: 'Este sitio funciona en alojamiento gratuito ({host}).',
    CONTENT_FREE_HOST_CREDENTIALS: 'Este sitio funciona en alojamiento gratuito ({host}) y pide una contraseña.',
    CONTENT_SCAM_PHRASES: 'La página usa frases que aparecen en las estafas ({phrase}).',
    CONTENT_URGENCY_DEMAND: 'La página te empuja a actuar de inmediato.',
    CONTENT_HIDDEN_EMBED: 'La página esconde un formulario o un marco.',
    CONTENT_OFFSITE_PAYMENT: 'El pago va a una cuenta personal, no a una tienda.',
    PROOF_SEED_PHRASE: 'Pide tu frase semilla. Ningún servicio legítimo lo hace.',
    PROOF_CARD_PIN: 'Pide el PIN de tu tarjeta. Los bancos no piden un PIN por internet.',
    PROOF_GIFT_CARD_PAYMENT: 'Pide que le pagues con un código de tarjeta regalo.',
    PROOF_REMOTE_INSTALL: 'Pide que instales un programa de acceso remoto.',
    PROOF_CRYPTO_PAYMENT: 'Pide que envíes criptomonedas a la dirección que muestra.',
    CONTENT_FORM_OFFSITE_BRAND: 'El formulario de esta página envía lo que escribes a {host}, que no es este sitio ni la marca que nombra.',
    CONTENT_FORM_OFFSITE: 'El formulario de esta página envía lo que escribes a {host}, otro sitio.',
    HTTPS_DOWNGRADE: 'Al abrirlo, la conexión pasó de cifrada a no cifrada en el mismo sitio.',
    HTTPS_DOWNGRADE_OFFSITE: 'Al abrirlo, la conexión pasó de cifrada a no cifrada en {host}.',
    OWNED_DOMAIN_NOT_READ: 'Este es el dominio de la propia marca. Hoy no se pudo leer la página, y la propiedad es la prueba.',
    CERT_AGE_NEW: 'El certificado de seguridad de este sitio se emitió hace {days} días ({issuer}).',
    REDIRECT_THROUGH_SHORTENER: 'Al abrirlo pasó por un acortador de enlaces ({host}), que oculta a dónde lleva.',
    REDIRECT_TO_FREE_HOST: 'Redirige a un sitio en alojamiento gratuito ({host}).',
    HOSTING_DISPOSABLE: 'Los servidores de nombres del dominio son de un proveedor gratuito o desechable ({nameserver}).',
    NEW_AND_IMITATING: 'Es nuevo e imita una marca: esa es la forma de una estafa, no la de un negocio nuevo.',
    CONTENT_WALLET_DEPOSIT: 'La página pide enviar criptomonedas a una cartera ({chain}) y ofrece una devolución o una cuenta atrás.',
    CONTENT_TECH_SUPPORT: 'La página junta un número de teléfono con un programa de acceso remoto ({tool}), la forma de una estafa de soporte técnico.',
    WALLET_ADDRESS_FORMAT: 'Esa es una dirección de cartera en {chain}.',
    WALLET_NO_REPUTATION: 'No tenemos una lista de carteras de estafa conocidas, así que no podemos decir si esta dirección se usó en una.',
    FILE_NOT_AN_IMAGE: 'Este archivo es un {kind}, no una imagen, diga lo que diga el nombre. Un programa o un archivo comprimido no se abre como foto.',
    FILE_TYPE_MISMATCH: 'El archivo se llama {declared}, pero lo que hay dentro no es una imagen.',
    FILE_TRAILING_PAYLOAD: 'Hay {bytes} bytes de un {kind} añadidos después de la imagen. La imagen se abre normal; el resto no forma parte de ella.',
    FILE_TRAILING_DATA: 'Hay {bytes} bytes de otros datos añadidos después de la imagen, y no forman parte de ella.',
    LISTED_BLOCKLIST: 'Esta dirección está en una lista pública de dominios maliciosos conocidos ({source}).',
    LISTED_CANDIDATE: 'Este nombre está en una lista de dominios parecidos, no en una lista de sitios vistos pescando datos. El parecido es una pista, no una prueba.',
    PAGE_DOMAIN_FOR_SALE: 'El dominio está en venta, y no encontramos prueba de que se haya usado para estafar.',
    DNS_NO_RECORD: 'Este dominio no está registrado ahora mismo, así que su contenido no se puede comprobar. Que un sitio desaparezca no prueba que nunca fuera una estafa.',
    DOMAIN_AGE_NEW: 'El dominio se registró hace {days} días.',
    DOMAIN_AGE_YOUNG: 'El dominio se registró hace {days} días, lo cual es reciente.',
    DOMAIN_AGE_UNKNOWN: 'El registro no devolvió una fecha de registro.',
    BRAND_IMPERSONATION: 'El dominio imita a {brand} sin pertenecerle.',
    DESTINATION_BRAND: 'El enlace lleva a {host}, que imita a {brand}.',
    PAGE_JS_SHELL: 'Leímos el HTML de esta página y estaba casi vacío: es un script el que construye el formulario, así que no vimos lo que mostraría un navegador.',
    MANY_REDIRECTS: 'Al abrirlo pasó por {count} redirecciones.',
    CROSS_DOMAIN_REDIRECT: 'Redirigió a otro dominio ({count} redirecciones).',
    NO_HTTPS: 'El sitio no usa HTTPS, así que la conexión no está cifrada.',
    RAW_IP_LOGIN_PATH: 'La dirección es un número IP directo, no un nombre de sitio, y lleva una ruta de acceso.',
    RAW_IP_NO_TLS: 'La dirección es un número IP directo y la conexión no está cifrada.',
    PUNYCODE_HOST: 'El nombre del sitio está escrito con caracteres codificados ({host}), una forma de que un nombre parezca otro.',
    SHORTENER_LINK: 'Es un enlace acortado ({host}), así que el destino real queda oculto hasta abrirlo.',
    PASSWORD_FIELD_NO_TLS: 'La página pide una contraseña y la conexión no está cifrada.',
    PAGE_PASSWORD_FIELD: 'La página pide una contraseña.',
    PAGE_CARD_FIELD: 'La página pide datos de tarjeta.',
    PAGE_CROSS_ORIGIN_FORM: 'La página envía lo que escribes a otro dominio.',
    PAGE_UNREACHABLE: 'No se pudo abrir la página, así que no se revisó su contenido.',
    PAGE_LOGIN_WALL: 'La página es una pantalla de inicio de sesión, de verificación o un armazón sin contenido legible, así que no se pudo leer su contenido.',
    FILE_NOT_READ: 'Este enlace abre un archivo {kind}, no una página. No se leyó su contenido.',
    FILE_HOST_UNKNOWN: 'No tenemos nada sobre el servidor de este archivo ({host}), así que el archivo no está revisado.',
    WRAPPED_LINK_UNREACHABLE: 'Este enlace pasa por {wrapper} hacia {destination}, y ese destino no se pudo abrir.',
    FEED_HIT_NOT_CHECKED: 'Esta dirección está en una lista pública de dominios peligrosos, y la página no se pudo abrir donde estaba guardada, así que no se pudo revisar.',
    FEED_ERROR_BRAND_OWNED: 'Una lista pública marcó esta dirección, pero pertenece a {brand}, así que la entrada se trata como un error de la lista y no como prueba.',
    NO_SIGNALS: 'Ninguna de las comprobaciones encontró un problema.',
    CONTENT_WALLET_ADDRESS: 'La página muestra una dirección de cartera ({chain}) y pide dinero.',
    WALLET_ADDRESS_AMBIGUOUS: 'Esa dirección encaja en más de una cadena ({chains}), así que no se puede comprobar nada sobre ella.',
    PHONE_OFFICIAL_CHANNEL: 'El número {number} del mensaje es {purpose} de {institution}. Eso no prueba que el mensaje venga de ellos: llama al número que ya conoces.',
    PHONE_NOT_IN_REGISTRY: 'No tenemos ninguna entrada de registro para el número {number} de este mensaje.',
    URL_INVALID: 'Esa no es una dirección web válida.',
    MSG_COMPENSATION: 'Ofrece una compensación de un organismo que no escribe a la gente y te pide actuar: un enlace, una llamada o tus datos bancarios.',
    MSG_INVESTMENT: 'Muestra una ganancia y pide una comisión para liberarla: así es como estas plataformas se quedan el dinero.',
    MSG_ADVANCED_FEE: 'Ofrece un premio o una suma y pide un pago antes de entregarlo: es la forma del pago por adelantado.',
    MSG_NOTHING_FOUND: 'No encontramos nada sospechoso, lo que no significa que sea seguro.',
    MSG_CREDENTIAL_ASK: 'El mensaje pide una contraseña, un código o los datos de tu cuenta.',
    MSG_JOB_BAIT: 'El mensaje ofrece un trabajo con una cifra de pago y un número al que escribir. Ese trabajo no existe.',
    MSG_ACCOUNT_SECURITY_ASK: 'El mensaje dice que hubo una operación sospechosa y te pide asegurar la cuenta.',
    MSG_GOODS_UNREACHABLE: 'El vendedor pide una fianza, o una reserva pagada por adelantado, por algo que mantiene fuera de tu alcance: está en el extranjero o las llaves las tiene otra persona.',
    MSG_PARCEL_NOTICE: 'El mensaje habla de una entrega, que es como un smish consigue que se abra un enlace.',
    MSG_OTP_ASK: 'El mensaje pide un código que llegó por SMS. Un banco nunca lo pide.',
    MSG_SECRECY: 'Te dice que no se lo cuentes a nadie, que es como una estafa mantiene callada a la persona.',
    MSG_INSTITUTION_CLAIM: 'Dice venir de un banco o de una empresa.',
    MSG_SENDER_MISMATCH: 'El mensaje dice venir de {institution}, pero llega desde {number}, un número que {institution} no publica.',
    MSG_PAYMENT_ASK: 'El mensaje pide un pago.',
    MSG_ACCOUNT_THREAT: 'El mensaje amenaza con que tu cuenta se cerrará o se suspenderá.',
    MSG_PRIZE: 'El mensaje dice que has ganado algo.',
    MSG_URGENCY: 'El mensaje te pone un plazo.',
    MSG_IMPERSONATION: 'El mensaje dice ser de una empresa o de un servicio.',
    MSG_SHORTENER: 'El enlace del mensaje está acortado, así que no puedes ver adónde lleva.',
    MSG_LINK: 'El mensaje contiene un enlace.',
    AI_ESTIMATE: 'Estimación de un modelo de lenguaje: {sentence}',
    VERIFIED_DOMAIN: 'Está probado que el dominio pertenece a {brand}.',
    VERIFIED_DOMAIN_LISTED: 'Una lista de bloqueo cita este dominio, pero está probado que pertenece a {brand}. Es un error de la lista, y queda marcado para revisión.',
    PAGE_TEMPLATE_MATCH: 'Esta página está construida como la de {brand} (estructura coincidente en {score} de 100), y no está en su dominio.',
    SHAPE_AUTHORITY_ASK: 'Habla como una institución y pide algo que solo esa institución pediría: es la forma de la suplantación.',
    SHAPE_DEADLINE_MONEY: 'Pone un plazo a un pago, que es la forma de una petición de tasas.',
    SHAPE_SELLER_AWAY: 'Pide dinero por algo que el vendedor no puede enseñar, porque dice estar en el extranjero.',
    SHAPE_RAIL_TO_NUMBER: 'Manda el dinero a un servicio de pago en ventanilla, a un número de teléfono, no a una cuenta a nombre de alguien.',
    AI_READ: 'Las reglas no reconocieron este mensaje, así que también lo leyó un modelo de lenguaje.',
    AI_UNDECIDED: 'El modelo tampoco pudo decidir, así que el mensaje queda sin confirmar.',
    AI_UNAVAILABLE: 'La lectura más profunda no se hizo, así que el mensaje queda sin confirmar.',
    AI_DAILY_CAP: 'La verificación automática de hoy se ha agotado, así que esta comprobación quedó sin veredicto. Vuelve a hacerla mañana para un veredicto completo.',
  },
  de: {
    CONTENT_BRAND_TITLE: 'Der Seitentitel nennt {brand}. Die Seite gehört nicht zu dieser Marke.',
    CONTENT_FREE_HOST: 'Diese Seite läuft auf kostenlosem Hosting ({host}).',
    CONTENT_FREE_HOST_CREDENTIALS: 'Diese Seite läuft auf kostenlosem Hosting ({host}) und fragt nach einem Passwort.',
    CONTENT_SCAM_PHRASES: 'Die Seite verwendet Formulierungen, die in Betrugsversuchen vorkommen ({phrase}).',
    CONTENT_URGENCY_DEMAND: 'Die Seite drängt dich, sofort zu handeln.',
    CONTENT_HIDDEN_EMBED: 'Die Seite versteckt ein Formular oder einen Rahmen.',
    CONTENT_OFFSITE_PAYMENT: 'Die Zahlung geht an ein privates Konto, nicht an einen Shop.',
    PROOF_SEED_PHRASE: 'Es fragt nach deiner Seed-Phrase. Kein seriöser Dienst tut das.',
    PROOF_CARD_PIN: 'Es fragt nach der PIN deiner Karte. Banken fragen online nicht nach einer PIN.',
    PROOF_GIFT_CARD_PAYMENT: 'Es verlangt Zahlung mit einem Geschenkkarten-Code.',
    PROOF_REMOTE_INSTALL: 'Es verlangt, dass du eine Fernzugriffs-Software installierst.',
    PROOF_CRYPTO_PAYMENT: 'Es verlangt Krypto an die angezeigte Adresse.',
    CONTENT_FORM_OFFSITE_BRAND: 'Das Formular auf dieser Seite schickt deine Eingaben an {host}, weder diese Seite noch die genannte Marke.',
    CONTENT_FORM_OFFSITE: 'Das Formular auf dieser Seite schickt deine Eingaben an {host}, eine andere Seite.',
    HTTPS_DOWNGRADE: 'Beim Öffnen wechselte die Verbindung auf derselben Seite von verschlüsselt zu unverschlüsselt.',
    HTTPS_DOWNGRADE_OFFSITE: 'Beim Öffnen wechselte die Verbindung bei {host} von verschlüsselt zu unverschlüsselt.',
    OWNED_DOMAIN_NOT_READ: 'Das ist die Domain der Marke selbst. Die Seite war heute nicht lesbar, und der Besitz ist der Beleg.',
    CERT_AGE_NEW: 'Das Sicherheitszertifikat dieser Seite wurde vor {days} Tagen ausgestellt ({issuer}).',
    REDIRECT_THROUGH_SHORTENER: 'Beim Öffnen lief es über einen Linkverkürzer ({host}), der verbirgt, wohin es führt.',
    REDIRECT_TO_FREE_HOST: 'Es leitet auf eine Seite mit kostenlosem Hosting weiter ({host}).',
    HOSTING_DISPOSABLE: 'Die Nameserver der Domain gehören zu einem kostenlosen oder Wegwerf-Anbieter ({nameserver}).',
    NEW_AND_IMITATING: 'Sie ist neu und imitiert eine Marke: Das ist die Form eines Betrugs, nicht die eines neuen Geschäfts.',
    CONTENT_WALLET_DEPOSIT: 'Die Seite verlangt Krypto an eine Wallet-Adresse ({chain}) und verspricht eine Rückzahlung oder einen Countdown.',
    CONTENT_TECH_SUPPORT: 'Die Seite verbindet eine Telefonnummer mit Fernzugriffs-Software ({tool}), die Form eines Tech-Support-Betrugs.',
    WALLET_ADDRESS_FORMAT: 'Das ist eine Wallet-Adresse auf {chain}.',
    WALLET_NO_REPUTATION: 'Wir haben keine Liste bekannter Betrugs-Wallets, deshalb können wir nicht sagen, ob diese Adresse darin vorkam.',
    FILE_NOT_AN_IMAGE: 'Diese Datei ist ein {kind}, kein Bild, was der Name auch sagt. Ein Programm oder ein Archiv öffnet sich nicht als Foto.',
    FILE_TYPE_MISMATCH: 'Die Datei heißt {declared}, aber was darin steckt, ist kein Bild.',
    FILE_TRAILING_PAYLOAD: 'Nach dem Bild hängen {bytes} Bytes eines {kind}. Das Bild öffnet normal; der Rest gehört nicht dazu.',
    FILE_TRAILING_DATA: 'Nach dem Bild hängen {bytes} Bytes andere Daten, und sie gehören nicht dazu.',
    LISTED_BLOCKLIST: 'Diese Adresse steht auf einer öffentlichen Liste bekannter bösartiger Domains ({source}).',
    LISTED_CANDIDATE: 'Dieser Name steht auf einer Liste ähnlicher Domains, nicht auf einer Liste von Seiten, die beim Phishing beobachtet wurden. Die Ähnlichkeit ist ein Hinweis, kein Beweis.',
    PAGE_DOMAIN_FOR_SALE: 'Die Domain steht zum Verkauf, und Hinweise auf eine Phishing-Nutzung haben wir nicht gefunden.',
    DNS_NO_RECORD: 'Diese Domain ist derzeit nicht registriert, deshalb lässt sich ihr Inhalt nicht prüfen. Eine verschwundene Seite beweist nicht, dass sie nie ein Betrug war.',
    DOMAIN_AGE_NEW: 'Die Domain wurde vor {days} Tagen registriert.',
    DOMAIN_AGE_YOUNG: 'Die Domain wurde vor {days} Tagen registriert, das ist neu.',
    DOMAIN_AGE_UNKNOWN: 'Die Registry hat kein Registrierungsdatum zurückgegeben.',
    BRAND_IMPERSONATION: 'Die Domain imitiert {brand}, gehört aber nicht dazu.',
    DESTINATION_BRAND: 'Der Link führt zu {host}, das {brand} nachahmt.',
    PAGE_JS_SHELL: 'Wir haben das HTML dieser Seite gelesen, und es war fast leer: Ein Skript baut das Formular, deshalb haben wir nicht gesehen, was ein Browser anzeigen würde.',
    MANY_REDIRECTS: 'Beim Öffnen liefen {count} Weiterleitungen.',
    CROSS_DOMAIN_REDIRECT: 'Sie leitete auf eine andere Domain weiter ({count} Weiterleitungen).',
    NO_HTTPS: 'Die Seite nutzt kein HTTPS, die Verbindung ist also nicht verschlüsselt.',
    RAW_IP_LOGIN_PATH: 'Die Adresse ist eine reine IP-Nummer, kein Seitenname, und sie trägt einen Anmeldepfad.',
    RAW_IP_NO_TLS: 'Die Adresse ist eine reine IP-Nummer und die Verbindung ist nicht verschlüsselt.',
    PUNYCODE_HOST: 'Der Seitenname ist in kodierten Zeichen geschrieben ({host}) - so sieht ein Name aus wie ein anderer.',
    SHORTENER_LINK: 'Es ist ein gekürzter Link ({host}); das echte Ziel bleibt bis zum Öffnen verborgen.',
    PASSWORD_FIELD_NO_TLS: 'Die Seite fragt nach einem Passwort und die Verbindung ist nicht verschlüsselt.',
    PAGE_PASSWORD_FIELD: 'Die Seite fragt nach einem Passwort.',
    PAGE_CARD_FIELD: 'Die Seite fragt nach Kartendaten.',
    PAGE_CROSS_ORIGIN_FORM: 'Die Seite sendet Ihre Eingaben an eine andere Domain.',
    PAGE_UNREACHABLE: 'Die Seite ließ sich nicht öffnen, ihr Inhalt wurde also nicht geprüft.',
    PAGE_LOGIN_WALL: 'Die Seite ist eine Anmelde- oder Prüfseite oder eine Hülle ohne lesbaren Inhalt, ihr Inhalt konnte also nicht gelesen werden.',
    FILE_NOT_READ: 'Dieser Link öffnet eine {kind}-Datei, keine Seite. Ihr Inhalt wurde nicht gelesen.',
    FILE_HOST_UNKNOWN: 'Wir haben nichts über den Host dieser Datei ({host}), die Datei ist also ungeprüft.',
    WRAPPED_LINK_UNREACHABLE: 'Dieser Link führt über {wrapper} zu {destination}, und dieses Ziel ließ sich nicht öffnen.',
    FEED_HIT_NOT_CHECKED: 'Diese Adresse steht auf einer öffentlichen Liste bekannter schlechter Domains, und die Seite ließ sich dort nicht öffnen, sie ist also ungeprüft.',
    FEED_ERROR_BRAND_OWNED: 'Eine öffentliche Liste hat diese Adresse gemeldet, sie gehört aber {brand}; der Eintrag gilt als Listenfehler, nicht als Beleg.',
    NO_SIGNALS: 'Keine der Prüfungen hat ein Problem gefunden.',
    CONTENT_WALLET_ADDRESS: 'Die Seite zeigt eine Wallet-Adresse ({chain}) und verlangt Geld.',
    WALLET_ADDRESS_AMBIGUOUS: 'Diese Adresse passt zu mehreren Chains ({chains}), deshalb lässt sich dazu nichts prüfen.',
    PHONE_OFFICIAL_CHANNEL: 'Die Nummer {number} aus der Nachricht ist {purpose} von {institution}. Das beweist nicht, dass die Nachricht von dort kommt: Rufen Sie die Nummer an, die Sie schon kennen.',
    PHONE_NOT_IN_REGISTRY: 'Für die Nummer {number} aus dieser Nachricht haben wir keinen Registereintrag.',
    URL_INVALID: 'Das ist keine gültige Webadresse.',
    MSG_COMPENSATION: 'Sie bietet eine Auszahlung von einer Stelle, die Menschen nicht anschreibt, und verlangt eine Handlung: einen Link, einen Anruf oder deine Bankdaten.',
    MSG_INVESTMENT: 'Sie zeigt einen Gewinn und verlangt eine Gebühr für die Freigabe: so nehmen diese Plattformen das Geld.',
    MSG_ADVANCED_FEE: 'Sie bietet einen Preis oder eine Summe und verlangt vor der Auszahlung eine Zahlung: das ist die Masche mit der Vorauszahlung.',
    MSG_NOTHING_FOUND: 'Wir haben nichts Verdächtiges gefunden, was nicht heißt, dass sie sicher ist.',
    MSG_CREDENTIAL_ASK: 'Die Nachricht fragt nach einem Passwort, einem Code oder deinen Kontodaten.',
    MSG_JOB_BAIT: 'Die Nachricht bietet eine Arbeit mit einer Geldsumme und einer Nummer zum Schreiben. Diese Arbeit gibt es nicht.',
    MSG_ACCOUNT_SECURITY_ASK: 'Die Nachricht sagt, eine Buchung sei verdächtig gewesen, und fordert dich auf, das Konto zu sichern.',
    MSG_GOODS_UNREACHABLE: 'Der Verkäufer verlangt eine Kaution oder eine im Voraus bezahlte Reservierung für etwas, das er dir nicht zeigt: er ist im Ausland oder die Schlüssel sind bei jemand anderem.',
    MSG_PARCEL_NOTICE: 'In der Nachricht geht es um eine Lieferung, und so wird ein Link geöffnet.',
    MSG_OTP_ASK: 'Die Nachricht verlangt einen Code, der per SMS kam. Eine Bank fragt nie danach.',
    MSG_SECRECY: 'Sie sagt dir, du sollst es niemandem erzählen, und so hält ein Betrug die Person still.',
    MSG_INSTITUTION_CLAIM: 'Sie sagt, sie komme von einer Bank oder einem Unternehmen.',
    MSG_SENDER_MISMATCH: 'Die Nachricht gibt sich als {institution} aus, kommt aber von {number}, einer Nummer, die {institution} nicht veröffentlicht.',
    MSG_PAYMENT_ASK: 'Die Nachricht verlangt eine Zahlung.',
    MSG_ACCOUNT_THREAT: 'Die Nachricht droht, dass dein Konto geschlossen oder gesperrt wird.',
    MSG_PRIZE: 'Die Nachricht sagt, du hättest etwas gewonnen.',
    MSG_URGENCY: 'Die Nachricht setzt dich unter Zeitdruck.',
    MSG_IMPERSONATION: 'Die Nachricht gibt sich als Unternehmen oder Dienst aus.',
    MSG_SHORTENER: 'Der Link in der Nachricht ist gekürzt, du siehst also nicht, wohin er führt.',
    MSG_LINK: 'Die Nachricht enthält einen Link.',
    AI_ESTIMATE: 'Schätzung eines Sprachmodells: {sentence}',
    VERIFIED_DOMAIN: 'Die Domain gehört nachweislich zu {brand}.',
    VERIFIED_DOMAIN_LISTED: 'Eine Sperrliste nennt diese Domain, sie gehört aber nachweislich zu {brand}. Das ist ein Listenfehler, zur Prüfung markiert.',
    PAGE_TEMPLATE_MATCH: 'Diese Seite ist wie die von {brand} aufgebaut (Struktur zu {score} von 100 gleich), und sie liegt nicht auf dessen Domain.',
    SHAPE_AUTHORITY_ASK: 'Sie spricht als Institution und verlangt etwas, das nur diese Institution verlangen würde: das ist die Form der Identitätstäuschung.',
    SHAPE_DEADLINE_MONEY: 'Sie setzt einer Zahlung eine Frist, wie es eine Gebührenforderung tut.',
    SHAPE_SELLER_AWAY: 'Sie verlangt Geld für etwas, das der Absender nicht zeigen kann, weil er nach eigener Angabe im Ausland ist.',
    SHAPE_RAIL_TO_NUMBER: 'Sie schickt das Geld an einen Barzahlungsdienst bei einer Telefonnummer, nicht auf ein Konto mit Namen.',
    AI_READ: 'Die Regeln haben diese Nachricht nicht erkannt, deshalb hat sie auch ein Sprachmodell gelesen.',
    AI_UNDECIDED: 'Auch das Modell konnte sich nicht entscheiden, die Nachricht bleibt also unbestätigt.',
    AI_UNAVAILABLE: 'Die genauere Prüfung lief nicht, die Nachricht bleibt also unbestätigt.',
    AI_DAILY_CAP: 'Die automatische Prüfung für heute ist aufgebraucht, deshalb bleibt diese Kontrolle ohne Urteil. Prüfe sie morgen erneut für ein vollständiges Urteil.',
  },
  nl: {
    CONTENT_BRAND_TITLE: 'De paginatitel zegt {brand}. De site hoort niet bij dat merk.',
    CONTENT_FREE_HOST: 'Deze site draait op gratis hosting ({host}).',
    CONTENT_FREE_HOST_CREDENTIALS: 'Deze site draait op gratis hosting ({host}) en vraagt om een wachtwoord.',
    CONTENT_SCAM_PHRASES: 'De pagina gebruikt formuleringen die in oplichting voorkomen ({phrase}).',
    CONTENT_URGENCY_DEMAND: 'De pagina dringt aan om meteen te handelen.',
    CONTENT_HIDDEN_EMBED: 'De pagina verbergt een formulier of een frame.',
    CONTENT_OFFSITE_PAYMENT: 'De betaling gaat naar een privérekening, niet naar een winkel.',
    PROOF_SEED_PHRASE: 'Er wordt om je seed phrase gevraagd. Geen enkele betrouwbare dienst doet dat.',
    PROOF_CARD_PIN: 'Er wordt om de pincode van je kaart gevraagd. Banken vragen online niet om een pincode.',
    PROOF_GIFT_CARD_PAYMENT: 'Er wordt gevraagd te betalen met een cadeaukaartcode.',
    PROOF_REMOTE_INSTALL: 'Er wordt gevraagd software voor toegang op afstand te installeren.',
    PROOF_CRYPTO_PAYMENT: 'Er wordt gevraagd crypto te sturen naar het getoonde adres.',
    CONTENT_FORM_OFFSITE_BRAND: 'Het formulier op deze pagina stuurt wat je typt naar {host}, dat is deze site niet en het genoemde merk ook niet.',
    CONTENT_FORM_OFFSITE: 'Het formulier op deze pagina stuurt wat je typt naar {host}, een andere site.',
    HTTPS_DOWNGRADE: 'Bij het openen ging de verbinding op dezelfde site van versleuteld naar onversleuteld.',
    HTTPS_DOWNGRADE_OFFSITE: 'Bij het openen ging de verbinding bij {host} van versleuteld naar onversleuteld.',
    OWNED_DOMAIN_NOT_READ: 'Dit is het domein van het merk zelf. De pagina was vandaag niet leesbaar, en het eigenaarschap is het bewijs.',
    CERT_AGE_NEW: 'Het beveiligingscertificaat van deze site is {days} dagen geleden uitgegeven ({issuer}).',
    REDIRECT_THROUGH_SHORTENER: 'Bij het openen ging het via een linkverkorter ({host}), die verbergt waar het heen gaat.',
    REDIRECT_TO_FREE_HOST: 'Het verwijst door naar een site op gratis hosting ({host}).',
    HOSTING_DISPOSABLE: 'De nameservers van het domein zijn van een gratis of wegwerp-provider ({nameserver}).',
    NEW_AND_IMITATING: 'Hij is nieuw en doet een merk na: dat is de vorm van oplichting, niet van een nieuw bedrijf.',
    CONTENT_WALLET_DEPOSIT: 'De pagina vraagt crypto te sturen naar een walletadres ({chain}) en belooft een teruggave of een aftelling.',
    CONTENT_TECH_SUPPORT: 'De pagina koppelt een telefoonnummer aan software voor toegang op afstand ({tool}), de vorm van techsupport-oplichting.',
    WALLET_ADDRESS_FORMAT: 'Dat is een walletadres op {chain}.',
    WALLET_NO_REPUTATION: 'Wij hebben geen lijst van bekende oplichterswallets, dus we kunnen niet zeggen of dit adres daarin voorkwam.',
    FILE_NOT_AN_IMAGE: 'Dit bestand is een {kind}, geen afbeelding, wat de naam ook zegt. Een programma of archief opent niet als foto.',
    FILE_TYPE_MISMATCH: 'Het bestand heet {declared}, maar wat erin zit is geen afbeelding.',
    FILE_TRAILING_PAYLOAD: 'Na de afbeelding staan {bytes} bytes van een {kind}. De afbeelding opent normaal; de rest hoort er niet bij.',
    FILE_TRAILING_DATA: 'Na de afbeelding staan {bytes} bytes andere gegevens, en die horen er niet bij.',
    LISTED_BLOCKLIST: 'Dit adres staat op een openbare lijst van bekende kwaadaardige domeinen ({source}).',
    LISTED_CANDIDATE: 'Deze naam staat op een lijst met lijkende domeinen, niet op een lijst met sites die zijn betrapt op phishing. De gelijkenis is een aanwijzing, geen bewijs.',
    PAGE_DOMAIN_FOR_SALE: 'Het domein staat te koop, en bewijs dat het voor phishing is gebruikt, hebben we niet gevonden.',
    DNS_NO_RECORD: 'Dit domein is op dit moment niet geregistreerd, dus de inhoud kan niet worden gecontroleerd. Een verdwenen site bewijst niet dat het nooit een scam was.',
    DOMAIN_AGE_NEW: 'Het domein is {days} dagen geleden geregistreerd.',
    DOMAIN_AGE_YOUNG: 'Het domein is {days} dagen geleden geregistreerd, dat is recent.',
    DOMAIN_AGE_UNKNOWN: 'Het register gaf geen registratiedatum terug.',
    BRAND_IMPERSONATION: 'Het domein doet zich voor als {brand} zonder erbij te horen.',
    DESTINATION_BRAND: 'De link leidt naar {host}, dat {brand} nabootst.',
    PAGE_JS_SHELL: 'We hebben de HTML van deze pagina gelezen en die was bijna leeg: een script bouwt het formulier, dus we hebben niet gezien wat een browser zou tonen.',
    MANY_REDIRECTS: 'Bij het openen gingen er {count} doorverwijzingen aan vooraf.',
    CROSS_DOMAIN_REDIRECT: 'Het stuurde door naar een ander domein ({count} doorverwijzingen).',
    NO_HTTPS: 'De site gebruikt geen HTTPS, dus de verbinding is niet versleuteld.',
    RAW_IP_LOGIN_PATH: 'Het adres is een kaal IP-nummer, geen sitenaam, en het heeft een inlogpad.',
    RAW_IP_NO_TLS: 'Het adres is een kaal IP-nummer en de verbinding is niet versleuteld.',
    PUNYCODE_HOST: 'De sitenaam staat in gecodeerde tekens ({host}), een manier om een naam op een andere te laten lijken.',
    SHORTENER_LINK: 'Het is een verkorte link ({host}), dus de echte bestemming blijft verborgen tot je hem opent.',
    PASSWORD_FIELD_NO_TLS: 'De pagina vraagt om een wachtwoord en de verbinding is niet versleuteld.',
    PAGE_PASSWORD_FIELD: 'De pagina vraagt om een wachtwoord.',
    PAGE_CARD_FIELD: 'De pagina vraagt om kaartgegevens.',
    PAGE_CROSS_ORIGIN_FORM: 'De pagina stuurt wat je typt naar een ander domein.',
    PAGE_UNREACHABLE: 'De pagina kon niet worden geopend, dus de inhoud is niet gecontroleerd.',
    PAGE_LOGIN_WALL: 'De pagina is een inlog- of controlescherm of een omhulsel zonder leesbare inhoud, dus de inhoud kon niet worden gelezen.',
    FILE_NOT_READ: 'Deze link opent een {kind}-bestand, geen pagina. De inhoud is niet gelezen.',
    FILE_HOST_UNKNOWN: 'Wij hebben niets over de host van dit bestand ({host}), dus het bestand is niet gecontroleerd.',
    WRAPPED_LINK_UNREACHABLE: 'Deze link gaat via {wrapper} naar {destination}, en die bestemming kon niet worden geopend.',
    FEED_HIT_NOT_CHECKED: 'Dit adres staat op een openbare lijst van bekende slechte domeinen, en de pagina kon daar niet worden geopend, dus hij is niet gecontroleerd.',
    FEED_ERROR_BRAND_OWNED: 'Een openbare lijst markeerde dit adres, maar het is van {brand}, dus de vermelding geldt als fout in de lijst, niet als bewijs.',
    NO_SIGNALS: 'Geen van de controles vond een probleem.',
    CONTENT_WALLET_ADDRESS: 'De pagina toont een walletadres ({chain}) en vraagt om geld.',
    WALLET_ADDRESS_AMBIGUOUS: 'Dat adres past bij meer dan één chain ({chains}), dus er valt niets over te controleren.',
    PHONE_OFFICIAL_CHANNEL: 'Het nummer {number} uit het bericht is {purpose} van {institution}. Dat bewijst niet dat het bericht van hen komt: bel het nummer dat je al kent.',
    PHONE_NOT_IN_REGISTRY: 'We hebben geen registervermelding voor het nummer {number} uit dit bericht.',
    URL_INVALID: 'Dat is geen geldig webadres.',
    MSG_COMPENSATION: 'Het biedt een uitkering aan van een instantie die mensen niet schrijft, en vraagt je iets te doen: een link, een telefoontje of je bankgegevens.',
    MSG_INVESTMENT: 'Het toont winst en vraagt kosten om die vrij te geven: zo nemen deze platforms het geld.',
    MSG_ADVANCED_FEE: 'Het biedt een prijs of een bedrag aan en vraagt een betaling voordat het wordt uitgekeerd: dat is de vorm van vooruitbetaling.',
    MSG_NOTHING_FOUND: 'We hebben niets verdachts gevonden, wat niet betekent dat het veilig is.',
    MSG_CREDENTIAL_ASK: 'Het bericht vraagt om een wachtwoord, een code of je accountgegevens.',
    MSG_JOB_BAIT: 'Het bericht biedt werk aan met een bedrag en een nummer om naar te schrijven. Dat werk bestaat niet.',
    MSG_ACCOUNT_SECURITY_ASK: 'Het bericht zegt dat een transactie verdacht was en vraagt je het account te beveiligen.',
    MSG_GOODS_UNREACHABLE: 'De verkoper vraagt een waarborg, of een vooraf betaalde reservering, voor iets wat hij buiten je bereik houdt: hij is in het buitenland of de sleutels zijn bij iemand anders.',
    MSG_PARCEL_NOTICE: 'Het bericht gaat over een levering, en zo wordt een link geopend.',
    MSG_OTP_ASK: 'Het bericht vraagt om een code die per sms kwam. Een bank vraagt daar nooit om.',
    MSG_SECRECY: 'Het zegt dat je het aan niemand mag vertellen, en zo houdt oplichting iemand stil.',
    MSG_INSTITUTION_CLAIM: 'Het zegt dat het van een bank of een bedrijf komt.',
    MSG_SENDER_MISMATCH: 'Het bericht zegt van {institution} te komen, maar het komt van {number}, een nummer dat {institution} niet publiceert.',
    MSG_PAYMENT_ASK: 'Het bericht vraagt om een betaling.',
    MSG_ACCOUNT_THREAT: 'Het bericht dreigt dat je account wordt gesloten of opgeschort.',
    MSG_PRIZE: 'Het bericht zegt dat je iets hebt gewonnen.',
    MSG_URGENCY: 'Het bericht zet je onder tijdsdruk.',
    MSG_IMPERSONATION: 'Het bericht doet zich voor als een bedrijf of een dienst.',
    MSG_SHORTENER: 'De link in het bericht is verkort, dus je ziet niet waar hij heen gaat.',
    MSG_LINK: 'Het bericht bevat een link.',
    AI_ESTIMATE: 'Schatting van een taalmodel: {sentence}',
    VERIFIED_DOMAIN: 'Het domein is aantoonbaar van {brand}.',
    VERIFIED_DOMAIN_LISTED: 'Een blokkeerlijst noemt dit domein, maar het is aantoonbaar van {brand}. Dat is een fout in de lijst, gemarkeerd voor controle.',
    PAGE_TEMPLATE_MATCH: 'Deze pagina is gebouwd als die van {brand} (structuur {score} van 100 gelijk), en staat niet op het domein van {brand}.',
    SHAPE_AUTHORITY_ASK: 'Het spreekt als een instelling en vraagt iets wat alleen die instelling zou vragen: dat is de vorm van nabootsing.',
    SHAPE_DEADLINE_MONEY: 'Het zet een termijn op een betaling, zoals een kostenverzoek dat doet.',
    SHAPE_SELLER_AWAY: 'Het vraagt geld voor iets dat de afzender niet kan laten zien, omdat hij zegt in het buitenland te zijn.',
    SHAPE_RAIL_TO_NUMBER: 'Het stuurt het geld naar een baliebetaaldienst bij een telefoonnummer, niet naar een rekening op naam.',
    AI_READ: 'De regels herkenden dit bericht niet, dus heeft ook een taalmodel het gelezen.',
    AI_UNDECIDED: 'Het model kon ook geen besluit nemen, dus blijft dit bericht onbevestigd.',
    AI_UNAVAILABLE: 'De diepere controle is niet uitgevoerd, dus blijft dit bericht onbevestigd.',
    AI_DAILY_CAP: 'De automatische controle van vandaag is op, dus deze controle bleef zonder oordeel. Controleer het morgen opnieuw voor een volledig oordeel.',
  },
};


const SEVERITY_ORDER: Record<string, number> = { proof: -1, high: 0, medium: 1, low: 2, info: 3 };


// ---------------------------------------------------------------------------
// Where a blocklist hit came from, said the way a person reads it.
//
// The table keys a source by the name the ingest job writes: `ma_brand_sweep`,
// `bank_sweep_2026-12-19`, `ct_brand`. Those are operator names, and one of them
// used to land inside the sentence a person reads: "on a public list of known
// bad domains (ma_brand_sweep)". A reader cannot tell from that whether the
// claim is ours or a stranger's, which is the one thing the source is there to
// say.
//
// A source we have not named here keeps its own name. A vague label for an
// unknown feed would be worse than the raw key: it would hide which list made
// the claim, and the point of citing the source is that it can be checked.
// ---------------------------------------------------------------------------
const SOURCE_LABELS: Record<Lang, Record<string, string>> = {
  en: {
    ma_brand_sweep: "Sussbury's own list of Moroccan lookalikes",
    'bank_sweep_2026-12-19': "Sussbury's own list of Moroccan bank lookalikes",
    ct_brand: "Sussbury's certificate-transparency sweep",
    phishtank: 'PhishTank',
    cert_polska: 'CERT Polska',
    destroylist: 'DestroyList',
    destroylist_verified: 'DestroyList (verified hosts)',
    spam404: 'Spam404',
    urlhaus: 'URLhaus',
    openphish: 'OpenPhish',
    phishing_army: 'Phishing Army',
    stevenblack: 'StevenBlack',
    urlscan_brand: 'urlscan.io',
    'brand-domains': 'Sussbury',
  },
  ar: {
    ma_brand_sweep: 'قائمة سسبري',
    'bank_sweep_2026-12-19': 'قائمة سسبري للبنوك',
    ct_brand: 'مسح شهادات سسبري',
    phishtank: 'PhishTank',
    cert_polska: 'CERT Polska',
    destroylist: 'DestroyList',
    destroylist_verified: 'DestroyList (مواقع متأكدين)',
    spam404: 'Spam404',
    urlhaus: 'URLhaus',
    openphish: 'OpenPhish',
    phishing_army: 'Phishing Army',
    stevenblack: 'StevenBlack',
    urlscan_brand: 'urlscan.io',
    'brand-domains': 'سسبري',
  },
  fr: {
    ma_brand_sweep: 'la liste Sussbury',
    'bank_sweep_2026-12-19': 'la liste Sussbury des banques',
    ct_brand: 'le balayage des certificats de Sussbury',
    phishtank: 'PhishTank',
    cert_polska: 'CERT Polska',
    destroylist: 'DestroyList',
    destroylist_verified: 'DestroyList (hôtes vérifiés)',
    spam404: 'Spam404',
    urlhaus: 'URLhaus',
    openphish: 'OpenPhish',
    phishing_army: 'Phishing Army',
    stevenblack: 'StevenBlack',
    urlscan_brand: 'urlscan.io',
    'brand-domains': 'Sussbury',
  },
  es: {
    ma_brand_sweep: 'la lista de Sussbury',
    'bank_sweep_2026-12-19': 'la lista de Sussbury de bancos',
    ct_brand: 'el barrido de certificados de Sussbury',
    phishtank: 'PhishTank',
    cert_polska: 'CERT Polska',
    destroylist: 'DestroyList',
    destroylist_verified: 'DestroyList (hosts verificados)',
    spam404: 'Spam404',
    urlhaus: 'URLhaus',
    openphish: 'OpenPhish',
    phishing_army: 'Phishing Army',
    stevenblack: 'StevenBlack',
    urlscan_brand: 'urlscan.io',
    'brand-domains': 'Sussbury',
  },
  de: {
    ma_brand_sweep: 'Sussburys Liste',
    'bank_sweep_2026-12-19': 'Sussburys Bankenliste',
    ct_brand: 'Sussburys Zertifikats-Durchlauf',
    phishtank: 'PhishTank',
    cert_polska: 'CERT Polska',
    destroylist: 'DestroyList',
    destroylist_verified: 'DestroyList (geprüfte Hosts)',
    spam404: 'Spam404',
    urlhaus: 'URLhaus',
    openphish: 'OpenPhish',
    phishing_army: 'Phishing Army',
    stevenblack: 'StevenBlack',
    urlscan_brand: 'urlscan.io',
    'brand-domains': 'Sussbury',
  },
  nl: {
    ma_brand_sweep: 'de lijst van Sussbury',
    'bank_sweep_2026-12-19': 'de bankenlijst van Sussbury',
    ct_brand: 'Sussbury\'s certificaat-scan',
    phishtank: 'PhishTank',
    cert_polska: 'CERT Polska',
    destroylist: 'DestroyList',
    destroylist_verified: 'DestroyList (geverifieerde hosts)',
    spam404: 'Spam404',
    urlhaus: 'URLhaus',
    openphish: 'OpenPhish',
    phishing_army: 'Phishing Army',
    stevenblack: 'StevenBlack',
    urlscan_brand: 'urlscan.io',
    'brand-domains': 'Sussbury',
  },
};


/** Every code the tables know, in the order the English table lists them. */
// The estimate marker is a prefix, not a reason: it never stands alone on a
// card, so it is not part of the list the coverage tests walk.
export const REASON_CODES: string[] = Object.keys(TEMPLATES.en).filter((code) => code !== 'AI_ESTIMATE');

/** The sentences themselves, for the test that holds all six languages to the same codes. */
export const REASON_TEMPLATES: Record<Lang, Record<string, string>> = TEMPLATES;


export function resolveLanguage(language: string): Lang {
  return LANG_BY_NAME[language] ?? (language in TEMPLATES ? (language as Lang) : 'en');
}

function fill(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    key in params ? String(params[key]) : match
  );
}

/**
 * The name of a source as a person should read it, or the source's own key when
 * we have no name for it yet.
 */
export function sourceLabel(source: unknown, language: string): string {
  const raw = String(source ?? '').trim();
  if (!raw) return raw;
  const lang = resolveLanguage(language);
  return SOURCE_LABELS[lang][raw.toLowerCase()] ?? SOURCE_LABELS.en[raw.toLowerCase()] ?? raw;
}

/** A signal's params with any source name swapped for its readable label. */
// Arabic counts days in fours, and «27 أيام» is the machine talking. The
// number and its unit are one phrase, so the template takes the phrase.
export function arabicDaysAgo(days: number): string {
  const n = Math.max(0, Math.round(days));
  if (n <= 0) return 'منذ أقل من يوم';
  if (n === 1) return 'منذ يوم واحد';
  if (n === 2) return 'منذ يومين';
  if (n <= 10) return `منذ ${n} أيام`;
  return `منذ ${n} يومًا`;
}

function readableParams(signal: ScanSignal, language: string): Record<string, string | number> | undefined {
  const params = signal.params;
  if (!params) return params;
  const next: Record<string, string | number> = { ...params };
  if ('source' in next) next.source = sourceLabel(next.source, language);
  if (resolveLanguage(language) === 'ar' && typeof next.days === 'number') next.daysAgo = arabicDaysAgo(next.days);
  return next;
}

export function renderReasons(signals: ScanSignal[] | undefined, language: string, limit?: number): string[] {
  if (!Array.isArray(signals) || signals.length === 0) return [];
  const lang = resolveLanguage(language);
  const templates = TEMPLATES[lang];
  // Two checks can report the same fact (a page fetched twice without HTTPS
  // says so twice). The reader gets each sentence once.
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const signal of [...signals].sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 4) - (SEVERITY_ORDER[b.severity] ?? 4))) {
    // A sentence missing in this language is better shown in English than
    // dropped: the reason is the argument, and a French message check used to
    // land on a bare verdict.
    // A code that starts with AI_ came from the model, not from a rule. It
    // carries the rule code it maps to, so the sentence is the same one the
    // fact would get, and the estimate marker in front of it is what stops the
    // reader taking a model's reading for a measurement.
    // AI_READ and its siblings are sentences of their own; AI_MSG_* is a rule
    // fact the model raised. The first keeps its sentence, the second borrows
    // the rule's sentence and wears the estimate marker, so a reading is never
    // shown with the words of a measurement.
    const own = templates[signal.code] ?? TEMPLATES.en[signal.code];
    const base = own ? '' : signal.code.slice(3);
    const mapped = !own && signal.code.startsWith('AI_') ? templates[base] ?? TEMPLATES.en[base] : undefined;
    const template = own ?? mapped;
    if (!template) continue;
    let line = fill(template, readableParams(signal, lang));
    if (!own) {
      const marker = templates.AI_ESTIMATE ?? TEMPLATES.en.AI_ESTIMATE;
      line = fill(marker, { sentence: line });
    }
    if (seen.has(line)) continue;
    seen.add(line);
    lines.push(line);
    // No limit means every reason: the engine reports what it measured, and the
    // screen decides how many of those sentences it has room to show.
    if (typeof limit === 'number' && lines.length >= limit) break;
  }
  return lines;
}

// scan_history stores the codes from the scan as text, e.g.
// LISTED_BLOCKLIST {"source":"openphish"}; DOMAIN_AGE_NEW {"days":2}
// Older rows hold a sentence from the previous pipeline instead; those are
// returned unchanged rather than guessed at.
export function renderStoredExplanation(text: string | null | undefined, language: string, limit = 4): string {
  if (!text || !text.trim()) return '';
  if (text.trim() === 'NO_SIGNALS') return renderReasons([{ code: 'NO_SIGNALS', severity: 'info' }], language)[0] ?? '';
  const signals: ScanSignal[] = [];
  for (const part of text.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const space = trimmed.indexOf(' ');
    const code = (space === -1 ? trimmed : trimmed.slice(0, space)).trim();
    let params: Record<string, string | number> | undefined;
    if (space !== -1) {
      try {
        params = JSON.parse(trimmed.slice(space + 1));
      } catch {
        params = undefined;
      }
    }
    signals.push({ code, severity: 'medium', params });
  }
  const rendered = renderReasons(signals, language, limit);
  return rendered.length ? rendered.join(' ') : text.trim();
}
