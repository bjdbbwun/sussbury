// The one line that says whose number this is.
//
// It comes from the registry of numbers institutions publish for their own
// customers, and it is the answer to "is this really my bank?" that no report
// count can give. It is its own component so the card and the test render the
// same sentence: a line that exists in the copy but not on the screen is the
// failure this guards against.

import { moneyCopy } from '../lib/money-copy';
import type { OfficialNumber } from '../lib/money-card';

export function OfficialLine({ language, official }: { language: string; official: OfficialNumber | null }) {
  if (!official) return null;
  const sentence = moneyCopy(language).officialLine
    .replace('{institution}', language === 'Arabic' ? official.institutionAr : official.institution)
    .replace('{purpose}', language === 'Arabic' ? official.purposeAr : official.purpose);
  return (
    <p data-reason="OFFICIAL_SENDER" className="text-[12.5px] leading-relaxed text-muted">
      {sentence}
    </p>
  );
}
