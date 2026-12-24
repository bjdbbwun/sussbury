// ---------------------------------------------------------------------------
// A wallet address is a wallet address, whatever box it was pasted into.
//
// The rule that started this: a BTC address scanned from the live site came back
// labelled «رسالة». The web check has one field, the client sent the content as a
// message, and the engine took its word for it. The address shapes were already
// known; what was missing was asking them before the type was accepted.
//
// Every chain the card names is pinned here, one test each, because a shape that
// silently stops matching is a wallet that silently becomes a message again.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { chainsMatching, walletAddressIn } from '../src/lib/wallet.ts';
import { isKindWord } from '../src/components/shell/copy.ts';
import { recordedContentType } from '../scan-history.ts';

const ADDRESSES: Array<{ chain: string; address: string; note: string }> = [
  {
    chain: 'bitcoin',
    address: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
    note: 'bech32, the shape a modern BTC address has',
  },
  {
    chain: 'bitcoin',
    address: '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2',
    note: 'legacy, leading 1',
  },
  {
    chain: 'bitcoin',
    address: '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy',
    note: 'pay-to-script-hash, leading 3',
  },
  {
    chain: 'ethereum',
    address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
    note: 'ETH, and BSC and USDT-ERC20 share the shape',
  },
  {
    chain: 'tron',
    address: 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8',
    note: 'TRON, and USDT-TRC20 shares the shape',
  },
  {
    chain: 'xrp',
    address: 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh',
    note: 'XRP, leading r',
  },
];

for (const { chain, address, note } of ADDRESSES) {
  test(`a pasted ${chain} address is a wallet check (${note})`, () => {
    const hit = walletAddressIn(address);
    assert.ok(hit, `${address} was not recognised as a wallet address`);
    assert.equal(hit.address, address);
    // The type the row and the reply both take, through the one function.
    assert.equal(recordedContentType('wallet', false), 'crypto_wallet');
    // One chain, named. Solana's loose shape fits every TRON, XRP and legacy BTC
    // address too, so it may not turn a known address into an ambiguous one.
    assert.deepEqual(chainsMatching(address), [chain], `${address} matched more than one chain`);
  });
}

test('an address inside a message makes the check a wallet check', () => {
  const hit = walletAddressIn('send 0.5 BTC to bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq before midnight');
  assert.ok(hit);
  assert.equal(hit.chain, 'bitcoin');
});

test('a link that carries an address stays a link: the page is what opens', () => {
  assert.equal(walletAddressIn('https://blockchain.com/btc/address/bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq'), null);
  assert.equal(walletAddressIn('http://0x742d35Cc6634C0532925a3b844Bc454e4438f44e.example.com'), null);
  assert.equal(walletAddressIn('www.example.com/0x742d35Cc6634C0532925a3b844Bc454e4438f44e'), null);
});

test('ordinary text is still a message', () => {
  assert.equal(walletAddressIn('your account is blocked, click here to restore it'), null);
  assert.equal(walletAddressIn(''), null);
  assert.equal(walletAddressIn('https://cih-bank.com'), null);
});

test('the analyze path asks the shape before it trusts the client type', () => {
  const appSource = readFileSync(fileURLToPath(new URL('../app.ts', import.meta.url)), 'utf8');
  assert.ok(appSource.includes('walletAddressIn(submitted)'), 'the route does not look for an address in the content');
  assert.match(appSource, /const isWalletCheck = typedAsWallet \|\| walletInText !== null/);
  // The branch that judges a wallet is the one the flag opens, not the client's
  // type alone: a message containing an address takes the wallet path.
  assert.match(appSource, /if \(isWalletCheck\) \{/);
  assert.equal(appSource.includes('if (contentType === "wallet") {'), false);
});

test('a type word is not a preview, in any of the six languages', () => {
  for (const word of ['رسالة', 'صورة', 'رابط', 'محفظة', 'Message', 'Picture', 'Bild', 'Bericht', 'Afbeelding', 'Portefeuille', 'Cartera', 'Imagen']) {
    assert.equal(isKindWord(word), true, `${word} was read as a preview`);
  }
  assert.equal(isKindWord('cih-bank.com'), false);
  assert.equal(isKindWord(''), false);
});

test('the history row hides a preview that is only a type word', () => {
  const screen = readFileSync(
    fileURLToPath(new URL('../src/components/shell/HistoryScreen.tsx', import.meta.url)),
    'utf8',
  );
  // The title is the identity of what was checked, never a sentence about it:
  // a label-only preview stays the neutral word, and the reason is not promoted
  // into the title to fill the space.
  assert.match(screen, /const mainText = isHost \? previewText : previewText && !isKindWord\(previewText\) \? previewText : kindText/);
  assert.equal(/const mainText = .*reasonText/.test(screen), false, 'the reason is back in the title');
});

test('a picture row carries no preview word at all', () => {
  const source = readFileSync(fileURLToPath(new URL('../scan-history.ts', import.meta.url)), 'utf8');
  // A picture has no preview. A message names the host it pointed at, and the
  // neutral label only when it pointed at nothing - never its own words.
  assert.match(source, /content_preview: fromPicture \? '' : previewHost\(input\.link\) \|\| messageHistoryLabel\(input\.language\)/);
});
