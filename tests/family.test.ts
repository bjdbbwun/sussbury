// The relationship graph for hosts, on plain inputs.
//
// Two things matter here and a wrong answer on either is a lie told to a person:
// a shared registration is a campaign only when a feed says so, and a shared
// hosting parent is never a campaign.

import test from 'node:test';
import assert from 'node:assert/strict';
import { findHostFamily, isSharedHosting, registrableParent, SHARED_HOSTING } from '../src/lib/family.ts';
import { AUTHORITATIVE_EVIDENCE, decide } from '../src/lib/block/block-decision.ts';

function stubSupabase(rows: Array<{ source: string; entry: string }>, fail = false) {
  // The filters are applied for real: the size a family reports comes from a
  // count of the same filter, and a stub that ignores it would let a wrong size
  // pass the test.
  let pattern = '';
  let source = '';
  const matched = () =>
    rows.filter((row) => (!pattern || row.entry.endsWith(pattern.slice(1))) && (!source || row.source === source));
  const chain = {
    select: () => chain,
    like: (_column: string, value: string) => {
      pattern = value;
      return chain;
    },
    eq: (_column: string, value: string) => {
      source = value;
      return chain;
    },
    limit: () => chain,
    then: (resolve: (value: unknown) => unknown) => {
      if (fail) return resolve({ data: null, count: null, error: { message: 'boom' } });
      const found = matched();
      return resolve({ data: found, count: found.length, error: null });
    },
  };
  return { from: () => chain } as never;
}

test('the registration is the last two labels', () => {
  assert.equal(registrableParent('0-ilxrc-w285.p9bckp.sbs'), 'p9bckp.sbs');
  assert.equal(registrableParent('https://A.B.Example.CO.UK/path'), 'co.uk');
  assert.equal(registrableParent('example.com'), 'example.com');
  assert.equal(registrableParent('localhost'), null);
  assert.equal(registrableParent(''), null);
});

test('shared hosting is never a campaign, and every entry says why', () => {
  assert.equal(isSharedHosting('amazonaws.com'), true);
  assert.equal(isSharedHosting('vercel.app'), true);
  assert.equal(isSharedHosting('p9bckp.sbs'), false);
  for (const row of SHARED_HOSTING) {
    assert.ok(row.why.trim().length > 10, `${row.suffix} has no reason written down`);
  }
});

test('a family is the hosts one feed lists under one registration', async () => {
  const family = await findHostFamily(
    stubSupabase([
      { source: 'cert_polska', entry: '0-ilxrc-w285.p9bckp.sbs' },
      { source: 'cert_polska', entry: '0011x-yu8n.p9bckp.sbs' },
      { source: 'cert_polska', entry: '0l11x-motu4.p9bckp.sbs' },
      { source: 'cert_polska', entry: 'unrelated.example' },
    ]),
    '0-ilxrc-w285.p9bckp.sbs',
  );
  assert.equal(family?.parent, 'p9bckp.sbs');
  assert.equal(family?.source, 'cert_polska');
  assert.equal(family?.size, 3);
  assert.deepEqual(family?.others, ['0011x-yu8n.p9bckp.sbs', '0l11x-motu4.p9bckp.sbs']);
});

test('a host on shared hosting has no family, whatever the feed says', async () => {
  const family = await findHostFamily(
    stubSupabase([
      { source: 'cert_polska', entry: 'a.vercel.app' },
      { source: 'cert_polska', entry: 'b.vercel.app' },
    ]),
    'a.vercel.app',
  );
  assert.equal(family, null);
});

test('one listing is not a family, and a failed lookup is not one either', async () => {
  assert.equal(
    await findHostFamily(stubSupabase([{ source: 'cert_polska', entry: 'only.p9bckp.sbs' }]), 'only.p9bckp.sbs'),
    null,
  );
  assert.equal(
    await findHostFamily(stubSupabase([{ source: 'cert_polska', entry: 'x.p9bckp.sbs' }], true), 'x.p9bckp.sbs'),
    null,
  );
});

// The regression the family must never cause: belonging to a campaign is not a
// verdict, and a host nothing authoritative listed is never blocked for it.
test('family membership alone never blocks a host', () => {
  assert.equal(AUTHORITATIVE_EVIDENCE.includes('campaign_network' as never), false);
  const decision = decide({
    score: 40,
    signalsUsed: 2,
    evidence: [],
    signals: { network: 1, domainAge: 1 },
  });
  assert.equal(decision.autoBlock, false);
  assert.notEqual(decision.band, 'block');
});
