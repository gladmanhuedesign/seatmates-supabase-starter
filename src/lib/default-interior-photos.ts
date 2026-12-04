import basketball480 from '@/assets/default-interiors/basketball-480.jpg.asset.json';
import basketball960 from '@/assets/default-interiors/basketball-960.jpg.asset.json';
import basketball1600 from '@/assets/default-interiors/basketball-1600.jpg.asset.json';
import hockey480 from '@/assets/default-interiors/hockey-480.jpg.asset.json';
import hockey960 from '@/assets/default-interiors/hockey-960.jpg.asset.json';
import hockey1600 from '@/assets/default-interiors/hockey-1600.jpg.asset.json';
import baseball480 from '@/assets/default-interiors/baseball-480.jpg.asset.json';
import baseball960 from '@/assets/default-interiors/baseball-960.jpg.asset.json';
import baseball1600 from '@/assets/default-interiors/baseball-1600.jpg.asset.json';
import type { StadiumPhoto } from './stadium-photo-cache';
const defaults = {
  1: [baseball480, baseball960, baseball1600],
  12: [basketball480, basketball960, basketball1600],
  57: [hockey480, hockey960, hockey1600],
} as const;
export function defaultInteriorPhoto(leagueId: number | null | undefined, venue = ''): StadiumPhoto | null {
  const images = leagueId === 1 || leagueId === 12 || leagueId === 57 ? defaults[leagueId] : null;
  if (!images) return null;
  return { url: images[2].url, srcSet: images.map((image, i) => `${image.url} ${[480, 960, 1600][i]}w`).join(', '), venue, credit: '', license: '', source: '', isDefault: true };
}
