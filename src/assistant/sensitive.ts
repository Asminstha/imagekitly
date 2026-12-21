/**
 * Sensitive-data guard for the help assistant. It runs on every message BEFORE anything else,
 * entirely on the device. A flagged message is never matched, stored or echoed back: the UI replaces it
 * with a placeholder and the original text is dropped.
 * Heuristics can miss things and can false-positive; the on-screen notice therefore also tells people not to type
 * personal data in the first place.
 */
export type SensitiveKind =
  | 'a payment card number' | 'an email address' | 'a phone number' | 'a password, PIN or one-time code'
  | 'an API key or access token' | 'a private key' | 'a national ID or bank account number' | 'a web address containing credentials';

function luhn(digits: string): boolean {
  let sum = 0; let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (dbl) { n *= 2; if (n > 9) n -= 9; }
    sum += n; dbl = !dbl;
  }
  return sum % 10 === 0;
}

export function detectSensitive(text: string): SensitiveKind | null {
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/i.test(text)) return 'a private key';
  if (/\bhttps?:\/\/[^\s/@:]+:[^\s/@]+@/i.test(text)) return 'a web address containing credentials';
  if (/\b(sk|pk|rk)[-_](live|test)?[-_]?[A-Za-z0-9]{16,}\b/.test(text) || /\bAKIA[0-9A-Z]{16}\b/.test(text) || /\bgh[pousr]_[A-Za-z0-9]{20,}\b/.test(text)
    || /\bxox[abprs]-[A-Za-z0-9-]{10,}/.test(text) || /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/.test(text) || /\bAIza[0-9A-Za-z_-]{30,}\b/.test(text)) return 'an API key or access token';
  if (/\b(password|passwd|pwd|passcode|pin|otp|cvv|cvc|secret|token|api[ _-]?key)\b\s*(is|was|=|:)\s*["']?(?=\S*[\d!@#$%^&*_-])\S{4,}/i.test(text)) return 'a password, PIN or one-time code';
  for (const m of text.matchAll(/(?<![\d])(?:\d[ -]?){13,19}(?![\d])/g)) {
    const d = m[0].replace(/\D/g, '');
    if (d.length >= 13 && d.length <= 19 && luhn(d)) return 'a payment card number';
  }
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(text) || /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/.test(text.replace(/\s+/g, ''))) return 'a national ID or bank account number';
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+/.test(text)) return 'an email address';
  const phone = text.match(/\+?\d[\d\s().-]{7,}\d/g);
  if (phone?.some((p) => p.replace(/\D/g, '').length >= 9 && p.replace(/\D/g, '').length <= 15 && !/^\d{1,5}\s*[x×]\s*\d{1,5}$/.test(p))) return 'a phone number';
  if (/\b[A-Za-z0-9+/_-]{40,}\b/.test(text)) return 'an API key or access token';
  return null;
}
