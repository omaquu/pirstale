// Only replacement keys; the caller owns the original and hero fallbacks.
export function art42(i) {
  if (!Number.isInteger(i) || i < 12 || i > 29) return null;
  return (i < 24 ? 'beast42_' : 'soldier42_') + i;
}
export function depth42(i) {
  return (Number.isInteger(i) && i >= 17 && i <= 23) || i === 26 || i === 28 || i === 29
    ? art42(i) + '_depth' : null;
}
