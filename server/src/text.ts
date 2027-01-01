/** Collapses line breaks and repeated spaces, and joins letters stored as base + accent. */
export function cleanText(value: string): string {
  return value.normalize('NFC').replace(/\s+/g, ' ').trim();
}

/** Lowercases with Turkish rules and drops accents, so "corba" matches "Çorba". */
export function normalizeForSearch(value: string): string {
  return cleanText(value)
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i');
}
