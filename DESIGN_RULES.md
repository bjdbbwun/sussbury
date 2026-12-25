# Design rules

The rules Yassin set for Sussbury's interface. Each one is a line he said, and
each one holds until he changes it. A change that breaks a rule is a bug, not a
preference: fix the code, not the rule.

`npm test` enforces the machine-checkable ones (`tests/design-rules.test.ts`,
`tests/no-darija.test.ts`). The rest are checked in review.

| # | Rule | Source |
|---|------|--------|
| 1 | The device's own font, nothing downloaded: no `@font-face`, no `.woff/.woff2/.ttf/.otf`, no Google Fonts. One stack for Latin and Arabic: `-apple-system, 'Segoe UI', 'Noto Sans Arabic', 'Noto Sans', system-ui, Roboto, Tahoma, sans-serif`. | 18 Dec 2026: «bring Arabic back with normal fonts» (IBM Plex Sans Arabic removed). 20 Dec: «الخط بحال فالشات». 23 Dec 10:43: «والخط علاش رجعتي لقديم خليه خط عادي بحالي هنا فالشاط». |
| 2 | No `font-weight` above 600 anywhere. 400/500/600 only. | 23 Dec 2026: «بلا `font-weight: 800`… عادي (400/500/600 كحد أقصى)». |
| 3 | No oversized headings. A number may be the largest thing on a screen, but a heading stays quiet: 30px is the ceiling. | 23 Dec 2026: «ومتكبرش الخط بزاف» / «بلا أحجام ضخمة فالعناوين». |
| 4 | The logo and its halo are green, `#3DDC97`, in both themes. | 23 Dec 2026 09:22: «لوغو خليه خضر». |
| 4a | The whole mark is green, in both themes, with no exception: `#0E7A52` in the light theme (a white ground needs the darker green to stay readable) and `#3DDC97` in the dark one. The shield keeps its shape. The dark mark's letter is green too, even where it sits against the green stripe: Yassin saw both versions and chose this one. | 23 Dec 2026 12:19: «ديك S الكبيرة اللي فلوغو خليها خضراء», then 12:22 after seeing the two cuts: «صافي خليه خضر كامل كيما هادا». |
| 4b | The green mark is on every door into the app: sign-in, sign-up, forgot-password and reset, top-right. The auth pages sit on their own dark gradient, so they carry the light-cut mark; the theme-aware pages pick the cut that stays visible. | 23 Dec 2026 10:50: «متنساش اللوغو فواجهة تسجيل الدخول». |
| 5 | Dark is the default theme when the device has no stored choice, and a default is never written to storage as if the person had chosen it. | 23 Dec 2026 09:15: «دير الداكن هو الافتراضي دابا». |
| 6 | Arabic is Modern Standard Arabic (فصحى) in every user-facing string. No Darija, anywhere, including error copy and the engine's messages. | 19 Dec 2026: «حيد الداريجة من التطبيق… خلي غير العربية». 22 Dec: «متعاودش تهدر على داريجة حيت لغيناها من النظام كامل». |
| 7 | No English text on an Arabic screen. Every user-facing string comes from the copy table for the current language; a per-language map keyed by `'ar'` when `Language` is `'Arabic'` silently falls back to English. | 23 Dec 2026: the «Check your email» block that rendered in English over an Arabic page. |
| 8 | A number comes before the noun it counts, with Arabic agreement: «84 فحصاً», «21 فحصًا», «فحص واحد», «فحصين». Never «فحصاً 84», never «h ago 21». | 23 Dec 2026 09:20: «h ago 21» and «فحصاً 70» in an Arabic UI. |
| 9 | Green means safe, and green is the action colour, in both themes. It is not decoration, and there is no blue in the palette: every `--accent*` token is green, the light theme uses `#0E7A52` so a white label on it measures 5.35:1, and no blue hex lives in `src/`. | 21–22 Dec 2026 verdict rule: green only when a rule proves it. 23 Dec 10:52: «الزر الأزرق فالوضع الفاتح: ديرو أخضر». |
| 10 | The verdict word comes from the presentation layer (`cardStateFor` / `verdictMeta` / `i18n/copy.ts`, `verdict-words.ts`). Consume it; never restyle or re-word it on one screen. One truth, one wording, everywhere. | Standing rule, repeated through the December 2026 review. |
| 11 | No invented data: no fake scores, counts, testimonials or trust claims. Empty states stay empty; a sample is labelled as an example. Never claim the app is «محمي بالكامل». | 20 Dec 2026: fake "TRUSTED BY THOUSANDS" removed from the login page. |
| 12 | No dead controls. Every shipped button, chip and chevron does its real work; a control that has nothing behind it is removed or reported as a gap. | Standing rule from the December 2026 screen review. |
| 13 | What to do next follows the verdict kind the server recorded. One screen never keeps a second opinion about the same check. | 22 Dec 2026 result-screen review. |
| 14 | Terms and privacy stay «قيد الإعداد» until Yassin supplies the text. Nobody writes legal copy for him. | 22–23 Dec 2026, repeated with every deploy. |
| 15 | Screenshots are evidence: real app output, one file per screen, 390×844, Arabic, never a collage, and never a screen that is not finished. | Standing rule from the December 2026 reviews. |

## Deploy

- The gate that stops a push from deploying is the Vercel project setting
  `commandForIgnoringBuildStep`, not a file in this repo:
  `if git log -1 --pretty=%B | grep -q "\[deploy\]"; then exit 1; else exit 0; fi`.
  A push builds only when the commit message asks for it. The build log of a
  skipped deployment says so in one line: «The deployment was canceled because
  the Ignored Build Step command returned exit code 0.»
- An API deployment needs the gate cleared for the few seconds the request takes,
  and restored straight after. Anyone who clears it must put it back, because a
  push that lands while it is cleared builds and ships.
- Nothing is deployed to production without Yassin asking for it in that turn.
- An empty commit with `[deploy]` is not enough: Vercel creates no deployment
  for a commit whose tree is unchanged, so a deploy request needs a real change
  in the same commit (23 Dec 2026, learned the hard way).

## Before you push

- `npm test` must be green. The design tests fail the build on purpose.
- `npx tsc --noEmit` must be clean.
- If the change touches a screen, take the screenshot and look at it.
- If a rule above gets in the way of a good idea, the rule wins until Yassin says otherwise.
