## What changed

<!-- One paragraph. The screen or the behaviour, not the file list. -->

## Does this change break `DESIGN_RULES.md`?

Answer every line. A «yes» needs Yassin's word for it, not a reason.

- [ ] **Font:** still the device's font, no `@font-face`, no downloaded font file, no named webfont in the stack.
- [ ] **Weight:** nothing above `600`, no oversized heading.
- [ ] **Colour:** logo still `#3DDC97`, green still means safe and action, no blue.
- [ ] **Theme:** dark still the default when nothing is stored.
- [ ] **Language:** Arabic is فصحى, no Darija; no English string on an Arabic screen.
- [ ] **Numbers:** number before the noun, with Arabic agreement.
- [ ] **Truth:** no invented figure, no dead control, verdict wording untouched.
- [ ] **Legal:** terms and privacy untouched («قيد الإعداد»).

## Checks

- [ ] `npx tsc --noEmit` clean
- [ ] `npm test` green
- [ ] Screenshot taken and looked at (Arabic, 390×844, one file per screen)

## Notes for review

<!-- Anything the reviewer should not have to discover alone: a deploy that
     needs the Vercel gate cleared, a migration that must run first, a screen
     left unfinished on purpose. -->
