// The four states exist and say the right thing, rendered as markup.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { EmptyState, ErrorState, OfflineState, SkeletonCard } from '../src/components/family-v2/States.tsx';

test('loading is a skeleton, not a spinner and not an empty page', () => {
  const html = renderToStaticMarkup(createElement(SkeletonCard, { lines: 3 }));
  assert.match(html, /data-running="true"/);
  assert.match(html, /dot-pulse/);
});

test('empty names what is missing', () => {
  const html = renderToStaticMarkup(createElement(EmptyState, { title: 'لا تنبيهات بعد', line: 'سيظهر هنا ما يصل', icon: 'group' }));
  assert.match(html, /لا تنبيهات بعد/);
  assert.match(html, /سيظهر هنا ما يصل/);
});

test('error offers one action and keeps its words', () => {
  const html = renderToStaticMarkup(createElement(ErrorState, { language: 'Arabic', line: 'تعذّر قراءة الدائرة الآن.', onRetry: () => {} }));
  assert.match(html, /تعذّر قراءة الدائرة الآن\./);
  assert.match(html, /أعد المحاولة/);
});

test('offline is its own state, not an error and not an empty result', () => {
  const html = renderToStaticMarkup(createElement(OfflineState, { language: 'Arabic' }));
  assert.match(html, /لا يوجد اتصال الآن/);
  assert.match(html, /لم يجرِ/);
});
