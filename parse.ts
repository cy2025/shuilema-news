export interface Article {
  title: string;
  url: string;
  source: string;
  /** 毫秒时间戳。 */
  at: number;
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', mdash: '—', ndash: '–' };

export function decode(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
      if (hex) return String.fromCodePoint(parseInt(hex, 16));
      if (dec) return String.fromCodePoint(Number(dec));
      return NAMED[String(name).toLowerCase()] ?? all;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

const field = (block: string, tag: string) => decode(block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'))?.[1] ?? '');

/** 解析 RSS 2.0。缺标题、链接或时间，以及时间在未来的条目都丢掉。 */
export function parseRss(xml: string, source: string, now: number): Article[] {
  const out: Article[] = [];
  for (const [block] of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const title = field(block, 'title');
    const url = field(block, 'link').replace(/^http:/, 'https:');
    const at = Date.parse(field(block, 'pubDate') || field(block, 'dc:date'));
    if (title && /^https:\/\//.test(url) && at > 0 && at <= now + 5 * 60_000) out.push({ title, url, source, at });
  }
  return out;
}
