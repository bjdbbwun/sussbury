import type { Language } from './copy';

// The caller card's words for the reports registry. A number people have
// reported is "spam" with a count and the reason most people gave; that is a
// different claim from the engine's verdict, so it gets its own words and never
// borrows "dangerous". The spoof line is for a published institution line that
// turns up in the registry: the line is being copied, not the bank calling.
export interface CallsCopy {
  spamTitle: string;
  spamReports: string;
  spamSpoof: string;
  spamMultiple: string;
  reasonAskedMoney: string;
  reasonFakeSeller: string;
  reasonFakeBuyer: string;
  reasonFakeJob: string;
  reasonFamilyEmergency: string;
  reasonOther: string;
}

export const calls: Record<Language, CallsCopy> = {
  Arabic: {
    spamTitle: 'سبام',
    spamReports: '{count} بلاغ',
    spamSpoof: 'يمكن الرقم مزوّر',
    spamMultiple: 'بلاغات متعددة',
    reasonAskedMoney: 'طلب مالاً',
    reasonFakeSeller: 'بائع وهمي',
    reasonFakeBuyer: 'مشترٍ وهمي',
    reasonFakeJob: 'عرض عمل وهمي',
    reasonFamilyEmergency: 'قصة عائلة طارئة',
    reasonOther: 'سبب آخر',
  },
  English: {
    spamTitle: 'Spam',
    spamReports: '{count} reports',
    spamSpoof: 'The number may be spoofed',
    spamMultiple: 'multiple reports',
    reasonAskedMoney: 'asked for money',
    reasonFakeSeller: 'fake seller',
    reasonFakeBuyer: 'fake buyer',
    reasonFakeJob: 'fake job offer',
    reasonFamilyEmergency: 'family emergency story',
    reasonOther: 'another reason',
  },
  French: {
    spamTitle: 'Spam',
    spamReports: '{count} signalements',
    spamSpoof: 'Le numéro peut être usurpé',
    spamMultiple: 'signalements multiples',
    reasonAskedMoney: "a demandé de l'argent",
    reasonFakeSeller: 'vendeur fictif',
    reasonFakeBuyer: 'acheteur fictif',
    reasonFakeJob: "fausse offre d'emploi",
    reasonFamilyEmergency: "histoire d'urgence familiale",
    reasonOther: 'autre motif',
  },
  Spanish: {
    spamTitle: 'Spam',
    spamReports: '{count} denuncias',
    spamSpoof: 'El número puede estar falsificado',
    spamMultiple: 'denuncias múltiples',
    reasonAskedMoney: 'pidió dinero',
    reasonFakeSeller: 'vendedor falso',
    reasonFakeBuyer: 'comprador falso',
    reasonFakeJob: 'oferta de trabajo falsa',
    reasonFamilyEmergency: 'historia de emergencia familiar',
    reasonOther: 'otro motivo',
  },
  German: {
    spamTitle: 'Spam',
    spamReports: '{count} Meldungen',
    spamSpoof: 'Die Nummer ist möglicherweise gefälscht',
    spamMultiple: 'mehrere Meldungen',
    reasonAskedMoney: 'bat um Geld',
    reasonFakeSeller: 'falscher Verkäufer',
    reasonFakeBuyer: 'falscher Käufer',
    reasonFakeJob: 'falsches Jobangebot',
    reasonFamilyEmergency: 'Geschichte eines Familiennotfalls',
    reasonOther: 'anderer Grund',
  },
  Dutch: {
    spamTitle: 'Spam',
    spamReports: '{count} meldingen',
    spamSpoof: 'Het nummer kan vervalst zijn',
    spamMultiple: 'meerdere meldingen',
    reasonAskedMoney: 'vroeg om geld',
    reasonFakeSeller: 'neppverkoper',
    reasonFakeBuyer: 'nepkoper',
    reasonFakeJob: 'nepvacature',
    reasonFamilyEmergency: 'verhaal over een familienood',
    reasonOther: 'andere reden',
  },
};
