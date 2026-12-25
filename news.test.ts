import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mergeArticles, toFeed } from './build.ts';
import { decode, parseRss } from './parse.ts';
import type { Article } from './parse.ts';
import { judge, pickHot, toStories } from './rank.ts';
import { KEEP_SCORE } from './rules.ts';

const NOW = Date.parse('2026-12-25T00:30:00Z');
const H = 3_600_000;
const art = (title: string, source = 'cnBeta', hoursAgo = 1): Article => ({ title, source, url: `https://example.com/${encodeURIComponent(title)}`, at: NOW - hoursAgo * H });
const keeps = (title: string) => (judge(title)?.score ?? 0) >= KEEP_SCORE;

// 以下标题都是 2026-12-23 至 25 日订阅源里的真实标题。
test('这些要收，分类也要对', () => {
  const cases: [string, string][] = [
    ['马斯克宣布Grok 4.8改用1.8万亿参数循环模型 3.6万亿参数模型已启动训练', '大模型'],
    ['腾讯发布并开源混元Hy4.1 flash：前端生成能力增强', '大模型'],
    ['商汤发布轻量开源多模态模型SenseNova-Decision-4B：能自主玩游戏 8GB显卡可运行', '大模型'],
    ['面壁发布MiniCPM-o 5.5，35B全模态模型跑上iPad', '大模型'],
    ['OpenAI上线声音生成功能：ChatGPT、Codex可生成音效与配乐', '大模型'],
    ['知情人士：吴永辉即将因“个人原因”离开字节跳动', '大模型'],
    ['OpenAI算法专家具身创业，突破对齐范式，2个月实现跨本体泛化', '机器人'],
    ['特斯拉向私人客户交付首辆Cybercab', '智驾'],
    ['人类首次！星舰实现「一塔双捕」，火箭完全复用时代正在到来', '航天'],
    ['SpaceX 首次成功回收 Starship 的两级', '航天'],
  ];
  for (const [title, topic] of cases) {
    assert.ok(keeps(title), `应该收：${title}（${judge(title)?.score}）`);
    assert.equal(judge(title)?.topic, topic, title);
  }
});

test('这些不该收', () => {
  for (const title of [
    '449 元 Nothing CMF Buds Pro 2 耳机国行发售：50 dB 混合主动降噪，双驱动声学、43h 续航',
    'Epic 圣诞喜加一：原价 165 元《星之海：日落版》游戏免费领',
    '三星 Galaxy S27 系列手机爆料：Plus 砍掉 UWB 芯片，Ultra 升级隐私屏幕',
    '米哈游联创蔡浩宇主导 AI 游戏《星之低语》上线 16 个月停服，开放全额退款',
    'Codex可能即将重置额度，但不清楚是直接重置还是赠送重置卡',
    '让 ChatGPT 给你写一封年终信，可能是今年最流行的赛博算命',
    '接盘你的年终汇报！WPS的这个AI“狠角色”，替打工人扛下所有',
    '开源促进会反对美国TRACE法案 但不影响普通用户',
    '奇瑞 iCAR 国内第 20 万台整车下线，主打“方盒子”SUV',
    'Clint Eastwood 去世，享年 96 岁',
  ])
    assert.ok(!keeps(title), `不该收：${title}（${judge(title)?.score}）`);
});

test('多家报道同一件事只留一条，时间取最早，分数更高', () => {
  const stories = toStories([
    art('特斯拉向私人客户交付首辆Cybercab', 'cnBeta', 20),
    art('马斯克改写Robotaxi游戏规则！特斯拉Cybercab开启个人车主交付', '量子位', 8),
    art('腾讯发布并开源混元Hy4.1 flash：前端生成能力增强', 'cnBeta', 5),
  ]);
  assert.equal(stories.length, 2);
  const car = stories.find((s) => s.topic === '智驾')!;
  assert.deepEqual(car.sources, ['cnBeta', '量子位']);
  assert.equal(car.at, NOW - 20 * H);
  assert.ok(car.score > judge('特斯拉向私人客户交付首辆Cybercab')!.score);
});

test('同一个「首次」换了说法也能归到一起', () => {
  const stories = toStories([art('人类首次！星舰实现「一塔双捕」，火箭完全复用时代正在到来', '爱范儿', 3), art('SpaceX 首次成功回收 Starship 的两级', 'Solidot', 1)]);
  assert.equal(stories.length, 1);
});

test('早报不参与，免得把不相干的新闻连到一起；观点媒体不单独成条', () => {
  assert.equal(toStories([art('IT早报 1225：OpenAI 发布 GPT-9；DeepSeek 开源 V9', 'IT之家')]).length, 0);
  assert.equal(toStories([art('OpenAI 正式发布 GPT-9', '虎嗅')]).length, 0);
});

test('最爆：同分选新的；一天前的让位，全是旧的也能选出一条', () => {
  const s = (title: string, hoursAgo: number, score: number) => ({ title, url: '', source: '', at: NOW - hoursAgo * H, topic: '大模型' as const, score, sources: [] });
  assert.equal(pickHot([s('旧', 12, 10), s('新', 2, 10)], NOW)?.title, '新');
  assert.equal(pickHot([s('昨天的大事', 30, 20), s('今天', 2, 7)], NOW)?.title, '今天');
  assert.equal(pickHot([s('只有旧的', 40, 9)], NOW)?.title, '只有旧的');
  assert.equal(pickHot([], NOW), null);
});

test('解析：CDATA、转义、缺字段、未来时间', () => {
  assert.equal(decode('<![CDATA[A &amp; B&#8217;s <b>C</b>]]>'), 'A & B’s C');
  const item = (t: string, link: string, date: string) => `<item><title>${t}</title><link>${link}</link><pubDate>${date}</pubDate></item>`;
  const list = parseRss(
    [
      item('<![CDATA[好的]]>', 'http://a.cn/1', 'Fri, 25 Dec 2026 08:00:00 +0800'),
      item('没链接', '', 'Fri, 25 Dec 2026 08:00:00 +0800'),
      item('未来', 'https://a.cn/2', 'Fri, 25 Dec 2026 08:00:00 GMT'),
      item('坏链接', 'javascript:alert(1)', 'Fri, 25 Dec 2026 08:00:00 +0800'),
      item('坏时间', 'https://a.cn/3', '昨天'),
    ].join(''),
    'x',
    NOW,
  );
  assert.deepEqual(list, [{ title: '好的', url: 'https://a.cn/1', source: 'x', at: Date.parse('2026-12-25T00:00:00Z') }]);
});

test('前后两次运行能接上，三天前的清掉', () => {
  const old = art('OpenAI 正式发布 GPT-9', 'cnBeta', 50);
  const gone = art('很久以前', 'cnBeta', 80);
  const merged = mergeArticles([old, gone], [{ ...old, title: 'OpenAI 正式发布 GPT-9（更新）', at: NOW }], NOW);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].at, old.at);
  assert.match(merged[0].title, /更新/);
  assert.equal(toFeed(merged, NOW).items[0].topic, '大模型');
});
