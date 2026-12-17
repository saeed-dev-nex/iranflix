/**
 * Round a rating to 1 decimal place (e.g. 8.374 -> 8.4).
 * Ratings are displayed/stored with one decimal everywhere; season
 * averages and raw TMDB values otherwise leak many decimals into the
 * DB and break the admin form's step=0.1 input on save.
 * Non-finite / nullish values pass through unchanged so optional
 * fields stay empty instead of becoming 0.
 */
export const round1 = (value) => {
  if (value === null || value === undefined || value === '') return value;
  const num = Number(value);
  if (!Number.isFinite(num)) return value;
  return Math.round(num * 10) / 10;
};

export default round1;
