// Iranian mobile normalization: 09xxxxxxxxx / 989xxxxxxxxx /
// +989xxxxxxxxx (with spaces, dashes, parentheses, or Persian/Arabic
// digits) all become +989xxxxxxxxx. Returns null for anything that is
// not a plausible Iranian mobile number.
const toLatinDigits = (s) =>
  s
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

export const normalizePhone = (raw) => {
  if (raw === null || raw === undefined) return null;
  let s = toLatinDigits(String(raw)).replace(/[\s\-()]/g, '');
  if (s.startsWith('+98')) s = s.slice(3);
  else if (s.startsWith('0098')) s = s.slice(4);
  else if (s.startsWith('98') && s.length === 12) s = s.slice(2);
  else if (s.startsWith('0')) s = s.slice(1);
  if (!/^9\d{9}$/.test(s)) return null;
  return `+98${s}`;
};

export default normalizePhone;
