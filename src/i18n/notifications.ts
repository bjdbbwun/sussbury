import type { Language } from './copy';

// The notification list's words. The time labels are whole patterns with {n}
// in them rather than a number glued to a unit, because Arabic puts "since"
// before the number and English puts "ago" after it.
export interface NotificationsCopy {
  title: string;
  markAll: string;
  details: string;
  dismiss: string;
  empty: string;
  viewAll: string;
  justNow: string;
  minutesAgo: string;
  hoursAgo: string;
  daysAgo: string;
  member: string;
  critical: string;
}

export const notificationsCopy: Record<Language, NotificationsCopy> = {
  English: {
    title: 'Notifications', markAll: 'Mark all as read', details: 'Details', dismiss: 'Dismiss',
    empty: 'Nothing new', viewAll: 'View all', justNow: 'just now',
    minutesAgo: '{n} m ago', hoursAgo: '{n} h ago', daysAgo: '{n} d ago',
    member: 'Family member', critical: 'A critical alert was recorded',
  },
  Arabic: {
    title: 'التنبيهات', markAll: 'تعليم الكل كمقروء', details: 'التفاصيل', dismiss: 'إخفاء',
    empty: 'لا جديد', viewAll: 'عرض الكل', justNow: 'الآن',
    minutesAgo: 'منذ {n} د', hoursAgo: 'منذ {n} س', daysAgo: 'منذ {n} ي',
    member: 'فرد من العائلة', critical: 'سُجّل تنبيه خطير',
  },
  French: {
    title: 'Notifications', markAll: 'Tout marquer comme lu', details: 'Détails', dismiss: 'Masquer',
    empty: 'Rien de nouveau', viewAll: 'Tout voir', justNow: "à l'instant",
    minutesAgo: 'il y a {n} min', hoursAgo: 'il y a {n} h', daysAgo: 'il y a {n} j',
    member: 'Membre de la famille', critical: 'Une alerte critique a été enregistrée',
  },
  Spanish: {
    title: 'Notificaciones', markAll: 'Marcar todo como leído', details: 'Detalles', dismiss: 'Ocultar',
    empty: 'Nada nuevo', viewAll: 'Ver todo', justNow: 'ahora mismo',
    minutesAgo: 'hace {n} min', hoursAgo: 'hace {n} h', daysAgo: 'hace {n} d',
    member: 'Miembro de la familia', critical: 'Se registró una alerta crítica',
  },
  German: {
    title: 'Benachrichtigungen', markAll: 'Alle als gelesen markieren', details: 'Details', dismiss: 'Ausblenden',
    empty: 'Nichts Neues', viewAll: 'Alle ansehen', justNow: 'gerade eben',
    minutesAgo: 'vor {n} Min.', hoursAgo: 'vor {n} Std.', daysAgo: 'vor {n} T.',
    member: 'Familienmitglied', critical: 'Ein kritischer Hinweis wurde erfasst',
  },
  Dutch: {
    title: 'Meldingen', markAll: 'Alles als gelezen markeren', details: 'Details', dismiss: 'Verbergen',
    empty: 'Niets nieuws', viewAll: 'Alles bekijken', justNow: 'zojuist',
    minutesAgo: '{n} min geleden', hoursAgo: '{n} u geleden', daysAgo: '{n} d geleden',
    member: 'Familielid', critical: 'Er is een kritieke melding vastgelegd',
  },
};
