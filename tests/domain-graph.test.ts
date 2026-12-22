// ---------------------------------------------------------------------------
// The relationship graph, against domains that exist.
//
// Every fact below was read from the live record on 22 December 2026: RDAP or
// the .ma WHOIS for the registrar and the creation date, DNS for the addresses
// and the nameservers, and the certificate each host served. Nothing here is
// invented, and nothing here is a template we built: the graph has to work on
// what the collector already fetches.
//
// The cases that matter are the two failure directions. A shared host must not
// become a family, and a real family the public record cannot see must be
// reported as unseen rather than guessed.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import { linkDomains, findFamily, familySignal, type DomainFacts } from '../src/lib/domain-graph.js';
import { renderReasons } from '../src/lib/reasons.js';

const REAL: Record<string, DomainFacts> = {
  bmci_ma: {
    domain: "bmci.ma",
    ip: "23.212.62.218",
    nameservers: ["ns1.bnpparibas.com", "ns2.bnpparibas.com", "ns3.domivesta.net", "ns4.domivesta.com", "ns5.bnpparibas.com"],
    registrar: "MTDS",
    createdAt: "2010-01-25T00:00:00.000Z",
    certificate: {
      fingerprint: "B6:4B:76:3A:12:50:3B:30:AD:D1:05:8A:E8:E5:D8:10:89:41:87:B4:78:F5:D3:86:2C:6B:85:16:4D:B9:E9:C3",
      sans: ["em-tpc-prd.bnpparibas.com", "mydigibank.bnpparibas.dz", "mbank.bnpparibas.ma", "www.bmci.ma", "apps.bmci.bnpparibas.ma", "www.mbank.bnpparibas.ma", "www.bmciconnect.ma", "bmci.ma", "www.espaceclient-creditconso.bmci.ma", "www.mydigibank.bnpparibas.dz", "bmciconnect.ma", "www.apps.bmci.bnpparibas.ma"],
      issuer: "DigiCert Inc",
      notBefore: "2026-09-30T00:00:00.000Z",
    },
  },
  bmciconnect_ma: {
    domain: "bmciconnect.ma",
    ip: "23.212.62.239",
    nameservers: ["ns1.bnpparibas.com", "ns2.bnpparibas.com", "ns3.domivesta.net", "ns4.domivesta.com", "ns5.bnpparibas.com"],
    registrar: "MTDS",
    createdAt: "2020-07-17T11:55:47.000Z",
    certificate: {
      fingerprint: "B6:4B:76:3A:12:50:3B:30:AD:D1:05:8A:E8:E5:D8:10:89:41:87:B4:78:F5:D3:86:2C:6B:85:16:4D:B9:E9:C3",
      sans: ["em-tpc-prd.bnpparibas.com", "mydigibank.bnpparibas.dz", "mbank.bnpparibas.ma", "www.bmci.ma", "apps.bmci.bnpparibas.ma", "www.mbank.bnpparibas.ma", "www.bmciconnect.ma", "bmci.ma", "www.espaceclient-creditconso.bmci.ma", "www.mydigibank.bnpparibas.dz", "bmciconnect.ma", "www.apps.bmci.bnpparibas.ma"],
      issuer: "DigiCert Inc",
      notBefore: "2026-09-30T00:00:00.000Z",
    },
  },
  mbank_bnpparibas_ma: {
    domain: "mbank.bnpparibas.ma",
    ip: "23.212.62.239",
    nameservers: [],
    registrar: null,
    createdAt: null,
    certificate: {
      fingerprint: "B6:4B:76:3A:12:50:3B:30:AD:D1:05:8A:E8:E5:D8:10:89:41:87:B4:78:F5:D3:86:2C:6B:85:16:4D:B9:E9:C3",
      sans: ["em-tpc-prd.bnpparibas.com", "mydigibank.bnpparibas.dz", "mbank.bnpparibas.ma", "www.bmci.ma", "apps.bmci.bnpparibas.ma", "www.mbank.bnpparibas.ma", "www.bmciconnect.ma", "bmci.ma", "www.espaceclient-creditconso.bmci.ma", "www.mydigibank.bnpparibas.dz", "bmciconnect.ma", "www.apps.bmci.bnpparibas.ma"],
      issuer: "DigiCert Inc",
      notBefore: "2026-09-30T00:00:00.000Z",
    },
  },
  bankofafrica_ma: {
    domain: "bankofafrica.ma",
    ip: "197.230.38.195",
    nameservers: ["jupiter.bankofafrica.ma", "venis.bankofafrica.ma"],
    registrar: "MTDS",
    createdAt: "2019-04-05T09:00:47.000Z",
    certificate: {
      fingerprint: "5B:99:6D:35:2C:26:E4:D9:B2:18:9A:43:2D:06:D7:D3:2E:AD:2C:CC:C3:A2:73:6F:0F:CA:B2:BC:A7:2B:CE:20",
      sans: ["www.bankofafrica.ma", "bankofafrica.ma", "www.bmcebank.co.ma", "bmcebank.co.ma", "www.bankofafrica.group", "bankofafrica.group"],
      issuer: "DigiCert Inc",
      notBefore: "2026-06-19T00:00:00.000Z",
    },
  },
  bmcedirect_ma: {
    domain: "bmcedirect.ma",
    ip: "212.217.29.163",
    nameservers: ["jupiter.bmcedirect.ma", "venis.bmcedirect.ma"],
    registrar: "MTDS",
    createdAt: "2011-02-23T00:00:00.000Z",
    certificate: {
      fingerprint: "80:EC:39:FA:18:E9:B2:5F:CA:E0:28:B0:10:AE:8D:22:93:8F:D0:90:2C:0A:54:FC:1B:0D:6D:A5:74:1C:09:AC",
      sans: ["www.bmcedirect.ma", "bmcedirect.ma"],
      issuer: "DigiCert Inc",
      notBefore: "2026-11-16T00:00:00.000Z",
    },
  },
  creditdumaroc_ma: {
    domain: "creditdumaroc.ma",
    ip: "81.192.159.245",
    nameservers: ["dns.cdm.co.ma", "dns2.cdm.co.ma", "dns3.cdm.co.ma"],
    registrar: "ITISSALAT AL-MAGHRIB",
    createdAt: "2017-09-08T09:22:32.000Z",
    certificate: {
      fingerprint: "BE:DE:21:A1:C1:DB:2C:32:CB:74:86:47:B4:81:FB:5E:4B:01:89:C6:AF:E3:44:90:C7:9D:CB:52:67:00:6A:F1",
      sans: ["*.creditdumaroc.ma", "creditdumaroc.ma"],
      issuer: "DigiCert Inc",
      notBefore: "2026-01-21T00:00:00.000Z",
    },
  },
  mycdm_ma: {
    domain: "mycdm.ma",
    ip: null,
    nameservers: ["dns.cdm.co.ma.mycdm.ma"],
    registrar: "ITISSALAT AL-MAGHRIB",
    createdAt: "2021-12-15T14:03:14.000Z",
    certificate: {
      fingerprint: null,
      sans: [],
      issuer: null,
      notBefore: null,
    },
  },
  cashplus_ma: {
    domain: "cashplus.ma",
    ip: "75.2.70.75",
    nameservers: ["ns1.geniousdns.com", "ns2.geniousdns.com", "ns3.geniousdns.com", "ns4.geniousdns.com"],
    registrar: "GENIOUS COMMUNICATIONS",
    createdAt: "2011-01-06T00:00:00.000Z",
    certificate: {
      fingerprint: "10:5E:5B:6B:7F:41:80:68:DD:FD:DD:49:BD:E4:A9:A3:8E:17:2F:4D:2E:38:1E:60:73:B9:C7:7D:4F:37:73:DE",
      sans: ["cashplus.ma"],
      issuer: "Let's Encrypt",
      notBefore: "2026-10-25T17:13:48.000Z",
    },
  },
  attijariwafabank_com: {
    domain: "attijariwafabank.com",
    ip: "104.18.19.124",
    nameservers: ["ada.ns.cloudflare.com", "jerry.ns.cloudflare.com"],
    registrar: "CSC Corporate Domains, Inc.",
    createdAt: "2004-01-09T20:22:41.000Z",
    certificate: {
      fingerprint: "08:FB:94:95:FB:A9:75:D0:7B:04:E0:9C:6A:37:46:52:F3:C6:85:78:51:69:D0:DB:3C:D2:19:E5:62:6B:F8:BF",
      sans: ["attijariwafabank.com", "*.attijariwafabank.com"],
      issuer: "Google Trust Services",
      notBefore: "2026-11-21T20:29:10.000Z",
    },
  },
  attijariwafa_com: {
    domain: "attijariwafa.com",
    ip: "194.204.196.34",
    nameservers: ["ada.ns.cloudflare.com", "jerry.ns.cloudflare.com"],
    registrar: "CSC Corporate Domains, Inc.",
    createdAt: "2004-01-09T20:29:21.000Z",
    certificate: {
      fingerprint: null,
      sans: [],
      issuer: null,
      notBefore: null,
    },
  },
  example_com: {
    domain: "example.com",
    ip: "172.66.147.243",
    nameservers: ["elliott.ns.cloudflare.com", "hera.ns.cloudflare.com"],
    registrar: "RESERVED-Internet Assigned Numbers Authority",
    createdAt: "1995-08-14T04:00:00.000Z",
    certificate: {
      fingerprint: "56:98:69:96:43:6E:5E:FD:8E:93:55:47:9C:92:C9:7A:C3:A5:C1:D2:56:99:78:32:39:67:4C:B4:4D:0C:52:20",
      sans: ["example.com", "*.example.com"],
      issuer: "SSL Corporation",
      notBefore: "2026-11-24T23:48:34.000Z",
    },
  },
  wikipedia_org: {
    domain: "wikipedia.org",
    ip: "198.35.26.224",
    nameservers: ["ns0.wikimedia.org", "ns1.wikimedia.org", "ns2.wikimedia.org"],
    registrar: null,
    createdAt: null,
    certificate: {
      fingerprint: "2E:A2:B6:29:B1:11:AB:2D:0D:B4:27:18:BA:2D:76:04:EE:0B:5D:AA:F8:20:75:0C:B5:C3:75:82:8C:F5:68:E1",
      sans: ["*.m.mediawiki.org", "*.m.wikibooks.org", "*.m.wikidata.org", "*.m.wikimedia.org", "*.m.wikinews.org", "*.m.wikipedia.org", "*.m.wikiquote.org", "*.m.wikisource.org", "*.m.wikiversity.org", "*.m.wikivoyage.org", "*.m.wiktionary.org", "*.mediawiki.org", "*.planet.wikimedia.org", "*.wikibooks.org", "*.wikidata.org", "*.wikifunctions.org", "*.wikimedia.org", "*.wikimediafoundation.org", "*.wikinews.org", "*.wikipedia.org", "*.wikiquote.org", "*.wikisource.org", "*.wikiversity.org", "*.wikivoyage.org", "*.wiktionary.org", "*.wmfusercontent.org", "mediawiki.org", "w.wiki", "wikibooks.org", "wikidata.org", "wikifunctions.org", "wikimedia.org", "wikimediafoundation.org", "wikinews.org", "wikipedia.org", "wikiquote.org", "wikisource.org", "wikiversity.org", "wikivoyage.org", "wiktionary.org", "wmfusercontent.org"],
      issuer: "Let's Encrypt",
      notBefore: "2026-12-03T18:11:16.000Z",
    },
  },
};

const dom = (name: string): DomainFacts => {
  const facts = REAL[name.replace(/\./g, '_').replace(/-/g, '_')];
  assert.ok(facts, `no captured facts for ${name}`);
  return facts;
};

test('the BMCI family is one family: certificate, nameservers, registrar and subnet', () => {
  const link = linkDomains(dom('bmci.ma'), dom('bmciconnect.ma'));
  assert.equal(link.verdict, 'same-family');
  const features = link.reasons.map((reason) => reason.feature);
  assert.ok(features.includes('certificate'), 'the same certificate is what ties them');
  assert.ok(features.includes('nameservers'));
  // The card shows the first bytes of the fingerprint, enough to compare by eye.
  const detail = link.reasons.find((reason) => reason.feature === 'certificate')?.detail ?? '';
  assert.ok(
    'B6:4B:76:3A:12:50:3B:30:AD:D1:05:8A:E8:E5:D8:10:89:41:87:B4:78:F5:D3:86:2C:6B:85:16:4D:B9:E9:C3'.startsWith(detail),
    detail,
  );
});

test('a certificate on its own is enough, because one entity holds it', () => {
  // mbank.bnpparibas.ma answers with no nameservers and has no RDAP record under
  // .ma, so the certificate is the only fact it shares. It is enough.
  const link = linkDomains(dom('bmci.ma'), dom('mbank.bnpparibas.ma'));
  assert.equal(link.verdict, 'same-family');
  assert.deepEqual(link.reasons.map((reason) => reason.feature).sort(), ['certificate', 'sameSubnet']);
});

test('the family of bmci.ma is found from the seed, strongest first', () => {
  const family = findFamily(dom('bmci.ma'), Object.values(REAL));
  assert.deepEqual(family.map((link) => link.b), ['bmciconnect.ma', 'mbank.bnpparibas.ma']);
  assert.ok(family.every((link) => link.verdict === 'same-family'));
  assert.ok(family.every((link) => link.a === 'bmci.ma'));
});

test('Attijariwafa: two domains of one bank stay related, not a family', () => {
  // Same corporate registrar, the same Cloudflare pair, and 7 minutes apart on
  // the same night in 2004. attijariwafa.com serves no certificate, so there is
  // no fact here that an unrelated pair could not share. Related is the honest
  // ceiling and the engine says so.
  const link = linkDomains(dom('attijariwafabank.com'), dom('attijariwafa.com'));
  assert.equal(link.verdict, 'related');
  assert.ok(link.score < 50);
  assert.equal(familySignal(link)?.severity, 'medium');
});

test('unrelated sites produce nothing at all', () => {
  const pairs: Array<[string, string]> = [
    ['example.com', 'wikipedia.org'],
    ['cashplus.ma', 'creditdumaroc.ma'],
    ['attijariwafabank.com', 'bmci.ma'],
    ['cashplus.ma', 'bankofafrica.ma'],
  ];
  for (const [a, b] of pairs) {
    const link = linkDomains(dom(a), dom(b));
    assert.equal(link.verdict, 'none', `${a} x ${b} scored ${link.score}`);
    assert.equal(familySignal(link), null);
  }
});

test('a shared host is not a family: address and common registrar are counted for little', () => {
  // Two sites on one hosting company: the same /24, the same provider's
  // nameservers, the same reseller registrar. This is what half the web looks
  // like, and none of it is evidence of one owner.
  const left: DomainFacts = {
    domain: 'shop-a.example',
    ip: '198.51.100.20',
    nameservers: ['ns1.hosting.example', 'ns2.hosting.example'],
    registrar: 'GoDaddy.com, LLC',
    createdAt: '2021-03-04T00:00:00.000Z',
    certificate: { fingerprint: 'AA:01', sans: ['shop-a.example'] },
  };
  const right: DomainFacts = {
    domain: 'shop-b.example',
    ip: '198.51.100.77',
    nameservers: ['ns1.hosting.example', 'ns2.hosting.example'],
    registrar: 'GoDaddy.com, LLC',
    createdAt: '2023-11-19T00:00:00.000Z',
    certificate: { fingerprint: 'BB:02', sans: ['shop-b.example'] },
  };
  const link = linkDomains(left, right);
  assert.equal(link.verdict, 'none', `scored ${link.score}: ${JSON.stringify(link.reasons)}`);
  assert.equal(familySignal(link), null);
});

test('the real limits, on real domains: what the graph cannot see', () => {
  // BMCE group runs bankofafrica.ma and bmcedirect.ma. The public record shows
  // one shared fact, the .ma registry itself, and two different certificates.
  // The graph must not invent the link, and this test pins that down so nobody
  // later "fixes" it by loosening the weights.
  assert.equal(linkDomains(dom('bankofafrica.ma'), dom('bmcedirect.ma')).verdict, 'none');

  // mycdm.ma has no address, no certificate, and a registrar the whole country
  // shares. A domain like this is invisible to the graph, and the card has to
  // say "no known structure" rather than "safe".
  const blind = linkDomains(dom('mycdm.ma'), dom('creditdumaroc.ma'));
  assert.equal(blind.verdict, 'none');
  assert.equal(familySignal(blind), null);
});

test('the graph adds a signal and never takes one away', () => {
  const family = familySignal(linkDomains(dom('bmci.ma'), dom('bmciconnect.ma')));
  assert.equal(family?.code, 'GRAPH_SHARED_FAMILY');
  assert.equal(family?.severity, 'high');
  assert.equal(family?.params.domain, 'bmciconnect.ma');
  assert.equal(family?.params.seed, 'bmci.ma');
  assert.ok(Number(family?.params.score) >= 50);

  // Whatever the graph says, the sentence is a sentence and it says which two
  // domains were tied: no code leaks to the card.
  for (const language of ['en', 'ar', 'fr', 'es', 'de', 'nl']) {
    const [sentence] = renderReasons([family!], language, 1);
    assert.ok(sentence && sentence.includes('bmciconnect.ma'), `${language}: ${sentence}`);
    assert.ok(!sentence.includes('GRAPH_'), `${language} leaked a code`);
  }
});

test('the verdict words never reach the graph: no severity above high, no safe', () => {
  const links = Object.values(REAL).flatMap((seed) => findFamily(seed, Object.values(REAL)));
  for (const link of links) {
    const signal = familySignal(link);
    assert.ok(signal === null || signal.severity === 'high' || signal.severity === 'medium');
    assert.ok(!JSON.stringify(signal).includes('safe'));
  }
});
