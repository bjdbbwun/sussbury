# The model layer behind the rules

The rules in `src/lib/message-check.ts` decide on their own and always win. This
layer exists for the one case they cannot decide: a message that matches nothing
and therefore used to come back "safe" because nobody had looked at it.

The provider is Cloudflare Workers AI. It was chosen because it is the only one
that works today with no card, renews a real allowance every day, and does not
train on what it is sent. The research behind that, with prices and policy links,
was done on 19 December 2026.

The app's Arabic is Modern Standard Arabic, not Darija, in every state including this one.

## The three rules that shape everything

1. **The model is asked only when the rules did not decide.** A finding of medium
   or worse, or a dangerous link inside the message, is a decision and the model
   is not consulted. `shouldAskModel` in `ai-judge.ts` is the only place this is
   decided.
2. **The model can raise a verdict and never lower it.** A "safe" from the model
   never clears a rules finding.
3. **The model never shrugs into a green card.** Low confidence, an unreadable
   answer, a timeout, or a spent daily budget all end as `unknown`, which the app
   shows as "لم نتمكن من التأكد" with advice to be careful.

## What the model returns

Strict JSON, temperature 0, `max_tokens` 300, thinking off.

```json
{ "verdict": "safe | suspicious | dangerous | unknown",
  "reason_code": "fake_login | fake_delivery | fake_bank | prize_scam | job_scam | romance_scam | investment_scam | impersonation | payment_request | credential_request | shortened_link | unreachable | no_signal",
  "confidence": 0,
  "evidence": ["short factual phrase"] }
```

The model's prose is never shown to anyone. The reason code is mapped onto the
`MSG_*` codes the app already has sentences for, in six languages, and `AI_READ`
says in the person's language that a model read the message the rules did not
recognise.

Thinking off is not optional. Measured on 19 December 2026 with thinking on, one
message took 13.2 s and 685 tokens of reasoning, and a harmless message spent its
whole budget thinking and returned no JSON at all. With
`chat_template_kwargs: { enable_thinking: false }` the same checks took 1.7 s and
about 70 tokens.

## Thresholds

| Model says | Confidence | Card says |
| --- | --- | --- |
| dangerous | 85 or more | خطر |
| suspicious | 70 or more | مشبوه |
| safe, with `no_signal` | 85 or more | **لا علامات خطر**, green, never the word ما لقيناش شي حاجة |
| anything else | any | لم نتمكن من التأكد, never green |

Green with the word **ما لقيناش شي حاجة** is a promise that something checked the
message and cleared it, and only a rule may make that promise. (The word itself
is never "سالم": a message nothing established is not a safe message.) When the rules were undecided
and the model found nothing, the card keeps the calm green treatment but says
what was actually established: no known sign of danger. The choice lives in
`src/lib/verdict-card.ts` so it can be tested without rendering, and
`tests/ai-judge-privacy.test.ts` asserts that a confident model "safe" never
produces the word ما لقيناش شي حاجة, and that a timeout, a spent budget, an unreadable answer
or a missing configuration never produce green at all.

A verdict and a reason that cannot both be true is refused rather than repaired.
The model returned `safe` with `unreachable` on a harmless family message, so the
pair is validated in `parseJudgement`.

## Budget and cache

- Cache: `ai_judge_cache`, keyed by prompt version, model and a hash of the
  normalised message. A hit costs nothing and skips the budget. There is no
  expiry job, and this document used to claim thirty days: that was a promise
  the code did not keep. The row holds no message text, so what is left to
  expire is housekeeping, not personal data. The key is a 32-bit FNV-1a lookup
  hash of the normalised message: not the text, not reversible in practice, but
  a weak identifier rather than a security boundary. A peppered HMAC would make
  it opaque; that is a change to make deliberately, not by accident.
- What the cache holds is four fields: verdict, reason code, confidence, model.
  Not the reply, and not the evidence phrases in it, which quote the message
  back. Cloudflare's non-retention promise covers Cloudflare, not a table of
  ours. `tests/ai-judge-privacy.test.ts` runs a message full of dummy sensitive
  values through the whole path and asserts none of it reaches the row.
- History: a message scan writes a `scan_history` row with the verdict, the
  time, the source, the signal codes and a neutral label (رسالة), never the
  text. It used to write the first 200 characters, which for a short message is
  the whole message; `message-history.ts` owns the row now, and
  `tests/privacy-notice.test.ts` runs a synthetic message carrying a dummy code
  and a dummy card number through the row builder and asserts none of it lands.
  A URL keeps its URL: the address is what the person checked.
- The notice above the message field says all of it, in six languages: the text
  goes to an external service when the rules cannot tell, the text is not saved,
  and codes or card numbers should not be pasted. `tests/privacy-notice.test.ts`
  fails if any language stops saying one of the three, or starts promising that
  only the verdict is kept.
- Budget: `ai_judge_usage`, one row per UTC day and scope, incremented by
  `ai_judge_take` in a single statement so two serverless instances cannot both
  take the last unit.
- Caps: 500 calls a day across the app, 20 per account. Both are environment
  variables.
- At the cap the card says the deeper read is used up and will run tomorrow. It
  does not fail, and it does not turn green.

## Measured cost, 19 December 2026

`@cf/google/gemma-4-26b-a4b-it`, the default, through the real API:

| Message | Verdict | Confidence | Latency | Output tokens | Neurons |
| --- | --- | --- | --- | --- | --- |
| Darija bank scam, `.xyz` link | dangerous | 100 | 1.66 s | 70 | 4.09 |
| Darija, family lunch, no link | safe | 100 | 1.80 s | 71 | 3.96 |
| Darija prize, asks for card number | dangerous | 100 | 1.89 s | 79 | 4.25 |
| French delivery fee | dangerous | 100 | 1.66 s | 70 | 4.00 |
| MSA account suspended | dangerous | 100 | 1.84 s | 78 | 4.24 |

At about 4.1 Neurons a message: 1,000 messages a day is $0.045 a day, about
$1.35 a month. The free 10,000 Neurons a day cover about 2,400 messages. Past
that, Workers Paid is $5 a month and $0.011 per 1,000 Neurons.

The retry model is `@cf/openai/gpt-oss-20b` with `reasoning: { effort: low }` and
`max_tokens` 900: 1.14 s and 9.2 Neurons on the same scam message, and it answers
in bare JSON rather than a fenced block.

## When the layer is off

If `CLOUDFLARE_ACCOUNT_ID` or `CLOUDFLARE_AI_TOKEN` is missing, the layer does
nothing, the rules answer alone, and the server logs it as a configuration
mistake. That is deliberate: a missing variable should not turn every message in
the app into "we could not be sure". The safe direction for a message the rules
do not recognise is still `unknown`, and that is what happens as soon as both
variables are set.
