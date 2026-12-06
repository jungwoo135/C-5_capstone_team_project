import data from '../data/legal-dong-codes.json';
import type { SignupRegion } from './auth-service';

export function findLegalDong(regionCode?: string): SignupRegion | undefined {
  if (!regionCode) return;
  const record = data.regions.find(([code]) => code === regionCode);
  if (record) return { regionCode, regionName: record[1] };
}

export function searchLegalDongs(query: string): SignupRegion[] {
  const terms = query.trim().normalize('NFC').split(/\s+/);
  const compact = terms.join('');
  if (!compact) return [];

  const exact: SignupRegion[] = [];
  const partial: SignupRegion[] = [];
  for (const [regionCode, regionName] of data.regions) {
    const fullName = regionName.replace(/ /g, '');
    const localName = regionName.slice(regionName.lastIndexOf(' ') + 1);
    if (regionCode === compact || fullName === compact || localName === compact) {
      exact.push({ regionCode, regionName });
    } else if (fullName.includes(compact) || (terms.length > 1 && terms.every((term) => regionName.includes(term)))) {
      partial.push({ regionCode, regionName });
    }
  }
  return [...exact, ...partial];
}
