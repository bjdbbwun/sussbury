// The academy has to be reachable.
//
// The screen existed, was written in six languages and shipped, and nothing in
// the app could open it: the home screen declared a door for it and never drew
// the row. This test renders the real home screen and looks for the door, so a
// screen without a way in fails here instead of living on unnoticed.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { HomeScreen } from '../src/components/shell/HomeScreen.tsx';

const noop = () => {};

function render(opened: string[]): string {
  return renderToStaticMarkup(
    createElement(HomeScreen, {
      language: 'Arabic',
      words: { safe: 'سالم', suspicious: 'مشبوه', dangerous: 'خطير', unknown: 'تعذر التحقق' },
      week: { checks: 0, safe: 0, suspicious: 0, dangerous: 0 },
      lastCheck: '',
      recent: [],
      onCheck: () => opened.push('check'),
      onSeeAll: () => opened.push('seeAll'),
      onOpenFamily: () => opened.push('family'),
      onOpenReports: () => opened.push('reports'),
      onOpenAcademy: () => opened.push('academy'),
    } as never),
  );
}

test('the home screen draws a door to the academy', () => {
  const html = render([]);
  assert.match(html, /data-door="academy"/);
  assert.match(html, /الأكاديمية/);
});

test('the doors on the home screen all lead somewhere', () => {
  const html = render([]);
  const doors = [...html.matchAll(/data-door="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(doors, ['family', 'reports', 'academy']);
});
