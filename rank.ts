import type { Article } from './parse.ts';
import { ALIASES, COVERAGE_MAX, COVERAGE_POINTS, DIGEST, EVENTS, FOLLOWUP_MAX, KEEP_SCORE, MILESTONE, NOISE, SIGNAL_ONLY, SUBJECTS, TOPIC_BONUS } from './rules.ts';
import type { Topic } from './rules.ts';

export interface Story {
  title: string;
  url: string;
  source: string;
  at: number;
  topic: Topic;
  score: number;
  /** 报道过这件事的媒体。 */
  sources: string[];
}

const HOUR = 3_600_000;
const sum = (rules: { points: number; match: RegExp }[], title: string) => rules.reduce((n, r) => (r.match.test(title) ? n + r.points : n), 0);

/** 单看标题的分数；不相关时返回 null。 */
export function judge(title: string): { topic: Topic; score: number } | null {
  const subject = SUBJECTS.find((s) => s.match.test(title));
  if (!subject) return null;
  return { topic: subject.topic, score: subject.points + TOPIC_BONUS[subject.topic] + sum(EVENTS, title) + sum(NOISE, title) };
}

/** 标题里的关键片段：英文词、数字，以及中文的相邻两字。 */
export function terms(title: string): Set<string> {
  let t = title.toLowerCase();
  for (const [from, to] of ALIASES) t = t.replace(from, ` ${to} `);
  const out = new Set<string>();
  for (const [w] of t.matchAll(/[a-z][a-z0-9]+|\d+(?:\.\d+)?/g)) out.add(w);
  for (const [run] of t.matchAll(/[\u4e00-\u9fff]+/g)) {
    for (let i = 0; i + 1 < run.length; i++) out.add(run.slice(i, i + 2));
  }
  return out;
}

/** 越少见的片段越能说明是同一件事：到处都有的「openai」「发布」几乎不算数。 */
export function rarity(all: Set<string>[]): (term: string) => number {
  const seen = new Map<string, number>();
  for (const t of all) for (const k of t) seen.set(k, (seen.get(k) ?? 0) + 1);
  // 样本太少时按 200 条算，免得权重失真。
  const total = Math.max(200, all.length);
  return (k) => Math.log(total / (seen.get(k) ?? 1)) * (/^[a-z]/.test(k) ? 1.6 : 1);
}

/** 0–1，两个标题有多像同一件事（以较短的标题为准）。 */
export function similarity(a: Set<string>, b: Set<string>, weight: (term: string) => number): number {
  const size = (s: Set<string>) => [...s].reduce((n, k) => n + weight(k), 0);
  let shared = 0;
  for (const k of a) if (b.has(k)) shared += weight(k);
  return shared / Math.max(1, Math.min(size(a), size(b)));
}

/** 同一个主角、都说是「首次」，用词不同也算一件事。 */
function sameMilestone(a: string, b: string): boolean {
  if (!MILESTONE.test(a) || !MILESTONE.test(b)) return false;
  const names = terms(b);
  return [...terms(a)].some((k) => /^[a-z]{4,}/.test(k) && names.has(k));
}

const SAME_STORY = 0.3;
const SAME_WINDOW = 36 * HOUR;

/** 把各家对同一件事的报道归到一起，每件事只留一条。 */
export function toStories(articles: Article[]): Story[] {
  const essay = (a: Article) => SIGNAL_ONLY.has(a.source) && /[？?]/.test(a.title);
  const usable = articles.filter((a) => !DIGEST.test(a.title) && !essay(a)).sort((x, y) => x.at - y.at);
  const allTerms = usable.map((a) => terms(a.title));
  const weight = rarity(allTerms);
  const groups: { terms: Set<string>[]; articles: Article[] }[] = [];
  for (const [i, a] of usable.entries()) {
    const t = allTerms[i];
    const home = groups.find((g) => a.at - g.articles[0].at < SAME_WINDOW && (g.terms.some((x) => similarity(x, t, weight) >= SAME_STORY) || g.articles.some((x) => sameMilestone(x.title, a.title))));
    if (home) {
      home.terms.push(t);
      home.articles.push(a);
    } else groups.push({ terms: [t], articles: [a] });
  }

  const stories: Story[] = [];
  for (const { articles: group } of groups) {
    const judged = group
      .filter((a) => !SIGNAL_ONLY.has(a.source))
      .map((a) => ({ a, verdict: judge(a.title) }))
      .filter((j): j is { a: Article; verdict: { topic: Topic; score: number } } => j.verdict !== null)
      .sort((x, y) => y.verdict.score - x.verdict.score || x.a.at - y.a.at);
    if (!judged.length) continue;
    const { a, verdict } = judged[0];
    const sources = [...new Set(group.map((g) => g.source))];
    const score = verdict.score + (Math.min(sources.length, COVERAGE_MAX) - 1) * COVERAGE_POINTS + Math.min(FOLLOWUP_MAX, group.length - sources.length);
    // 时间用最早的一篇：那才是消息出来的时候。
    if (score >= KEEP_SCORE) stories.push({ title: a.title, url: a.url, source: a.source, at: group[0].at, topic: verdict.topic, score, sources });
  }
  return stories;
}

/** 最近一天里分数最高的；每过 8 小时减 1 分，让新的有机会。一天内没有就从剩下的里挑。 */
export function pickHot(stories: Story[], now: number): Story | null {
  const heat = (s: Story) => s.score - (now - s.at) / (8 * HOUR);
  const today = stories.filter((s) => now - s.at <= 24 * HOUR);
  return (today.length ? today : stories).reduce<Story | null>((best, s) => (!best || heat(s) > heat(best) ? s : best), null);
}
