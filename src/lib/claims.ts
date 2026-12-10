/**
 * THE CLAIMS LADDER: the single source of truth for proof wording.
 * Only level 4 may ever carry the words in VERIFIED_WORDS. This is the only file
 * allowed to contain them (tests/claims.test.ts fails the build otherwise).
 */
export type Level = 0 | 1 | 2 | 3 | 4;
export const LEVELS: Level[] = [0, 1, 2, 3, 4];

const NAMES: Record<Level, { en: string; hi: string; what: string; whatHi: string }> = {
  0: { en: 'No record', hi: 'कोई रिकॉर्ड नहीं', what: 'Nothing has been recorded for this nozzle yet, or a visit found it off by more than 10 ml in a 5 L test.', whatHi: 'इस नोज़ल का अभी कोई रिकॉर्ड नहीं है, या निरीक्षण में 5 L परीक्षण में 10 ml से अधिक अंतर मिला।' },
  1: { en: 'Crew-recorded', hi: 'क्रू द्वारा दर्ज', what: 'The pump crew recorded their own daily 5 litre test. Nobody else has checked it.', whatHi: 'पंप क्रू ने अपना दैनिक 5 लीटर परीक्षण दर्ज किया। किसी और ने जाँचा नहीं है।' },
  2: { en: 'System-recorded', hi: 'सिस्टम द्वारा दर्ज', what: 'Sales and tank data from the outlet system line up with the crew record. Still not an independent check.', whatHi: 'आउटलेट सिस्टम का बिक्री और टैंक डेटा क्रू रिकॉर्ड से मेल खाता है। यह स्वतंत्र जाँच नहीं है।' },
  3: { en: 'Independently checked', hi: 'स्वतंत्र रूप से जाँचा गया', what: 'An HP officer visited and tested the nozzle within tolerance.', whatHi: 'HP अधिकारी ने नोज़ल का परीक्षण किया और सहनशीलता के भीतर पाया।' },
  4: { en: 'Verified', hi: 'सत्यापित', what: 'An approved test-centre certificate covers this nozzle and has not expired.', whatHi: 'मान्यता प्राप्त परीक्षण केंद्र का प्रमाणपत्र इस नोज़ल को कवर करता है और समाप्त नहीं हुआ है।' },
};

export function claimLabel(level: Level, lang: 'en' | 'hi' = 'en'): string {
  return NAMES[level][lang];
}
export function claimMeaning(level: Level, lang: 'en' | 'hi' = 'en'): string {
  return lang === 'hi' ? NAMES[level].whatHi : NAMES[level].what;
}
export function isLevel(n: unknown): n is Level {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 4;
}
/** True only for level 4: the only level allowed to use the strongest wording. */
export const mayUseVerifiedWording = (level: number) => level === 4;

const fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
export function shortDate(d: Date | string | number): string {
  return fmt.format(new Date(d));
}
/** "Pump 3 checked 3 Dec, crew-recorded" — always level + date. Never "recently". */
export function claimSentence(pump: number | string, level: Level, date?: Date | string | null): string {
  if (level === 0) return date ? `Pump ${pump}: no record since ${shortDate(date)}` : `Pump ${pump}: no record yet`;
  const verb = level === 4 ? 'covered' : 'checked';
  return `Pump ${pump} ${verb} ${date ? shortDate(date) : 'on an unknown date'}, ${claimLabel(level).toLowerCase()}`;
}
export function levelOfOutlet(levels: Level[]): Level {
  return levels.length ? (Math.min(...levels) as Level) : 0;
}

/** Words reserved for level 4. Kept here so the guard test can allow exactly one file. */
export const STRONG_WORDS = ['Verified', 'certified', 'guaranteed'];
export const STRONG_CLAIM_RE = /verified|certified|guarantee|सत्यापित|प्रमाणित/;
