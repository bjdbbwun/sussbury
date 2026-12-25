// Where the daily scam-radar collector reads from.
//
// Every source here is a public page or feed: no login, no private group, no
// fake account, no API key. `kind` is the label the radar shows beside an entry
// (news / regulator / bank / telegram), `type` picks the parser in extract.mjs,
// and `moroccan` says the source is Moroccan, so an item from it counts as
// relevant without having to name Morocco itself.
//
// `checked` is the last day the URL was tested against the live site, and `note`
// keeps what happened. A source that starts refusing us stays in the list on
// purpose: the run log then shows it failing every day, instead of the radar
// quietly getting thinner and nobody noticing.
//
// Verified 2026-12-23 from a clean IP with a plain fetch (no cookies):
//   200 + parseable : Hespress (main + 2 tag feeds), Aujourd'hui le Maroc,
//                     TelQuel, LesEco, Fes News (ar + en), Mamlakapress,
//                     AMMC press releases, Al Barid Bank newsroom,
//                     Crédit du Maroc fraud page, t.me/s/nsaben7.
//   intermittent    : dgssi.gov.ma answered on the first probe and then failed
//                     with a bare "fetch failed"; kept in the list so the run
//                     log records it either way.
//   403 (bot wall)  : medias24, barlamane, yabiladi, moroccoworldnews,
//                     snrtnews, 2m.ma, attijariwafabank.com. Left out rather
//                     than listed as permanently failing.
//   no feed at all  : le360.ma (every /rss path is 404), cihbank.ma (timeout).
//   DGSSI has no feed and every listing path returns the homepage, so the
//   homepage's own article links are all we can read; it rarely yields.

export const SOURCES = [
  // --- Moroccan news. The two tag feeds come first: they carry the scam
  // stories that the general feed buries under politics, and they cost one
  // request each.
  {
    id: 'hespress_nsb',
    name: 'Hespress — النصب',
    kind: 'news',
    type: 'rss',
    url: 'https://www.hespress.com/tag/%D8%A7%D9%84%D9%86%D8%B5%D8%A8/feed',
    moroccan: true,
    max_items: 12,
    checked: '2026-12-23',
  },
  {
    id: 'hespress_ihtiyal',
    name: 'Hespress — الاحتيال',
    kind: 'news',
    type: 'rss',
    url: 'https://www.hespress.com/tag/%D8%A7%D8%AD%D8%AA%D9%8A%D8%A7%D9%84/feed',
    moroccan: true,
    max_items: 12,
    checked: '2026-12-23',
  },
  {
    id: 'hespress',
    name: 'Hespress',
    kind: 'news',
    type: 'rss',
    url: 'https://www.hespress.com/feed',
    moroccan: true,
    max_items: 12,
    checked: '2026-12-23',
  },
  {
    id: 'aujourdhui',
    name: "Aujourd'hui le Maroc",
    kind: 'news',
    type: 'rss',
    url: 'https://aujourdhui.ma/feed',
    moroccan: true,
    max_items: 10,
    checked: '2026-12-23',
  },
  {
    id: 'telquel',
    name: 'TelQuel',
    kind: 'news',
    type: 'rss',
    url: 'https://telquel.ma/feed',
    moroccan: true,
    max_items: 20,
    checked: '2026-12-23',
  },
  {
    id: 'leseco',
    name: 'LesEco',
    kind: 'news',
    type: 'rss',
    url: 'https://www.leseco.ma/feed',
    moroccan: true,
    max_items: 15,
    checked: '2026-12-23',
  },
  {
    id: 'fesnews',
    name: 'Fes News',
    kind: 'news',
    type: 'rss',
    url: 'https://fesnews.net/feed',
    moroccan: true,
    max_items: 10,
    checked: '2026-12-23',
  },
  {
    id: 'fesnews_en',
    name: 'Fes News (EN)',
    kind: 'news',
    type: 'rss',
    url: 'https://fesnews.media/feed/',
    moroccan: true,
    max_items: 10,
    checked: '2026-12-23',
  },
  {
    id: 'mamlakapress',
    name: 'Mamlakapress',
    kind: 'news',
    type: 'rss',
    url: 'https://www.mamlakapress.com/feed',
    moroccan: true,
    max_items: 10,
    checked: '2026-12-23',
  },

  // --- Regulators. AMMC's own "mise en garde" releases are the highest-value
  // items the radar can carry: an official Moroccan authority naming the
  // technique that is circulating right now.
  {
    id: 'ammc',
    name: 'AMMC — communiqués',
    kind: 'regulator',
    type: 'ammc_list',
    url: 'https://www.ammc.ma/fr/actualites/communique-presse',
    moroccan: true,
    max_items: 15,
    // AMMC's own wording for a warning release is "met en garde", which on any
    // other site means a weather warning. It counts as a scam signal here only.
    extra_signals: ['mise en garde', 'met en garde', 'mettaient en garde', 'escroquerie', 'frauduleu'],
    // Ten releases a page; the warnings the radar wants sit below the newest
    // ten, so two pages are read.
    pages: 2,
    checked: '2026-12-23',
  },
  {
    id: 'dgssi',
    name: 'DGSSI',
    kind: 'regulator',
    type: 'html_links',
    url: 'https://www.dgssi.gov.ma/fr',
    link_prefix: '/fr/actualites/',
    moroccan: true,
    max_items: 10,
    // curl reaches this host; the collector's own fetch times out on connect
    // from here. Optional, so a source we cannot read does not turn a healthy
    // run red every day. It is still tried and still reported.
    optional: true,
    checked: '2026-12-23',
    note: 'No feed and no working listing page; only the homepage article links are reachable.',
  },

  // --- Banks. Two of the seven big banks publish a fraud page we can read;
  // Attijariwafa, CIH, Société Générale and the Banque Populaire group site
  // either refuse a plain fetch or do not resolve.
  {
    id: 'albarid',
    name: 'Al Barid Bank',
    kind: 'bank',
    type: 'html_links',
    url: 'https://www.albaridbank.ma/fr/newsroom/actualites',
    link_prefix: '/fr/newsroom/actualites/',
    moroccan: true,
    max_items: 10,
    checked: '2026-12-23',
  },
  {
    id: 'cdm',
    name: 'Crédit du Maroc',
    kind: 'bank',
    type: 'html_page',
    url: 'https://www.creditdumaroc.ma/particulier/sensibilisation-fraude',
    moroccan: true,
    max_items: 1,
    checked: '2026-12-23',
    note: 'Standing fraud-awareness page; it changes rarely, so it yields once and then dedupes.',
  },

  // --- Public Telegram channels, read through the t.me/s/ web preview, which
  // is what any browser without an account sees. Never a private group, never
  // a client session. These are noisy and they republish other people's phone
  // numbers, so the extractor scrubs contact details out of everything they
  // give us.
  //
  // One channel only, and on purpose. Two others were tried on 2026-12-23 and
  // dropped: @kashfalnsb had not posted since December 2025, and
  // @SCAMandFRAUDalert is a global English spam-watch channel whose posts are
  // about other channels rather than about a technique someone in Morocco is
  // meeting. A source that only ever produces rejections still costs a request
  // and a line in the run log every day.
  {
    id: 'tg_nsaben7',
    name: 'Telegram — نصابين وقفاصين',
    kind: 'telegram',
    type: 'telegram',
    url: 'https://t.me/s/nsaben7',
    moroccan: true,
    max_items: 20,
    checked: '2026-12-23',
    note: 'Last posts seen were 22/10/2026; quiet channels stay listed so a revival shows up.',
  },
];

export const SOURCE_IDS = SOURCES.map((s) => s.id);
