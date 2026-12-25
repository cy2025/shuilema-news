/**
 * 收集新闻，生成 App 读取的 news.json。
 *
 *   node news/build.ts --out <文件夹>
 *
 * 文件夹里的 articles.json 是最近三天见过的全部标题。订阅源只给最近半天到两天的内容，
 * 靠它接上前后两次运行，也靠它判断有几家媒体在报。
 */
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { parseRss } from './parse.ts';
import type { Article } from './parse.ts';
import { pickHot, toStories } from './rank.ts';
import type { Story } from './rank.ts';
import { SOURCES } from './sources.ts';

const KEEP_HOURS = 72;
const TIMEOUT = 25_000;

async function fetchSource(name: string, feed: string, now: number): Promise<Article[]> {
  const response = await fetch(feed, { signal: AbortSignal.timeout(TIMEOUT), headers: { 'user-agent': 'Mozilla/5.0 (compatible; RSS reader)' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const articles = parseRss(await response.text(), name, now);
  if (!articles.length) throw new Error('没有解析到条目');
  return articles;
}

async function loadSeen(file: string): Promise<Article[]> {
  try {
    const data: unknown = JSON.parse(await readFile(file, 'utf8'));
    return Array.isArray(data) ? (data as Article[]) : [];
  } catch {
    return []; // 第一次运行，还没有历史。
  }
}

/** 同一篇以最新抓到的标题为准，发布时间以第一次见到的为准。 */
export function mergeArticles(seen: Article[], fresh: Article[], now: number): Article[] {
  const byUrl = new Map(seen.map((a) => [a.url, a]));
  for (const a of fresh) byUrl.set(a.url, { ...a, at: Math.min(a.at, byUrl.get(a.url)?.at ?? a.at) });
  return [...byUrl.values()].filter((a) => now - a.at <= KEEP_HOURS * 3_600_000).sort((a, b) => b.at - a.at);
}

const toItem = (s: Story) => ({ title: s.title, source: s.source, url: s.url, publishedAt: new Date(s.at).toISOString(), topic: s.topic });

export function toFeed(articles: Article[], now: number) {
  const stories = toStories(articles).sort((a, b) => b.at - a.at);
  const hot = pickHot(stories, now);
  return { updatedAt: new Date(now).toISOString(), hot: hot && toItem(hot), items: stories.map(toItem) };
}

async function main() {
  const { values } = parseArgs({ options: { out: { type: 'string' }, bundle: { type: 'string' } } });
  if (!values.out) throw new Error('用法：node news/build.ts --out <文件夹> [--bundle <App 内置文件>]');
  const now = Date.now();
  const results = await Promise.allSettled(SOURCES.map((s) => fetchSource(s.name, s.feed, now)));
  const fresh: Article[] = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') fresh.push(...r.value);
    else console.warn(`${SOURCES[i].name} 没抓到：${r.reason instanceof Error ? r.reason.message : r.reason}`);
  });
  // 全部失败时保留旧文件并报错，不要用空内容盖掉。
  if (!fresh.length) throw new Error('所有来源都没抓到，这次不更新');

  await mkdir(values.out, { recursive: true });
  const stateFile = path.join(values.out, 'articles.json');
  const articles = mergeArticles(await loadSeen(stateFile), fresh, now);
  const feed = toFeed(articles, now);
  const newsFile = path.join(values.out, 'news.json');
  await writeFile(stateFile, JSON.stringify(articles));
  await writeFile(newsFile, JSON.stringify(feed, null, 1));
  if (values.bundle) await copyFile(newsFile, values.bundle);

  console.log(`${results.filter((r) => r.status === 'fulfilled').length}/${SOURCES.length} 个来源，${articles.length} 篇，选出 ${feed.items.length} 条`);
  console.log(`今天最爆：${feed.hot?.title ?? '无'}`);
}

if (import.meta.main) await main();
