export interface Source {
  name: string;
  feed: string;
}

/**
 * 都是媒体自己公开的订阅源。只用标题、时间和原文链接，不取正文。
 * 没有收的：36氪、机器之心（没有可用的订阅源），InfoQ（时间比实际早标 8 小时，且多为企业案例）。
 */
export const SOURCES: Source[] = [
  { name: 'IT之家', feed: 'https://www.ithome.com/rss/' },
  { name: 'cnBeta', feed: 'https://www.cnbeta.com.tw/backend.php' },
  { name: '量子位', feed: 'https://www.qbitai.com/feed' },
  { name: '爱范儿', feed: 'https://www.ifanr.com/feed' },
  { name: '钛媒体', feed: 'https://www.tmtpost.com/rss.xml' },
  { name: '虎嗅', feed: 'https://www.huxiu.com/rss/0.xml' },
  { name: 'Solidot', feed: 'https://www.solidot.org/index.rss' },
  { name: '蓝点网', feed: 'https://www.landiannews.com/feed' },
];
