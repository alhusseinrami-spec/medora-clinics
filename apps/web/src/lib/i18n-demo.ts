// The agreement in front of the public demo. The agreement text itself is in packages/shared/src/demo-terms.ts.
export const DEMO: Record<'en' | 'fr' | 'ar', Record<string, string>> = {
  en: {
    demoGateTitle: 'Before you open the demo', demoGateHint: 'Please read and accept this agreement. The demo is private: it may not be shared or copied.',
    demoGateName: 'Your full name', demoGateClinic: 'Clinic or company (optional)',
    demoGateCheck: 'I have read this agreement and I accept it. I will not share or copy the demo.', demoGateAgree: 'Agree and open the demo',
    demoGateLink: 'Confidentiality and privacy',
  },
  fr: {
    demoGateTitle: 'Avant d’ouvrir la démo', demoGateHint: 'Veuillez lire et accepter cet accord. La démo est privée : elle ne peut être ni partagée ni copiée.',
    demoGateName: 'Votre nom complet', demoGateClinic: 'Cabinet ou société (facultatif)',
    demoGateCheck: 'J’ai lu cet accord et je l’accepte. Je ne partagerai pas et ne copierai pas la démo.', demoGateAgree: 'Accepter et ouvrir la démo',
    demoGateLink: 'Confidentialité et données',
  },
  ar: {
    demoGateTitle: 'قبل فتح النسخة التجريبية', demoGateHint: 'يُرجى قراءة هذه الاتفاقية والموافقة عليها. النسخة التجريبية خاصة، ويُمنع إرسالها إلى الغير أو نسخها.',
    demoGateName: 'الاسم الكامل', demoGateClinic: 'العيادة أو الشركة (اختياري)',
    demoGateCheck: 'قرأت هذه الاتفاقية وأوافق عليها، وأتعهد بعدم مشاركة النسخة التجريبية أو نسخها.', demoGateAgree: 'أوافق وأفتح النسخة التجريبية',
    demoGateLink: 'السرية والخصوصية',
  },
};
