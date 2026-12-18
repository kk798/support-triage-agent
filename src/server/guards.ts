/** Output guards applied to every tool result before it reaches the model. */

export const MAX_RESULT_CHARS = 24_000;
export const MAX_RANGE_DAYS = 62;

const EMAIL = /\b([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)\b/g;

/** "priya@weekend-gardener.test" -> "p***@weekend-gardener.test" */
export function maskEmail(email: string): string {
  return email.replace(EMAIL, (_m, first: string, domain: string) => `${first}***@${domain}`);
}

/** Masks any full email address that slipped into a result. Masked forms are left alone. */
export function redactEmails(text: string): { text: string; redactions: number } {
  let redactions = 0;
  const out = text.replace(EMAIL, (m, first: string, domain: string) => {
    if (m.includes('***')) return m;
    redactions++;
    return `${first}***@${domain}`;
  });
  return { text: out, redactions };
}

export function containsEmail(text: string): boolean {
  EMAIL.lastIndex = 0;
  const found = [...text.matchAll(EMAIL)].some((m) => !m[0].includes('***'));
  return found;
}

/** Keeps results small so one tool call cannot flood the model's context. */
export function capText(text: string, max = MAX_RESULT_CHARS): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n... [truncated ${text.length - max} characters: narrow the date range or ask for less]`;
}
