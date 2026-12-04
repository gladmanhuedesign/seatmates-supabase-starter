/** Replace very light neutral colors only in photo-header overlays. */
export function headerGradientColor(color: string): string {
  const digits = /^#([0-9a-f]{6})$/i.exec(color)?.[1];
  if (!digits) return color;
  const channels = [0, 2, 4].map((offset) => parseInt(digits.slice(offset, offset + 2), 16));
  const lightest = Math.max(...channels);
  const darkest = Math.min(...channels);
  const isLightNeutral = darkest >= 180 && (lightest - darkest) / lightest <= 0.12;
  return isLightNeutral ? "var(--tile-scrim)" : color;
}