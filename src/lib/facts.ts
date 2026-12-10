/**
 * The only statistics the public pages may quote. Each fact has a source and a date.
 * Nothing else (no counts of accidents, no savings figures) is shown as fact anywhere in the product.
 * The source notes say where each came from; confirm each against the official notification before launch (see docs/LEGAL_REVIEW.md).
 */
export interface Fact { id: string; text: string; source: string; asOf: string }
export const FACTS: Record<string, Fact> = {
  tolerance: {
    id: 'tolerance',
    text: 'The legal tolerance for a dispenser is plus or minus 0.5%. In a 5 litre test that is 25 ml.',
    source: 'Programme brief, to be confirmed against the Legal Metrology notification.',
    asOf: '2026-12-10',
  },
  testCentre: {
    id: 'testCentre',
    text: 'From 24 May 2026, government-approved test centres may verify dispensers. A certificate for a petrol or diesel nozzle costs about Rs 5,000.',
    source: 'Programme brief, to be confirmed against the official notification. Shown as help text only.',
    asOf: '2026-05-24',
  },
};
export const fact = (id: keyof typeof FACTS) => FACTS[id];
