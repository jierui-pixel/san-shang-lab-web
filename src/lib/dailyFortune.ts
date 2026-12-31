/**
 * 每日运势算法模块
 * ------------------------------------------------------------
 * 计算全部在浏览器本地完成，不联网、不上传出生信息。
 * 采用的传统算法与参考依据：
 * 1. 四柱八字：复用项目内置的 fortune-engine（节气定月、日柱以儒略日推算）。
 * 2. 日主旺衰与喜用神：按《滴天髓》《子平真诠》的扶抑思路——“旺者宜泄宜克，弱者宜生宜扶”，
 *    以同类（比劫）+ 生我（印星）在全盘五行中的占比判断日主偏旺、偏弱或中和。
 *    中和时按“损有余而补不足”取盘中最弱的五行作为喜用。
 * 3. 建除十二神：按《协纪辨方书》的月建起建日法——以今日月支为“建”，顺排十二神，得今日宜忌氛围。
 * 4. 幸运色 / 幸运方位 / 幸运饰品：按五行属性对应五色、五方与常见材质。
 * 5. 幸运数字：按河图五行生成数——天一生水、地六成之；地二生火、天七成之；天三生木、地八成之；
 *    地四生金、天九成之；天五生土、地十成之。
 * 6. 幸运字母：字母没有古代对应法，这里采用透明可复算的现代规则——按 A–Z 序数依次配
 *    木、火、土、金、水并循环，取今日喜用五行对应的字母。
 * 7. 今日寄语与避雷提醒：由“今日天干与日主的关系（十神）+ 今日建除十二神”组合生成，
 *    同一日期、同一出生信息的结果固定可复现。
 */

import fortuneEngine from '../vendor/fortune-engine.js';

// 项目里的占卜引擎是打包后的纯函数库，没有逐函数的类型声明，这里统一按 any 调用
const F: any = fortuneEngine;

/** 五行键 */
export type FiveElement = 'wood' | 'fire' | 'earth' | 'metal' | 'water';

/** 每日运势需要的用户出生信息 */
export interface FortuneBirth {
  date: string;
  time: string;
  gender: 'male' | 'female';
  city: string;
}

/** 城市经纬度表：出生地用于真太阳时校正，今日排盘也沿用同一坐标 */
export interface FortuneCity {
  name: string;
  lon: number;
  lat: number;
}

export const FORTUNE_CITIES: FortuneCity[] = [
  { name: '成都', lon: 104.1, lat: 30.7 },
  { name: '北京', lon: 116.4, lat: 39.9 },
  { name: '上海', lon: 121.5, lat: 31.2 },
  { name: '广州', lon: 113.3, lat: 23.1 },
  { name: '深圳', lon: 114.1, lat: 22.5 },
  { name: '重庆', lon: 106.6, lat: 29.6 },
  { name: '杭州', lon: 120.2, lat: 30.3 },
  { name: '南京', lon: 118.8, lat: 32.1 },
  { name: '武汉', lon: 114.3, lat: 30.6 },
  { name: '西安', lon: 108.9, lat: 34.3 },
  { name: '天津', lon: 117.2, lat: 39.1 },
  { name: '苏州', lon: 120.6, lat: 31.3 },
  { name: '长沙', lon: 113.0, lat: 28.2 },
  { name: '郑州', lon: 113.6, lat: 34.7 },
  { name: '青岛', lon: 120.4, lat: 36.1 },
  { name: '厦门', lon: 118.1, lat: 24.5 },
  { name: '昆明', lon: 102.7, lat: 25.0 },
  { name: '哈尔滨', lon: 126.6, lat: 45.8 },
  { name: '乌鲁木齐', lon: 87.6, lat: 43.8 },
  { name: '拉萨', lon: 91.1, lat: 29.7 },
];

/** 五行的中文名 */
const ELEMENT_NAME: Record<FiveElement, string> = {
  wood: '木', fire: '火', earth: '土', metal: '金', water: '水',
};

/** 五行相生：木生火、火生土、土生金、金生水、水生木 */
const GENERATES: Record<FiveElement, FiveElement> = {
  wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood',
};

/** 五行相克：木克土、土克水、水克火、火克金、金克木 */
const CONTROLS: Record<FiveElement, FiveElement> = {
  wood: 'earth', earth: 'water', water: 'fire', fire: 'metal', metal: 'wood',
};

/** 十天干对应五行：甲乙木、丙丁火、戊己土、庚辛金、壬癸水 */
function stemElement(gan: string): FiveElement {
  if ('甲乙'.includes(gan)) return 'wood';
  if ('丙丁'.includes(gan)) return 'fire';
  if ('戊己'.includes(gan)) return 'earth';
  if ('庚辛'.includes(gan)) return 'metal';
  return 'water';
}

/** 取“生我”的五行（印星）：如木日主得水生，则水为印 */
function resourceOf(element: FiveElement): FiveElement {
  return (Object.keys(GENERATES) as FiveElement[]).find((key) => GENERATES[key] === element) || element;
}

/** 取“我生”的五行（食伤） */
function outputOf(element: FiveElement): FiveElement {
  return GENERATES[element];
}

/** 取“我克”的五行（财星） */
function wealthOf(element: FiveElement): FiveElement {
  return CONTROLS[element];
}

/** 取“克我”的五行（官杀） */
function officerOf(element: FiveElement): FiveElement {
  return (Object.keys(CONTROLS) as FiveElement[]).find((key) => CONTROLS[key] === element) || element;
}

/** 去掉重复项，保持原有顺序 */
function uniq<T>(list: T[]): T[] {
  return list.filter((item, index) => list.indexOf(item) === index);
}

/** 两位数补零 */
function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 把 YYYY-MM-DD 拆成数字；格式不合法时返回 null */
function parseDate(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/** 把 HH:mm 拆成小时与分钟；没填时间默认按中午 12:00 处理（时柱仅供参考） */
function parseTime(value: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value || '');
  if (!match) return { hour: 12, minute: 0 };
  const hour = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.min(59, Math.max(0, Number(match[2])));
  return { hour, minute };
}

/** 按城市名取经纬度，找不到时回落到成都 */
export function cityOf(name: string): FortuneCity {
  return FORTUNE_CITIES.find((city) => city.name === name) || FORTUNE_CITIES[0];
}

/** 判断用户的出生信息是否已填写完整，可用于决定显示表单还是运势 */
export function hasBirthInfo(profile: { birthDate?: string; birthTime?: string; birthGender?: string; birthCity?: string }): boolean {
  return Boolean(profile.birthDate && parseDate(profile.birthDate) && profile.birthGender);
}

/** 从个人资料里取出出生信息；缺省给成都、女、午时，方便首次未填时也能兜底 */
export function birthFromProfile(profile: { birthDate?: string; birthTime?: string; birthGender?: string; birthCity?: string }): FortuneBirth {
  return {
    date: profile.birthDate || '',
    time: profile.birthTime || '12:00',
    gender: profile.birthGender === 'male' ? 'male' : 'female',
    city: profile.birthCity || '成都',
  };
}

/** 建除十二神：顺序固定为 建、除、满、平、定、执、破、危、成、收、开、闭 */
const BUILD_GODS = [
  { name: '建', mood: '适合立计划、开个头', taboo: '忌临时改计划、冲动开新坑' },
  { name: '除', mood: '适合大扫除、清旧账', taboo: '忌拖泥带水、翻旧账' },
  { name: '满', mood: '适合收尾、享受已有成果', taboo: '忌暴饮暴食、得意忘形' },
  { name: '平', mood: '适合按部就班、做日常事', taboo: '忌冒进和临时起意' },
  { name: '定', mood: '适合做决定、定下约定', taboo: '忌反复纠结、临时变卦' },
  { name: '执', mood: '适合守原则、把承诺做实', taboo: '忌钻牛角尖、硬碰硬' },
  { name: '破', mood: '适合拆旧习、及时止损', taboo: '忌大额消费、签约和远行' },
  { name: '危', mood: '适合放慢一步、多检查', taboo: '忌冒险、熬夜和逞强' },
  { name: '成', mood: '适合把事做完、谈成合作', taboo: '忌贪多求快、半途而废' },
  { name: '收', mood: '适合盘点收尾、回笼资源', taboo: '忌盲目开新事、大手大脚' },
  { name: '开', mood: '适合开启新事、沟通表达', taboo: '忌口无遮拦、轻率承诺' },
  { name: '闭', mood: '适合独处充电、整理内心', taboo: '忌勉强社交、冲动决策' },
];

/** 五行对应的幸运色（名称 + 色值，用于手账上的色点） */
const LUCKY_COLORS: Record<FiveElement, { name: string; hex: string; soft: string }> = {
  wood: { name: '竹青', hex: '#5c8d6b', soft: '#e3efe5' },
  fire: { name: '朱砂红', hex: '#c9553d', soft: '#f8e4dd' },
  earth: { name: '暖姜黄', hex: '#c79a4e', soft: '#f7eeda' },
  metal: { name: '香槟金', hex: '#c9aa6b', soft: '#f6f0e1' },
  water: { name: '黛蓝', hex: '#3f6288', soft: '#e3ebf4' },
};

/** 五行对应的幸运方位：木东、火南、土西南、金西、水北 */
const LUCKY_DIRECTIONS: Record<FiveElement, string> = {
  wood: '正东方', fire: '正南方', earth: '西南方', metal: '正西方', water: '正北方',
};

/** 河图五行生成数：每组第一个为生数、第二个为成数 */
const HETU_NUMBERS: Record<FiveElement, [number, number]> = {
  water: [1, 6], fire: [2, 7], wood: [3, 8], metal: [4, 9], earth: [5, 10],
};

/** 幸运饰品：同一五行准备两件常见材质的小物，按日期轮换 */
const LUCKY_ACCESSORIES: Record<FiveElement, { name: string; note: string }[]> = {
  wood: [
    { name: '绿檀木手串', note: '木属性，温润养眼' },
    { name: '青玉小挂坠', note: '木色系，清雅不张扬' },
  ],
  fire: [
    { name: '红绳手链', note: '火属性，一点暖意提气' },
    { name: '南红玛瑙耳饰', note: '暖色系，衬气色' },
  ],
  earth: [
    { name: '黄水晶手串', note: '土属性，稳重踏实' },
    { name: '陶土小吊坠', note: '土色系，朴素耐看' },
  ],
  metal: [
    { name: '细银手镯', note: '金属性，干净利落' },
    { name: '简约金属腕表', note: '金气收束，提醒守时' },
  ],
  water: [
    { name: '黑曜石手串', note: '水属性，沉静收敛' },
    { name: '海蓝宝小挂件', note: '水色系，柔和清爽' },
  ],
};

/** 今日天干五行与日主的关系（十神五类） */
type RelationKey = 'peer' | 'resource' | 'output' | 'wealth' | 'officer';

/** 十神五类对应的今日寄语（每种两句，按日期轮换） */
const RELATION_MESSAGES: Record<RelationKey, string[]> = {
  resource: [
    '今天适合慢下来补一补，读书、请教和整理，都会让你更踏实。',
    '今天适合向内充电，把没想通的事放一放，答案会自己浮上来。',
  ],
  peer: [
    '今天适合找同频的人一起推进，把想法说出来，路会更好走。',
    '今天适合和伙伴并肩做事，一个人纠结不如两个人商量。',
  ],
  output: [
    '今天适合表达和输出，把心里的想法写下来，灵感会顺着笔尖流出来。',
    '今天适合动手做点喜欢的事，先完成再完美，状态会越做越顺。',
  ],
  wealth: [
    '今天适合处理具体的事，先抓住最要紧的一件，收获会一点点显出来。',
    '今天适合整理资源和账目，把力气花在看得见回报的地方。',
  ],
  officer: [
    '今天适合面对规则和期限，把任务拆成小步走，压力也能变成推力。',
    '今天适合稳住节奏，先把该做的事做好，不必一口气扛下全部。',
  ],
};

/** 十神五类对应的避雷提醒（每种两句，按日期轮换） */
const RELATION_WARNINGS: Record<RelationKey, string[]> = {
  resource: [
    '别把准备当拖延，资料够用就先动手。',
    '别一个人闷着想太久，适度求助不丢人。',
  ],
  peer: [
    '别在比较里消耗自己，钱和时间都别冲动分摊。',
    '别为了合群勉强答应，先照顾好自己的节奏。',
  ],
  output: [
    '说话别图痛快，重要的话留三分余地。',
    '别三分钟热度，灵感落地还需要一点耐心。',
  ],
  wealth: [
    '别被促销和琐事分心，量入为出。',
    '别为了小利耗掉大块时间，先看长远。',
  ],
  officer: [
    '别对自己太苛刻，今天不适合硬扛所有压力。',
    '别把别人的期待都背在身上，先做好眼前一件。',
  ],
};

/** 按五行相生链条找出今日天干与日主的关系 */
function relationOf(todayElement: FiveElement, dayMasterElement: FiveElement): RelationKey {
  if (todayElement === dayMasterElement) return 'peer';
  if (GENERATES[todayElement] === dayMasterElement) return 'resource';
  if (GENERATES[dayMasterElement] === todayElement) return 'output';
  if (CONTROLS[dayMasterElement] === todayElement) return 'wealth';
  return 'officer';
}

/** 十神关系的展示名称 */
function relationLabel(relation: RelationKey): string {
  return ({ peer: '比劫', resource: '印星', output: '食伤', wealth: '财星', officer: '官杀' } as Record<RelationKey, string>)[relation];
}

/** 完整的每日运势结果 */
export interface DailyFortuneResult {
  /** 今天的公历日期文案，如“12月30日 · 星期三” */
  dateLabel: string;
  /** 今日干支，如“甲子” */
  dayPillar: string;
  /** 今日月柱，如“庚子” */
  monthPillar: string;
  /** 建除十二神名称，如“收” */
  buildGod: string;
  /** 建除今日氛围 */
  buildMood: string;
  /** 日主天干与五行，如“乙木” */
  dayMaster: string;
  /** 日主五行 */
  dayMasterElement: FiveElement;
  /** 日主旺衰与喜用说明 */
  strengthLabel: string;
  /** 喜用五行（按优先顺序） */
  favorable: FiveElement[];
  /** 今日天干与日主的关系 */
  relation: string;
  /** 今日顺遂度：顺 / 稳 */
  tone: '顺' | '稳';
  /** 今日寄语 */
  message: string;
  /** 避雷提醒 */
  warning: string;
  /** 今日幸运色 */
  luckyColor: { name: string; hex: string; soft: string; element: string };
  /** 今日幸运数字 */
  luckyNumber: { value: number; element: string; note: string };
  /** 今日幸运方位 */
  luckyDirection: { value: string; element: string };
  /** 今日幸运字母 */
  luckyLetter: { value: string; element: string };
  /** 今日幸运饰品 */
  luckyAccessory: { name: string; note: string; element: string };
  /** 算法依据短说明，供页脚与折叠卡展示 */
  basis: string[];
}

/**
 * 计算指定日期与出生信息的每日运势。
 * @param date 目标日期（默认今天，按用户本地时间取年月日）
 * @param birth 用户出生信息
 */
export function computeDailyFortune(date: Date, birth: FortuneBirth): DailyFortuneResult | null {
  // 出生日期不合法时无法排盘，返回 null 让页面继续显示输入表单
  const birthDate = parseDate(birth.date);
  if (!birthDate) return null;
  const birthTime = parseTime(birth.time);
  const city = cityOf(birth.city);

  // 1. 用占卜引擎按出生日期、时间、城市经纬度排四柱，并计算五行占比
  const birthInput = {
    year: birthDate.year,
    month: birthDate.month,
    day: birthDate.day,
    hour: birthTime.hour,
    minute: birthTime.minute,
    gender: birth.gender,
    city: city.name,
    longitude: city.lon,
    latitude: city.lat,
  };
  const birthPillars = F.baziPillars.computePillars(birthInput);
  const wuxing = F.baziWuxing.computeWuxing(birthPillars);
  const dayMasterElement = wuxing.dayMaster.element as FiveElement;
  const birthDayIndex = birthPillars.pillars.day.index60 as number;

  // 2. 用同一引擎排今日四柱：中午 12 点取日柱与月柱，避开子时换日与早晚边界
  const todayInput = {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: 12,
    minute: 0,
    gender: 'male' as const,
    city: city.name,
    longitude: city.lon,
    latitude: city.lat,
  };
  const todayPillars = F.baziPillars.computePillars(todayInput);
  const todayDay = todayPillars.pillars.day;
  const todayMonth = todayPillars.pillars.month;
  const todayDayIndex = todayDay.index60 as number;
  const todayElement = stemElement(todayDay.gan);

  // 3. 日主扶抑：同类（比劫）+ 生我（印星）占比 >= 56% 判偏旺，< 44% 判偏弱，其余按中和处理
  const percents = (wuxing.percents || {}) as Record<FiveElement, number>;
  const same = dayMasterElement;
  const resource = resourceOf(dayMasterElement);
  const output = outputOf(dayMasterElement);
  const wealth = wealthOf(dayMasterElement);
  const officer = officerOf(dayMasterElement);
  const support = (percents[same] || 0) + (percents[resource] || 0);

  let strengthLabel = '';
  let favorable: FiveElement[] = [];
  if (support < 44) {
    // 身弱：宜生宜扶，先取印星生身，再取比劫帮身
    strengthLabel = '身偏弱 · 喜印比生扶';
    favorable = uniq([resource, same]);
  } else if (support > 56) {
    // 身旺：宜泄宜克，先取食伤泄秀，再取财星耗身、官杀制身
    strengthLabel = '身偏旺 · 喜食伤财官疏泄';
    favorable = uniq([output, wealth, officer]);
  } else {
    // 中和：损有余补不足，取全盘最弱的两个五行补足
    const ordered = (Object.keys(ELEMENT_NAME) as FiveElement[]).sort((a, b) => (percents[a] || 0) - (percents[b] || 0));
    strengthLabel = '五行中和 · 取偏弱五行补足';
    favorable = ordered.slice(0, 2);
  }
  // 兜底：至少有一个喜用五行
  if (!favorable.length) favorable = [same];

  // 4. 建除十二神：以今日月支为“建”，数到今日日支，得到 0-11 的序号
  const buildIndex = ((todayDay.zhiIndex - todayMonth.zhiIndex) % 12 + 12) % 12;
  const buildGod = BUILD_GODS[buildIndex] || BUILD_GODS[0];

  // 5. 今日天干与日主的关系（十神五类），用于寄语、提醒与顺遂度
  const relation = relationOf(todayElement, dayMasterElement);
  const favorableToday = favorable.includes(todayElement);
  const tone: '顺' | '稳' = favorableToday ? '顺' : '稳';
  const variant = (todayDayIndex + birthDayIndex) % 2;
  const relationMessage = RELATION_MESSAGES[relation][variant];
  const relationWarning = RELATION_WARNINGS[relation][variant];
  // 寄语合并为一句完整的话：去掉前一句末尾句号，用逗号接上今日建除氛围
  const message = `${relationMessage.replace(/[。！]$/, '')}，${buildGod.mood}。`;
  // 避雷提醒先点出今日建除忌宜，再补一句十神提醒
  const warning = `今日${buildGod.name}日，${buildGod.taboo}；${relationWarning}`;

  // 6. 今日幸运五行：在喜用五行之间按“今日日序 + 出生日序”轮换，保证每天手账有变化又有依据
  const luckyElement = favorable[(todayDayIndex + birthDayIndex) % favorable.length];

  // 7. 幸运色、方位、饰品按幸运五行取对应项；饰品二选一按日期轮换
  const color = LUCKY_COLORS[luckyElement];
  const accessories = LUCKY_ACCESSORIES[luckyElement];
  const accessory = accessories[(todayDayIndex + birthDayIndex) % accessories.length];
  const direction = LUCKY_DIRECTIONS[luckyElement];

  // 8. 幸运数字取河图五行生成数：生数与成数按日期奇偶轮换
  const numberPair = HETU_NUMBERS[luckyElement];
  const luckyNumber = numberPair[(todayDayIndex + birthDayIndex) % 2];
  const numberNote = luckyNumber === numberPair[1] ? '成数' : '生数';

  // 9. 幸运字母：A–Z 按序数配木火土金水循环，取幸运五行对应的候选字母后按日期轮换
  const letterOrder: FiveElement[] = ['wood', 'fire', 'earth', 'metal', 'water'];
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const letterCandidates = alphabet.filter((_, index) => letterOrder[index % 5] === luckyElement);
  const luckyLetter = letterCandidates[(todayDayIndex + birthDayIndex) % letterCandidates.length];

  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const dateLabel = `${date.getMonth() + 1}月${date.getDate()}日 · ${weekdays[date.getDay()]}`;

  return {
    dateLabel,
    dayPillar: todayDay.name,
    monthPillar: todayMonth.name,
    buildGod: buildGod.name,
    buildMood: buildGod.mood,
    dayMaster: `${wuxing.dayMaster.gan}${ELEMENT_NAME[dayMasterElement]}`,
    dayMasterElement,
    strengthLabel,
    favorable,
    relation: relationLabel(relation),
    tone,
    message,
    warning,
    luckyColor: { name: color.name, hex: color.hex, soft: color.soft, element: ELEMENT_NAME[luckyElement] },
    luckyNumber: { value: luckyNumber, element: ELEMENT_NAME[luckyElement], note: numberNote },
    luckyDirection: { value: direction, element: ELEMENT_NAME[luckyElement] },
    luckyLetter: { value: luckyLetter, element: ELEMENT_NAME[luckyElement] },
    luckyAccessory: { name: accessory.name, note: accessory.note, element: ELEMENT_NAME[luckyElement] },
    basis: [
      '四柱排盘：节气定月、儒略日推日柱（项目内置 fortune-engine）',
      '日主与喜用：《滴天髓》《子平真诠》扶抑取用，旺者宜泄宜克、弱者宜生宜扶',
      '建除十二神：《协纪辨方书》月建起建日，顺排建、除、满、平、定、执、破、危、成、收、开、闭',
      '幸运数字：河图五行生成数（一六水、二七火、三八木、四九金、五十土）',
      '幸运色与方位：五行配五色五方（木青东、火赤南、土黄中、金白西、水黑北）',
      '幸运字母：A–Z 序数按木火土金水循环配五行（现代透明规则）',
    ],
  };
}

/** 用于页面展示的今日日期字符串 */
export function todayKey(date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
