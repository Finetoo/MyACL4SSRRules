// 广告、推广、订阅通知和流量说明。英文词用词边界，避免匹配正常节点名的一部分。
const BLOCKED_NODE = new RegExp([
  '广告|廣告|营销|推广|推廣|返利|邀请|通知|公告|须知|客服|工单|群组|群組|加群|群聊|(?:官方|交流|用户|福利|电报|TG)\\s*群|频道',
  '官网|官方(?:网站|地址)|网址|邮箱|订阅|訂閱|购买|套餐|续费|續費|到期|过期|過期|剩余|剩餘|发布页|重置',
  '(?:已用|总计)流量|流量\\s*(?:信息|资讯|資訊|统计|重置|[:：]|\\d)|延迟\\s*[≠=!<>]+\\s*速度',
  '\\b(?:ads|advertisements?|affiliate|promo(?:tion)?|announcement|notice|subscription|traffic|quota|expires?|expiry|expiration)\\b',
  '\\b(?:bandwidth\\s+(?:used|left|remaining)|telegram\\s+(?:group|channel)|customer\\s+(?:service|support))\\b',
].join('|'), 'i');

// 沿用 INI 的测速地址和间隔，只有 url-test 会使用延迟容差。
const HEALTH_CHECK = { url: 'http://www.gstatic.com/generate_204', interval: 300, tolerance: 50 };

// 规则集由 Mihomo 单独更新，间隔以秒计，与机场订阅的更新频率无关。
const RULE_UPDATE_INTERVAL = 86400;

// 规则集默认直连下载，避免首次启动时下载请求依赖正在加载的分流规则。
const RULE_DOWNLOAD_PROXY = 'DIRECT';

// 节点组筛选后为空时，使用 Mihomo 内置的拒绝策略。
const EMPTY_POLICY = 'REJECT';

// ACL4SSR 原始 Clash 规则集目录。
const RULE_BASE = 'https://gh-proxy.com/raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/';

// 分组图标取自 QureColor.json 清单中的彩色 PNG。
const ICON_BASE = 'https://raw.githubusercontent.com/Koolson/Qure/master/IconSet/Color/';

// 各业务和分流规则共用的策略名称。
const SELECT = '🚀 节点选择';
const MANUAL = '🔧 手动切换';
const AUTO = '♻️ 自动节点';
const DIRECT = '全球直连';

// 按 INI 顺序保留地区筛选表达式。原容差为美国 150 ms、其余 50 ms，Mihomo 的 fallback 不读取容差。
const REGIONS = [
  ['🇭🇰 香港节点', '(香港|HK|hk|Hong Kong|HongKong|hongkong)', 'Hong_Kong'],
  ['🇯🇵 日本节点', '(日本|川日|东京|大阪|泉日|埼玉|沪日|深日|JP|Japan)', 'Japan'],
  ['🇸🇬 狮城节点', '(新加坡|坡|狮城|SG|Singapore)', 'Singapore'],
  ['🇺🇲 美国节点', '(美国|波特兰|达拉斯|俄勒冈|凤凰城|费利蒙|硅谷|拉斯维加斯|洛杉矶|圣何塞|圣克拉拉|西雅图|芝加哥|USA|United States)', 'United_States'],
  ['🇨🇳 台湾节点', '(台湾|新北|彰化|TW|Taiwan)', 'Taiwan'],
];

// 地区分组以及末尾的手动组，顺序与 INI 一致。
const REGION_CHOICES = [...REGIONS.map(([name]) => name), MANUAL];

// INI 中多组共用的候选顺序。
const PROXY_FIRST = [SELECT, ...REGION_CHOICES, 'DIRECT'];
const DIRECT_FIRST = ['DIRECT', SELECT, AUTO, ...REGION_CHOICES];
const AUTO_FIRST = [SELECT, AUTO, ...REGION_CHOICES, 'DIRECT'];
const REJECT_FIRST = ['REJECT', 'DIRECT'];

// 业务策略组与节点选择组。手动组使用 INI 的 .* 动态收录清洗后的节点。
const SELECTORS = [
  [SELECT, [AUTO, ...REGION_CHOICES, 'DIRECT'], 'Proxy'],
  [MANUAL, '.*', 'Available'],
  ['电报消息', PROXY_FIRST, 'Telegram'],
  ['Ai平台', AUTO_FIRST, 'ChatGPT'],
  ['油管视频', PROXY_FIRST, 'YouTube'],
  ['TikTok', PROXY_FIRST, 'TikTok'],
  ['Spotify', PROXY_FIRST, 'Spotify'],
  ['国外媒体', PROXY_FIRST, 'ForeignMedia'],
  ['国内媒体', ['DIRECT', SELECT, ...REGION_CHOICES], 'DomesticMedia'],
  ['谷歌FCM', DIRECT_FIRST, 'Google'],
  ['谷歌服务', AUTO_FIRST, 'Google'],
  ['微软Bing', AUTO_FIRST, 'Microsoft'],
  ['微软服务', DIRECT_FIRST, 'Microsoft'],
  ['苹果服务', DIRECT_FIRST, 'Apple'],
  ['游戏平台', DIRECT_FIRST, 'Game'],
  [DIRECT, ['DIRECT', SELECT, MANUAL], 'Direct'],
  ['漏网之鱼', [SELECT, 'DIRECT', AUTO, ...REGION_CHOICES], 'Final'],
  ['广告拦截', REJECT_FIRST, 'Advertising'],
  ['应用净化', REJECT_FIRST, 'Filter'],
  ['AdBlock', REJECT_FIRST, 'AdBlack'],
  ['隐私防护', REJECT_FIRST, 'Lock'],
];

// 按 INI 原顺序匹配分流，使用完整的上游列表地址。以 [] 开头的是内联规则。
const RULES = [
  [DIRECT, 'LocalAreaNetwork.list'],
  [DIRECT, 'UnBan.list'],
  ['广告拦截', 'BanAD.list'],
  ['应用净化', 'BanProgramAD.list'],
  ['AdBlock', 'BanEasyList.list'],
  ['AdBlock', 'BanEasyListChina.list'],
  ['隐私防护', 'BanEasyPrivacy.list'],
  ['🇯🇵 日本节点', '[]DOMAIN-SUFFIX,dmm.co.jp'],
  ['🇯🇵 日本节点', '[]DOMAIN-SUFFIX,mgstage.com'],
  ['🇯🇵 日本节点', '[]DOMAIN-SUFFIX,hnext.jp'],
  ['🇯🇵 日本节点', '[]DOMAIN-SUFFIX,seesaawiki.jp'],
  ['谷歌FCM', 'Ruleset/GoogleFCM.list'],
  [DIRECT, 'GoogleCN.list'],
  [DIRECT, 'Ruleset/SteamCN.list'],
  [DIRECT, '[]DOMAIN-SUFFIX,steamserver.net'],
  [DIRECT, '[]DOMAIN-SUFFIX,public-ubiservices.ubi.com'],
  ['油管视频', 'Ruleset/YouTube.list'],
  ['谷歌服务', 'Ruleset/Google.list'],
  ['微软Bing', 'Bing.list'],
  ['微软服务', 'Microsoft.list'],
  ['苹果服务', 'Apple.list'],
  ['电报消息', 'Telegram.list'],
  ['Ai平台', 'Ruleset/AI.list'],
  ['Ai平台', 'Ruleset/OpenAi.list'],
  ['游戏平台', 'Ruleset/Epic.list'],
  ['游戏平台', 'Ruleset/Origin.list'],
  ['游戏平台', 'Ruleset/Sony.list'],
  ['游戏平台', 'Ruleset/Steam.list'],
  ['游戏平台', 'Ruleset/Nintendo.list'],
  
  ['游戏平台', '[]DOMAIN-SUFFIX,ubi.com'],
  ['游戏平台', '[]DOMAIN-SUFFIX,ubisoft.com'],
  ['游戏平台', '[]DOMAIN-SUFFIX,ubisoftconnect.com'],
  ['游戏平台', '[]DOMAIN-SUFFIX,uplay.com'],
  
  ['TikTok', 'Ruleset/TikTok.list'],
  ['Spotify', 'Ruleset/Spotify.list'],
  ['🇨🇳 台湾节点', 'Ruleset/Bahamut.list'],
  // ['哔哩哔哩', 'Ruleset/BilibiliHMT.list'],
  // ['哔哩哔哩', 'Ruleset/Bilibili.list'],
  ['国内媒体', 'ChinaMedia.list'],
  ['国外媒体', 'ProxyMedia.list'],
  [SELECT, 'ProxyGFWlist.list'],
  // [DIRECT, 'ChinaIp.list'],
  [DIRECT, 'ChinaDomain.list'],
  [DIRECT, 'ChinaCompanyIp.list'],
  [DIRECT, 'Download.list'],
  // [DIRECT, '[]GEOIP,LAN'],
  [DIRECT, '[]GEOIP,CN'],
  ['漏网之鱼', '[]FINAL'],
];

/**
 * 应用 FlClash 覆写配置并返回结果。
 */
const main = (config) => {
  // INI 定义需要重新生成的策略组名称。
  const iniNames = new Set([...SELECTORS.map(([name]) => name), AUTO, ...REGIONS.map(([name]) => name)]);
  // Mihomo 的内置策略独立于订阅策略组。
  const builtinNames = new Set(['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS', 'COMPATIBLE', 'GLOBAL']);
  // 保留原节点名称，生成后缀时绕开其他节点本来就使用的名称。
  const originalNodes = (config.proxies || []).filter((proxy) => proxy && proxy.name != null);
  const nodeNames = new Set(originalNodes.map(({ name }) => String(name).trim()));
  // 已占用的节点和策略名。
  const usedNames = new Set([...builtinNames, ...iniNames]);
  // 原节点名到清洗后名称的映射，重复名称引用第一个节点。
  const renamed = new Map();
  // 订阅组会被替换，新组收录有效节点，反向引用可能产生循环。清除的节点也记入此集合。
  const removed = new Set([...iniNames, ...(config['proxy-groups'] || []).map(({ name }) => name)]);
  // 清洗后的内联代理节点，连接参数沿用原配置。
  let proxies = originalNodes.flatMap((proxy) => {
    // 去除订阅节点名称首尾的空白。
    const base = String(proxy.name).trim();
    if (!base || BLOCKED_NODE.test(base)) {
      removed.add(base);
      return [];
    }
    // 仅对发生冲突的节点添加编号。
    let name = base;
    if (usedNames.has(base)) {
      // 跳过其他节点已经使用的原始名称和已分配的后缀。
      let suffix = 0;
      do {
        name = `${base} #${++suffix}`;
      } while (usedNames.has(name) || nodeNames.has(name));
    }
    usedNames.add(name);
    if (!renamed.has(base)) renamed.set(base, name);
    return [{ ...proxy, name }];
  });

  /**
   * 将订阅中的节点引用映射到清洗后的名称。
   */
  const remap = (name) => {
    if (typeof name !== 'string' || builtinNames.has(name)) return name;
    // 仅规范化指向原订阅节点的名称。
    const base = name.trim();
    return renamed.get(base) || (nodeNames.has(base) ? base : name);
  };

  proxies.forEach((proxy) => {
    if (proxy['dialer-proxy']) proxy['dialer-proxy'] = remap(proxy['dialer-proxy']);
  });
  // 每轮移除失效的链式节点，直到没有节点依赖已删除的上游。
  for (let previousSize = -1; previousSize !== removed.size;) {
    previousSize = removed.size;
    proxies = proxies.filter(({ name, 'dialer-proxy': dialer }) => {
      if (builtinNames.has(dialer) || !removed.has(dialer)) return true;
      removed.add(name);
      return false;
    });
  }
  if (Array.isArray(config.proxies)) config.proxies = proxies;

  // 动态节点源由 Mihomo 加载。复用同一组关键词并保留订阅已有的排除条件。
  const providerExclude = `(?i:${BLOCKED_NODE.source})`;
  // 订阅代理源及其名称，用于动态收录更新后的节点。
  const proxyProviders = config['proxy-providers'] || {};
  // 生成 use 引用，保持订阅的代理源顺序。
  const providerNames = Object.keys(proxyProviders).map((name) => {
    // 保留节点源和过滤设置，必要时修复已删除组的下载引用。
    const provider = proxyProviders[name];
    if (provider.proxy) {
      provider.proxy = remap(provider.proxy);
      if (removed.has(provider.proxy) && !builtinNames.has(provider.proxy)) provider.proxy = 'DIRECT';
    }
    // Mihomo 用反引号分隔多条排除表达式，每条独立生效。
    const exclude = provider['exclude-filter'];
    if (!exclude) provider['exclude-filter'] = providerExclude;
    else if (!exclude.split('`').includes(providerExclude)) provider['exclude-filter'] = [exclude, providerExclude].join('`');
    if (!iniNames.has(name)) return name;

    // 选择一个尚未使用的代理源名称。
    let alias = `${name} (订阅)`;
    for (let suffix = 2; iniNames.has(alias) || Object.prototype.hasOwnProperty.call(proxyProviders, alias); suffix++) {
      alias = `${name} (订阅 ${suffix})`;
    }
    proxyProviders[alias] = provider;
    delete proxyProviders[name];
    return alias;
  });

  /**
   * 让静态节点和动态代理源按同一条 INI 表达式入组。
   */
  const nodeGroup = (name, type, filter, icon) => {
    // 不开启忽略大小写，以保留 INI 原正则的匹配范围。
    const re = new RegExp(filter);
    // 对动态源在运行时筛选，避免预先加入占位节点干扰测速和故障转移。
    const group = { name, type, icon: `${ICON_BASE}${icon}.png`, 'empty-fallback': EMPTY_POLICY };
    // 显式按订阅节点原顺序排列，fallback 使用这个顺序决定优先级。
    const names = proxies.filter((proxy) => re.test(proxy.name)).map((proxy) => proxy.name);
    if (names.length) group.proxies = names;
    if (providerNames.length) {
      group.use = providerNames;
      group.filter = filter;
      group['exclude-filter'] = providerExclude;
    } else if (!names.length) {
      group.proxies = [EMPTY_POLICY];
    }
    if (type !== 'select') {
      group.url = HEALTH_CHECK.url;
      group.interval = HEALTH_CHECK.interval;
      if (type === 'url-test') group.tolerance = HEALTH_CHECK.tolerance;
    }
    return group;
  };

  config['proxy-groups'] = [
    ...SELECTORS.map(([name, choices, icon]) => Array.isArray(choices)
      ? { name, type: 'select', icon: `${ICON_BASE}${icon}.png`, proxies: choices.slice() }
      : nodeGroup(name, 'select', choices, icon)),
    nodeGroup(AUTO, 'url-test', '(港|HK|hk|Hong Kong|HongKong|hongkong)', 'Auto'),
    ...REGIONS.map(([name, filter, icon]) => nodeGroup(name, 'fallback', filter, icon)),
  ];

  // 完全重建规则集和分流，保留 INI 指定的顺序。
  const ruleProviders = {};
  config.rules = RULES.map(([target, source]) => {
    if (source === '[]FINAL') return `MATCH,${target}`;
    if (source.startsWith('[]')) return `${source.slice(2)},${target}`;

    // 使用独立的规则集名称，缓存路径由 Mihomo 根据 URL 生成。
    const url = RULE_BASE + source;
    const name = `FlClash-myself-${source.slice(source.lastIndexOf('/') + 1, -5)}`;
    // 上游 .list 是 classical 文本，少量 URL-REGEX 条目由 Mihomo 跳过。
    ruleProviders[name] = {
      type: 'http',
      behavior: 'classical',
      format: 'text',
      url,
      interval: RULE_UPDATE_INTERVAL,
      proxy: RULE_DOWNLOAD_PROXY,
    };
    return `RULE-SET,${name},${target}`;
  });
  // 识别同名但来源不同的订阅规则集，避免 DNS 或嗅探引用悄悄改变含义。
  const originalRules = config['rule-providers'] || {};
  const usableRules = new Set(Object.keys(ruleProviders).filter((name) =>
    !originalRules[name] || originalRules[name].url === ruleProviders[name].url));

  /**
   * 清理已删除规则集的引用，保留普通项和复合引用中仍有效的规则集。
   */
  const cleanRuleRef = (entry) => {
    // 域名和地址集合允许在一个条目里引用多个规则集。
    const list = /^rule-set:(.*)$/i.exec(entry);
    if (list) {
      // 已保留的规则集沿用原有匹配顺序。
      const names = list[1].split(',').filter((name) => usableRules.has(name));
      return names.length ? `rule-set:${names.join(',')}` : null;
    }
    // Fake-IP 的规则模式使用 RULE-SET,名称,动作。
    const rule = /^\s*rule-set\s*,\s*([^,]+),/i.exec(entry);
    return rule && !usableRules.has(rule[1].trim()) ? null : entry;
  };

  // 只清理依赖旧规则集的条目，其他 DNS 和嗅探配置沿用订阅。
  for (const [settings, keys] of [
    [config.dns, ['fake-ip-filter', 'nameserver-policy', 'proxy-server-nameserver-policy']],
    [config.sniffer, ['force-domain', 'skip-domain', 'skip-src-address', 'skip-dst-address']],
  ]) {
    if (!settings) continue;
    for (const key of keys) {
      // DNS 策略把规则集写在键上，其他字段使用列表。
      const value = settings[key];
      if (Array.isArray(value)) {
        settings[key] = value.map(cleanRuleRef).filter((entry) => entry !== null);
      } else if (value) {
        // 多个策略清理后可能合并为同一个键，保留先匹配的服务器。
        const policy = new Map();
        for (const [entry, server] of Object.entries(value)) {
          // 删除无效键时同时移除对应的 DNS 服务器项。
          const cleaned = cleanRuleRef(entry);
          if (cleaned !== null && !policy.has(cleaned)) policy.set(cleaned, server);
        }
        settings[key] = Object.fromEntries(policy);
      }
    }
  }
  config['rule-providers'] = ruleProviders;
  delete config['sub-rules'];
  return config;
};
