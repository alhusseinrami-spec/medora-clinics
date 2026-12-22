/**
 * The confidentiality and privacy agreement a visitor accepts before the public demo opens (DEMO_MODE servers only).
 * Change DEMO_TERMS_VERSION whenever the meaning changes: everyone is then asked to agree again, and each stored
 * agreement keeps the version that was accepted.
 */
export const DEMO_TERMS_VERSION = '2026-12-22';

export type DemoTermsLang = 'en' | 'fr' | 'ar';
export interface DemoTerms { title: string; intro: string; sections: { heading: string; points: string[] }[] }

export const DEMO_TERMS: Record<DemoTermsLang, DemoTerms> = {
  en: {
    title: 'Demo Confidentiality and Privacy Agreement',
    intro: 'This demo is a private preview of MEDORA CLINICS (“MEDORA”, “we”), shown to you so you can evaluate it. By agreeing, you accept the terms below for yourself and for the clinic or company you represent.',
    sections: [
      { heading: '1. Keep the demo confidential', points: [
        'Everything in the demo is confidential: the screens, design, features, workflows, texts, documents and any prices we share with you.',
        'Do not share the demo link or give anyone else access to it. If a colleague or partner wants to see it, ask us and we will arrange access for them.',
        'Do not publish, post, forward or present any part of the demo, on social media, in messages or anywhere else, without our written permission.',
      ] },
      { heading: '2. No copying', points: [
        'Do not take screenshots, photos or screen recordings of the demo, and do not download, print or save its content to keep or pass on.',
        'Do not copy or imitate the design, features, texts or code, and do not use the demo to build a competing product or help someone else build one.',
        'Do not attempt to extract the source code, bypass security, test for weaknesses or collect data with automated tools.',
      ] },
      { heading: '3. Ownership', points: [
        'MEDORA CLINICS, its name, logo, design, software and content belong to their owner and are protected by intellectual property law. The demo gives you no licence or ownership, only permission to view and try it for evaluation.',
      ] },
      { heading: '4. Never enter real patient information', points: [
        'All patients, staff and records in the demo are invented.',
        'Do not enter or upload real names, phone numbers, medical records, photos or any other information about real patients or staff.',
        'The demo is shared. Other visitors can see what you type, and it can be erased at any time.',
        'Do not use the demo to treat patients or make medical decisions.',
      ] },
      { heading: '5. Your personal information', points: [
        'When you agree, we record your name, your clinic or company if you give it, the language, the version of this agreement, and the date and time. We use this to know who has access and to prove what was agreed.',
        'While you use the demo, our systems also process technical information such as your IP address and browser type, to run the demo and protect it from abuse.',
        'We use one cookie to remember that you agreed and one to keep you signed in. There are no advertising or tracking cookies.',
        'We do not sell your information. Only we and the companies that host the demo for us (Vercel and Neon) process it, and their servers may be outside Lebanon. We may also disclose it where the law requires or to enforce this agreement.',
        'We keep the record of your agreement for as long as we need it to protect the demo and prove what was agreed.',
        'You can ask to see, correct or delete your information through the MEDORA representative who sent you the link. We may keep what we need to prove this agreement. Your rights under Lebanese Law No. 81 of 2018 on electronic transactions and personal data are not affected.',
      ] },
      { heading: '6. Access and responsibility', points: [
        'The demo is provided as it is, for evaluation only. It may change, stop or contain errors, and its features and prices are not a binding offer.',
        'We may end your access at any time. If you break this agreement, we may take legal action and claim compensation for the damage caused.',
        'Tell us straight away if you learn that someone has shared or copied the demo.',
      ] },
      { heading: '7. Duration and law', points: [
        'Your duties of confidentiality and of not copying continue after you stop using the demo. They do not cover information that is already public through no fault of yours, or that the law requires you to disclose.',
        'This agreement is governed by the laws of Lebanon, and the Lebanese courts have jurisdiction.',
        'If we change this agreement in a way that matters, you will be asked to agree again.',
      ] },
    ],
  },
  fr: {
    title: 'Accord de confidentialité et de protection des données de la démo',
    intro: 'Cette démo est un aperçu privé de MEDORA CLINICS (« MEDORA », « nous »), présenté pour vous permettre de l’évaluer. En acceptant, vous vous engagez à respecter les conditions ci-dessous, en votre nom et au nom du cabinet ou de la société que vous représentez.',
    sections: [
      { heading: '1. La démo est confidentielle', points: [
        'Tout ce que contient la démo est confidentiel : écrans, design, fonctionnalités, parcours, textes, documents et tout tarif que nous vous communiquons.',
        'Ne partagez pas le lien de la démo et n’y donnez accès à personne. Si un collègue ou un associé souhaite la voir, demandez-nous et nous organiserons son accès.',
        'Ne publiez, ne transférez et ne présentez aucune partie de la démo, sur les réseaux sociaux, par message ou ailleurs, sans notre autorisation écrite.',
      ] },
      { heading: '2. Copie interdite', points: [
        'Ne faites pas de captures d’écran, de photos ni d’enregistrements de la démo, et ne téléchargez, n’imprimez et n’enregistrez pas son contenu pour le conserver ou le transmettre.',
        'Ne copiez pas et n’imitez pas le design, les fonctionnalités, les textes ou le code, et n’utilisez pas la démo pour créer un produit concurrent ou aider quelqu’un à le faire.',
        'N’essayez pas d’extraire le code source, de contourner la sécurité, de rechercher des failles ou de collecter des données avec des outils automatisés.',
      ] },
      { heading: '3. Propriété', points: [
        'MEDORA CLINICS, son nom, son logo, son design, son logiciel et ses contenus appartiennent à leur propriétaire et sont protégés par le droit de la propriété intellectuelle. La démo ne vous donne ni licence ni droit de propriété, seulement l’autorisation de la consulter et de l’essayer pour l’évaluer.',
      ] },
      { heading: '4. Ne saisissez jamais de vraies données de patients', points: [
        'Tous les patients, membres du personnel et dossiers de la démo sont inventés.',
        'Ne saisissez et n’importez aucun nom, numéro de téléphone, dossier médical, photo ou autre information concernant de vrais patients ou membres du personnel.',
        'La démo est partagée. Les autres visiteurs peuvent voir ce que vous saisissez, et tout peut être effacé à tout moment.',
        'N’utilisez pas la démo pour soigner des patients ou prendre des décisions médicales.',
      ] },
      { heading: '5. Vos données personnelles', points: [
        'Lorsque vous acceptez, nous enregistrons votre nom, votre cabinet ou société si vous l’indiquez, la langue, la version de cet accord, ainsi que la date et l’heure. Cela nous permet de savoir qui a accès à la démo et de prouver ce qui a été accepté.',
        'Pendant votre utilisation, nos systèmes traitent aussi des informations techniques, comme votre adresse IP et votre type de navigateur, pour faire fonctionner la démo et la protéger contre les abus.',
        'Nous utilisons un cookie pour retenir votre accord et un autre pour maintenir votre connexion. Il n’y a aucun cookie publicitaire ou de suivi.',
        'Nous ne vendons pas vos données. Seuls nous et les sociétés qui hébergent la démo pour nous (Vercel et Neon) les traitons, et leurs serveurs peuvent se trouver hors du Liban. Nous pouvons aussi les communiquer si la loi l’exige ou pour faire respecter cet accord.',
        'Nous conservons la preuve de votre accord aussi longtemps que nécessaire pour protéger la démo et prouver ce qui a été accepté.',
        'Vous pouvez demander à consulter, corriger ou supprimer vos données auprès du représentant MEDORA qui vous a envoyé le lien. Nous pouvons conserver ce qui est nécessaire pour prouver cet accord. Vos droits prévus par la loi libanaise n° 81 de 2018 sur les transactions électroniques et les données à caractère personnel ne sont pas affectés.',
      ] },
      { heading: '6. Accès et responsabilité', points: [
        'La démo est fournie en l’état, à des fins d’évaluation uniquement. Elle peut changer, s’arrêter ou contenir des erreurs, et ses fonctionnalités et tarifs ne constituent pas une offre ferme.',
        'Nous pouvons mettre fin à votre accès à tout moment. Si vous ne respectez pas cet accord, nous pouvons agir en justice et demander réparation du préjudice causé.',
        'Prévenez-nous immédiatement si vous apprenez que quelqu’un a partagé ou copié la démo.',
      ] },
      { heading: '7. Durée et droit applicable', points: [
        'Vos obligations de confidentialité et de non-copie se poursuivent après la fin de votre utilisation. Elles ne couvrent pas les informations déjà publiques sans faute de votre part, ni celles que la loi vous oblige à divulguer.',
        'Cet accord est régi par le droit libanais et relève de la compétence des tribunaux libanais.',
        'Si nous modifions cet accord de façon importante, nous vous demanderons de l’accepter à nouveau.',
      ] },
    ],
  },
  ar: {
    title: 'اتفاقية السرية والخصوصية للنسخة التجريبية',
    intro: 'هذه النسخة التجريبية عرض خاص لنظام MEDORA CLINICS («ميدورا» أو «نحن»)، نتيحه لكم بغرض تقييمه. بالموافقة، تقبلون الشروط أدناه بالأصالة عن أنفسكم وبالنيابة عن العيادة أو الشركة التي تمثلونها.',
    sections: [
      { heading: '1. سرية النسخة التجريبية', points: [
        'كل ما في النسخة التجريبية سري: الشاشات والتصميم والميزات وطريقة العمل والنصوص والمستندات وأي أسعار نطلعكم عليها.',
        'يُمنع إرسال رابط النسخة التجريبية أو منح أي شخص آخر إمكانية الدخول إليها. إذا رغب زميل أو شريك في الاطلاع عليها، فاطلبوا منا ذلك وسنرتّب له الدخول.',
        'يُمنع نشر أي جزء من النسخة التجريبية أو إرساله أو عرضه، على وسائل التواصل الاجتماعي أو في الرسائل أو في أي مكان آخر، من دون إذن خطي منا.',
      ] },
      { heading: '2. منع النسخ', points: [
        'يُمنع التقاط صور للشاشة أو صور فوتوغرافية أو تسجيلات فيديو للنسخة التجريبية، كما يُمنع تنزيل محتواها أو طباعته أو حفظه بهدف الاحتفاظ به أو نقله إلى الغير.',
        'يُمنع نسخ أو تقليد التصميم أو الميزات أو النصوص أو الشيفرة البرمجية، ويُمنع استخدام النسخة التجريبية لإنشاء منتج منافس أو مساعدة الغير على ذلك.',
        'تُمنع محاولة استخراج الشيفرة المصدرية أو تجاوز الحماية أو البحث عن ثغرات أو جمع البيانات بأدوات آلية.',
      ] },
      { heading: '3. الملكية', points: [
        'إن MEDORA CLINICS واسمه وشعاره وتصميمه وبرمجياته ومحتواه ملك لصاحبه ومحمية بموجب قوانين الملكية الفكرية. لا تمنحكم النسخة التجريبية أي ترخيص أو ملكية، بل إذنًا بالاطلاع عليها وتجربتها بغرض التقييم فقط.',
      ] },
      { heading: '4. يُمنع إدخال معلومات مرضى حقيقيين', points: [
        'جميع المرضى والموظفين والسجلات في النسخة التجريبية وهميون.',
        'يُمنع إدخال أو تحميل أسماء أو أرقام هواتف أو سجلات طبية أو صور أو أي معلومات أخرى تخص مرضى أو موظفين حقيقيين.',
        'النسخة التجريبية مشتركة: يمكن للزوار الآخرين رؤية ما تكتبونه، وقد يُمحى في أي وقت.',
        'يُمنع استخدام النسخة التجريبية لعلاج المرضى أو لاتخاذ قرارات طبية.',
      ] },
      { heading: '5. معلوماتكم الشخصية', points: [
        'عند الموافقة، نسجّل اسمكم واسم عيادتكم أو شركتكم إن ذكرتموه، واللغة، وإصدار هذه الاتفاقية، والتاريخ والوقت. نستخدم ذلك لمعرفة من لديه حق الدخول ولإثبات ما تمت الموافقة عليه.',
        'أثناء استخدامكم النسخة التجريبية، تعالج أنظمتنا أيضًا معلومات تقنية مثل عنوان IP ونوع المتصفح، لتشغيلها وحمايتها من إساءة الاستخدام.',
        'نستخدم ملف تعريف ارتباط (cookie) واحدًا لتذكّر موافقتكم وآخر لإبقائكم مسجّلي الدخول. لا توجد ملفات إعلانية أو ملفات تتبّع.',
        'لا نبيع معلوماتكم. نعالجها نحن والشركتان اللتان تستضيفان النسخة التجريبية لصالحنا (Vercel وNeon) فقط، وقد تكون خوادمهما خارج لبنان. وقد نفصح عنها أيضًا إذا اقتضى القانون ذلك أو لإنفاذ هذه الاتفاقية.',
        'نحتفظ بسجل موافقتكم ما دمنا بحاجة إليه لحماية النسخة التجريبية وإثبات ما تمت الموافقة عليه.',
        'يمكنكم طلب الاطلاع على معلوماتكم أو تصحيحها أو حذفها عبر ممثل ميدورا الذي أرسل إليكم الرابط. وقد نحتفظ بما يلزم لإثبات هذه الاتفاقية. ولا تتأثر حقوقكم بموجب القانون اللبناني رقم 81 لعام 2018 المتعلق بالمعاملات الإلكترونية والبيانات ذات الطابع الشخصي.',
      ] },
      { heading: '6. الدخول والمسؤولية', points: [
        'تُقدَّم النسخة التجريبية كما هي ولأغراض التقييم فقط. قد تتغير أو تتوقف أو تحتوي على أخطاء، ولا تُعد ميزاتها وأسعارها عرضًا ملزمًا.',
        'يحق لنا إنهاء دخولكم في أي وقت. وفي حال مخالفة هذه الاتفاقية، يحق لنا اتخاذ الإجراءات القانونية والمطالبة بالتعويض عن الضرر الناتج.',
        'يُرجى إبلاغنا فورًا إذا علمتم أن أحدًا شارك النسخة التجريبية أو نسخها.',
      ] },
      { heading: '7. المدة والقانون المطبّق', points: [
        'تستمر التزاماتكم بالسرية وعدم النسخ بعد توقفكم عن استخدام النسخة التجريبية. ولا تشمل المعلومات التي أصبحت علنية من دون خطأ منكم، أو التي يُلزمكم القانون بالإفصاح عنها.',
        'تخضع هذه الاتفاقية لقوانين لبنان، وتكون المحاكم اللبنانية هي المختصة.',
        'إذا أجرينا تعديلًا جوهريًا على هذه الاتفاقية، فسنطلب موافقتكم من جديد.',
      ] },
    ],
  },
};
