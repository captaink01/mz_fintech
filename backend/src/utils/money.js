// Parse decimal digits before doing arithmetic. Reject silent fractional-kobo rounding.
function toKobo(value) {
  if (!['number', 'string'].includes(typeof value)) return null;
  const match = /^(0|[1-9]\d{0,12})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match) return null;
  const kobo = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
  return Number.isSafeInteger(kobo) ? kobo : null;
}
function naira(kobo) {
  if (!Number.isSafeInteger(kobo) || kobo < 0) throw new Error('Invalid kobo amount');
  return Math.floor(kobo / 100) + '.' + String(kobo % 100).padStart(2, '0');
}
module.exports = { toKobo, naira };
