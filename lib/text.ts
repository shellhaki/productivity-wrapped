/** Small text helpers shared by feed and HTML-bio sources. */

export function decodeEntities(s: string): string {
  return s
    .replace(/^<!\[CDATA\[/, '')
    .replace(/\]\]>$/, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();
}

/** Text content of the first <name>…</name> element in an XML block. */
export function xmlTag(block: string, name: string): string | undefined {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decodeEntities(m[1]) : undefined;
}

/** Plain text from a small HTML fragment (a toot, a bio). */
export function stripHtml(html: string): string {
  return decodeEntities(html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p>/gi, '\n\n').replace(/<[^>]+>/g, '')).trim();
}

/** Every http(s) URL in a string, href attributes included. */
export function urlsIn(s: string): string[] {
  return [...s.matchAll(/https?:\/\/[^\s"'<>]+/g)].map((m) => m[0].replace(/[).,]+$/, ''));
}

export function clip(s: string, n: number): string {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}
