// What the card is allowed to say, given the verdict and who decided it.
//
// Green with the word "سالم" is a promise: something checked the message and
// cleared it. Only a rule can make that promise. When the model is the only
// reason nothing was found, the card keeps the calm treatment but says what was
// actually established: no known sign of danger. The model's own confidence is
// not evidence, so it never unlocks the stronger word.
//
// This lives outside App.tsx so the rule can be tested without rendering.

export type CardTone = 'safe' | 'suspicious' | 'dangerous' | 'unknown';

/** Which word the chip shows. Each key has copy in all six languages. */
export type CardLabel = 'safe' | 'noKnownSign' | 'suspicious' | 'dangerous' | 'unknown' | 'unsure' | 'nothingSuspicious';

export interface CardState {
  tone: CardTone;
  label: CardLabel;
  /** True only for a verdict that something actually cleared. */
  green: boolean;
}

export interface CardInput {
  verdict: string;
  /** 'model' when the rules were undecided and the model's answer carried it. */
  basis?: 'rules' | 'model' | null;
  /** What the model layer did, from the response. */
  aiStatus?: 'decided' | 'undecided' | 'unavailable' | 'capped' | 'skipped' | null;
  kind?: 'url' | 'wallet' | 'message' | 'file';
}

/**
 * The one place the card's word is chosen.
 *
 * - dangerous and suspicious come from the verdict, whoever decided.
 * - safe with basis 'rules' is the green card with "سالم".
 * - safe with basis 'model' keeps the green treatment but says "no known sign",
 *   because the only evidence is a model's opinion.
 * - anything unconfirmed is neutral, and never green, whatever the model said.
 */
export function cardStateFor(input: CardInput): CardState {
  switch (input.verdict) {
    case 'dangerous':
      return { tone: 'dangerous', label: 'dangerous', green: false };
    case 'suspicious':
      return { tone: 'suspicious', label: 'suspicious', green: false };
    case 'safe':
      // A "safe" that the model produced on its own, or that arrives with the
      // model layer in any other state, is not the green word.
      if (input.basis === 'model') {
        return { tone: 'safe', label: 'noKnownSign', green: true };
      }
      if (input.basis === undefined || input.basis === null || input.basis === 'rules') {
        return { tone: 'safe', label: 'safe', green: true };
      }
      return { tone: 'safe', label: 'noKnownSign', green: true };
    default: {
      // Two different facts, two different sentences. A message the engine
      // actually read, and found nothing in, says so. A message the engine
      // could not read keeps the honest "could not confirm", because we did not
      // look and must not imply we did.
      const ran = input.aiStatus === 'decided' || input.aiStatus === 'undecided';
      return {
        tone: 'unknown',
        label: input.kind === 'message' ? (ran ? 'nothingSuspicious' : 'unsure') : 'unknown',
        green: false,
      };
    }
  }
}

/**
 * The server's verdict, mapped honestly.
 *
 * The message path used to coerce anything it did not recognise to "safe",
 * which turned an unconfirmed message into the green word. Only the three
 * answers the rules or the model can actually stand behind pass through;
 * everything else, including a missing field, is unconfirmed.
 */
export function verdictFromScan(value: unknown): 'safe' | 'suspicious' | 'dangerous' | 'unknown' {
  return value === 'safe' || value === 'suspicious' || value === 'dangerous' ? value : 'unknown';
}
