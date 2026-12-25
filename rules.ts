/** 选新闻的规则。要调口味，改这个文件就够了。 */

export type Topic = '大模型' | 'AI' | '机器人' | '智驾' | '航天' | '芯片' | '科技';

interface Subject {
  topic: Topic;
  points: number;
  match: RegExp;
}

/** 说的是谁、什么事。按顺序匹配，第一个命中的决定分类；AI 在前，所以优先归到 AI。 */
export const SUBJECTS: Subject[] = [
  { topic: '航天', points: 5, match: /星舰|starship|超重助推器/i },
  { topic: '智驾', points: 4, match: /robotaxi|cybercab|\bfsd\b|waymo|萝卜快跑|小马智行|文远知行|无人驾驶|自动驾驶|智驾|智能驾驶|L[34]级/i },
  { topic: '机器人', points: 4, match: /具身|人形机器人|宇树|unitree|optimus|figure ?0?\d|波士顿动力|机器狗|智元|银河通用|物理 ?AI/i },
  { topic: '大模型', points: 5, match: /openai|chatgpt|\bgpt[- ]?\d|codex|anthropic|claude|deepseek|深度求索|gemini|deepmind|\bgrok\b|\bxai\b/i },
  { topic: '大模型', points: 4, match: /qwen|千问|通义|kimi|月之暗面|智谱|\bglm\b|豆包|混元|minimax|文心|阶跃星辰|面壁|mistral|\bllama\b|商汤|sensenova|大模型|基座模型|开源模型|世界模型|多模态模型|推理模型/i },
  { topic: '大模型', points: 4, match: /奥特曼|altman|阿莫迪|amodei|梁文锋|杨植麟|吴永辉|李飞飞|辛顿|hinton|杨立昆|lecun|苏茨克维|sutskever|哈萨比斯|hassabis/i },
  { topic: '航天', points: 4, match: /spacex|星链|starlink|蓝色起源|blue origin|登月|载人飞船|神舟|嫦娥|天问|可回收火箭|重复使用火箭/i },
  { topic: '芯片', points: 3, match: /英伟达|nvidia|黄仁勋|台积电|昇腾|寒武纪|光刻机|\bhbm\b|\btpu\b|芯片(法案|出口|禁令|管制)|算力/i },
  { topic: 'AI', points: 3, match: /(?<![a-z])AI(?![a-z])|人工智能|智能体|\bagents?\b|\bAGI\b|超级智能|神经网络|脑机接口/i },
  { topic: '机器人', points: 3, match: /机器人/ },
  { topic: '航天', points: 3, match: /火箭|升空|卫星|空间站|太空|航天|\bnasa\b|月球|火星/i },
  { topic: '芯片', points: 2, match: /芯片|半导体|制程|晶圆|量子计算/ },
  { topic: '科技', points: 1, match: /苹果|谷歌|google|微软|meta|特斯拉|马斯克|华为|亚马逊|三星|网络攻击|漏洞|泄露/i },
];

interface Signal {
  points: number;
  match: RegExp;
}

/** 真正震动科技圈的「第一次」。 */
export const MILESTONE = /(人类|历史上?|全球|世界|史上)(首次|首个|首例|第一次)|首次成功/;

/** 发生了什么。每条最多加一次。 */
export const EVENTS: Signal[] = [
  // 新模型、新产品真正出来了
  { points: 3, match: /(正式|重磅|全球首发|宣布)?(发布|推出|开源(?!促进|模型|社区|项目|软件|协议|工具|许可)|开放权重|上线|问世|开放使用)(?!会|前|后|预告)/ },
  { points: 4, match: MILESTONE },
  { points: 2, match: /(首飞|发射(成功|升空)|升空|成功(发射|回收|入轨|着陆)|量产|交付|首次|首个|首辆|突破|刷新|创.{0,4}(新高|纪录)|全球第一|历史)/ },
  { points: 2, match: /(收购|上市|融资|起诉|指控|禁令|禁止|禁售|封禁|管制|法案|裁决|停机|宕机|爆炸|失控|攻击|泄露|离职|离开|辞职|解雇|叫停|暂停|终止)/ },
  // 带版本号的模型名，例如 GPT-6、Claude Opus 5.6、Hy4.1
  { points: 2, match: /(gpt|claude|opus|sonnet|haiku|fable|gemini|grok|qwen|千问|kimi|glm|deepseek|混元|hy|豆包|llama|minimax|minicpm|sensenova)[\w\s-]{0,14}[- ]?v?\d+(\.\d+)?/i },
  { points: 1, match: /\d+(\.\d+)?\s*(万亿|亿)|(提升|提速|增长|下降|降价).{0,6}\d+(\.\d+)?\s*(%|倍)/ },
  { points: 1, match: /更新|升级|加快|宣布|官宣|公布|披露|改用|启动/ },
];

/** 不像爆点的：评测、汇总、优惠、软文、观点文章和消费电子日常。 */
export const NOISE: Signal[] = [
  { points: -9, match: /榜单|揭榜|直播预告|征集|报名|案例/ },
  { points: -9, match: /喜加一|优惠|到手价|券后|限时|首销|开售|预售|国补|\d元|免费领|壁纸/ },
  { points: -6, match: /手游|(?<!玩)游戏(?!理论)|主机|越狱|耳机|手表|平板|键盘|鼠标|显示器|笔记本|充电宝|机模|影像|剧集|动画|电影|票房|SUV|轿车|车型|后视镜|雕像|女巫|圣诞|年终信/ },
  { points: -4, match: /手机|iphone|(?<!跑上 ?)ipad|galaxy|折叠屏|windows ?11|win11|浏览器|驱动|应用商店/i },
  { points: -4, match: /[？?]\s*$|为什么|如何|怎么|怎样|凭什么|意味着什么|改变了什么|教你|实测|评测|体验|上手|我(玩|用|不再|们)|聊聊|专访|对话|观察|复盘|前瞻|预判|深度|解读|背后|一文/ },
  { points: -3, match: /股价|涨停|跌停|定增|基金|市值|富豪|薪|奖金|周边|吐槽|晒|网友|民调|争议|之父/ },
  { points: -2, match: /爆料|据称|被曝|曝光|曝|传(?!感|输|统)|或将|有望/ },
  { points: -1, match: /消息称|知情人士|计划|或/ },
  { points: -3, match: /重置|额度|套餐|订阅|会员|桌面应用|保养|插件|客户端/ },
  { points: -2, match: /刚刚|炸裂|杀疯|惊现|甩出|狠角色|专家称|外媒/ },
];

/** 一条里塞了好几件事，会把不相干的新闻连到一起，直接不要。 */
export const DIGEST = /早报|晚报|晨报|日报|周报|盘点|合集/;

/** 同一个东西的不同叫法，归并报道时当成一样。 */
export const ALIASES: [RegExp, string][] = [
  [/星舰/g, 'starship'],
  [/星链/g, 'starlink'],
  [/英伟达/g, 'nvidia'],
  [/谷歌/g, 'google'],
  [/奥特曼|阿尔特曼/g, 'altman'],
  [/特斯拉/g, 'tesla'],
  [/人工智能/g, 'ai'],
];

/** AI 是重点：同样热度下排在前面。 */
export const TOPIC_BONUS: Record<Topic, number> = { 大模型: 2, AI: 1, 机器人: 1, 智驾: 1, 航天: 0, 芯片: 0, 科技: 0 };

/** 每多一家媒体报道加的分，最多算 4 家。 */
export const COVERAGE_POINTS = 2;
export const COVERAGE_MAX = 4;
/** 每多一篇后续报道加 1 分，最多加这么多。 */
export const FOLLOWUP_MAX = 3;

/** 低于这个分数不收。 */
export const KEEP_SCORE = 7;
/** 以观点文章为主的媒体：只用来佐证热度，不单独成条。 */
export const SIGNAL_ONLY = new Set(['虎嗅']);
