/**
 * Strips Unicode emoji/pictograph characters so even legacy stored DB text renders cleanly.
 */
export function stripEmojis(value?: string | null): string {
  if (!value) return '';
  return value
    .replace(/[\uD83C-\uDBFF][\uDC00-\uDFFF]/g, '')
    .replace(/[\u2600-\u27BF\u231A-\u23FF\uFE0F]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
