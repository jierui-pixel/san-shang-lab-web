import { getAssessment, getQuotient, getTrainingItem, planCount } from './data';
import { getChatEndpoint, isModelReady, type ModelConfig } from './modelConfig';
import type {
  AssessmentMeta,
  AssessmentRecord,
  PracticeRecord,
  Question,
  QuestionKind,
  QuotientMeta,
  Tier,
} from './types';

export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export class AiError extends Error {
  code: string;
  status?: number;
  via?: 'proxy' | 'direct';

  constructor(message: string, code = 'AI_ERROR', status?: number, via?: 'proxy' | 'direct') {
    super(message);
    this.name = 'AiError';
    this.code = code;
    this.status = status;
    this.via = via;
  }
}

function extractDirectContent(data: unknown): string {
  const root = data as { choices?: Array<{ message?: { content?: unknown }; text?: string }> } | null;
  const choice = root?.choices?.[0];
  let content: unknown = choice?.message?.content;
  if (Array.isArray(content)) {
    content = content.map((part) => (typeof part === 'string' ? part : (part as { text?: string })?.text || '')).join('');
  }
  if (!content && typeof choice?.text === 'string') content = choice.text;
  return String(content || '').trim();
}

function errorMessage(data: unknown, fallback: string): string {
  const root = data as { error?: string | { message?: string }; message?: string; msg?: string } | null;
  if (typeof root?.error === 'string') return root.error;
  if (root?.error && typeof root.error === 'object' && root.error.message) return root.error.message;
  return root?.message || root?.msg || fallback;
}

async function requestProxy(
  config: ModelConfig,
  messages: ChatMessage[],
  temperature: number,
  maxTokens: number
): Promise<{ content: string; via: 'proxy' }> {
  let response: Response;
  try {
    response = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
        model: config.model,
        messages,
        temperature,
        max_tokens: maxTokens,
      }),
    });
  } catch {
    throw new AiError('当前站点没有可用的智能代理', 'PROXY_UNAVAILABLE');
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (response.ok || response.status === 404 || response.status === 405) {
      throw new AiError('当前站点以静态页面托管，没有可用的智能代理', 'PROXY_UNAVAILABLE');
    }
    throw new AiError(`代理返回异常（HTTP ${response.status}）`, 'PROXY_ERROR', response.status);
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new AiError('代理返回了无法解析的内容', 'PROXY_ERROR', response.status);
  }
  if (!response.ok) {
    throw new AiError(
      String(data.error || `模型服务请求失败（HTTP ${response.status}）`),
      String(data.code || 'PROXY_ERROR'),
      response.status,
      'proxy'
    );
  }
  const content = String(data.content || '').trim();
  if (!content) throw new AiError('模型返回了空内容', 'EMPTY_CONTENT', 502, 'proxy');
  return { content, via: 'proxy' };
}

async function requestDirect(
  config: ModelConfig,
  messages: ChatMessage[],
  temperature: number,
  maxTokens: number
): Promise<{ content: string; via: 'direct' }> {
  let endpoint: string;
  try {
    endpoint = getChatEndpoint(config.baseUrl);
  } catch {
    throw new AiError('接口地址格式不正确，需要以 https:// 开头的完整地址', 'INVALID_BASE_URL');
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 100000);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: false,
      }),
      signal: controller.signal,
    });
  } catch (error) {
    window.clearTimeout(timer);
    if ((error as Error)?.name === 'AbortError') {
      throw new AiError('等待模型响应超时，请稍后再试', 'TIMEOUT', 408, 'direct');
    }
    throw new AiError(
      '浏览器直连失败，可能被接口的跨域策略拦截。请使用本站代理部署（npm start），或选择允许浏览器跨域的接口。',
      'DIRECT_FAILED',
      undefined,
      'direct'
    );
  }
  window.clearTimeout(timer);

  const text = await response.text();
  let data: unknown = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (!response.ok) {
    throw new AiError(
      errorMessage(data, `模型接口返回 ${response.status}`),
      'DIRECT_ERROR',
      response.status,
      'direct'
    );
  }
  const content = extractDirectContent(data);
  if (!content) throw new AiError('模型返回了空内容，请检查模型名是否受支持。', 'EMPTY_CONTENT', 502, 'direct');
  return { content, via: 'direct' };
}

export async function requestChat(
  config: ModelConfig,
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number } = {}
): Promise<{ content: string; via: 'proxy' | 'direct' }> {
  if (!isModelReady(config)) throw new AiError('请先填写接口地址、模型名和 API Key。', 'NOT_CONFIGURED');
  const temperature = options.temperature ?? 0.5;
  const maxTokens = options.maxTokens ?? 1200;
  let proxyError: AiError | null = null;

  if (config.connection !== 'direct') {
    try {
      return await requestProxy(config, messages, temperature, maxTokens);
    } catch (error) {
      const err = error instanceof AiError ? error : new AiError('智能代理请求失败', 'PROXY_ERROR');
      const canFallback = config.connection === 'auto' && (err.code === 'PROXY_UNAVAILABLE' || err.code === 'HOST_NOT_ALLOWED');
      if (!canFallback) throw err;
      proxyError = err;
    }
  }

  try {
    return await requestDirect(config, messages, temperature, maxTokens);
  } catch (error) {
    if (proxyError && proxyError.code === 'HOST_NOT_ALLOWED' && error instanceof AiError && error.code === 'DIRECT_FAILED') {
      throw new AiError('这个自定义接口没有被本站代理放行，浏览器直连也未成功。请联系站点部署者将该域名加入代理允许列表。', error instanceof AiError ? error.code : 'DIRECT_FAILED');
    }
    throw error;
  }
}

export async function testModelConnection(config: ModelConfig): Promise<{ content: string; via: 'proxy' | 'direct' }> {
  return requestChat(
    config,
    [
      { role: 'system', content: '你是连接测试助手。无论用户说什么，都只回复四个字：连接成功。' },
      { role: 'user', content: '请完成连接测试。' },
    ],
    { temperature: 0, maxTokens: 256 }
  );
}

export function buildAssessmentBrief(record: AssessmentRecord): string {
  const result = record.result;
  const lines = [`测评：${record.name}（${record.code}）`];
  lines.push(`作答档位：${record.tier === 'detail' ? '详尽版' : '精简版'}`);

  if (result.mode === 'quotient') {
    lines.push(`综合得分：${result.overall}/100，落在「${result.level.label}」`);
    result.subs.forEach((sub) => lines.push(`- ${sub.name}：${sub.percent}/100（${sub.level.label}）`));
    lines.push(`相对最弱的子维度：${result.weakestName}`);
  } else if (result.mode === 'trait') {
    result.traits.forEach((trait) => {
      lines.push(`- ${trait.name}：${trait.percent}/100（${trait.label}）—— ${trait.text}`);
    });
    lines.push(`总结：${result.summary}`);
  } else if (result.mode === 'scale') {
    lines.push(`量表得分：${result.percent}/100，落在「${result.level.label}」`);
    lines.push(`解读：${result.level.text}`);
    if (result.level.advice) lines.push(`建议：${result.level.advice}`);
  } else if (result.mode === 'mbti') {
    lines.push(`类型：${result.type}`);
    result.axes.forEach((axis) => {
      lines.push(`- ${axis.axis}：${axis.leftName} ${axis.leftCount} / ${axis.rightName} ${axis.rightCount}，倾向${axis.pickedName}`);
    });
  }
  return lines.join('\n');
}

export async function generateAssessmentInsight(record: AssessmentRecord, config: ModelConfig): Promise<string> {
  const response = await requestChat(
    config,
    [
      {
        role: 'system',
        content:
          '你是一位温和、克制的中文自评结果解读者。请依据用户主动提供的测评数据写一段约 260 字的中文解读。结构必须为三段：第一段用一两句话概括整体画像，并说明这是“这次自评呈现出的倾向”；第二段点出一项具体优势和一项值得留意的相对短板，至少引用一个子维度或维度名称及分数；第三段给一条今天就能做的小行动，具体、可执行。不要作心理诊断或医疗建议，不要夸大为能力定论。不要使用 Markdown、标题或项目符号，只输出三段纯文本，段间空一行。',
      },
      {
        role: 'user',
        content: `【测评数据】\n${buildAssessmentBrief(record)}\n\n请写一份只针对这份结果的个性化解读。`,
      },
    ],
    { temperature: 0.55, maxTokens: 700 }
  );
  return response.content;
}

export async function generatePracticeReview(record: PracticeRecord, config: ModelConfig): Promise<string> {
  const evaluation = record.evaluation;
  const trainingItem = getTrainingItem(record.dim);
  const scene = trainingItem?.scenes.find((s) => s.key === record.sceneKey);
  const cues = [...evaluation.hits.map((h) => h.label), ...evaluation.misses.map((m) => m.label)];
  const reference = evaluation.model.say || evaluation.model.think || '';
  const lines = [
    `训练项：${record.dimName}`,
    `情境：${record.sceneName}`,
    `题目：${record.questionTitle}`,
    ...(scene?.question ? [`情境原文：${scene.question.scene}`, `你的任务：${scene.question.task}`] : []),
    `我的回答：${record.answer}`,
    `本地评分要点：${cues.join('、') || '无'}`,
    `本地评分：${evaluation.score}/100（${evaluation.level.label}）`,
  ];
  if (reference) lines.push(`可参考的示范：${reference}`);
  const content = await requestChat(
    config,
    [
      {
        role: 'system',
        content:
          '你是一位务实、友善的中文情境训练教练。请评价下面这位学习者的回答。用约 220 字给出反馈，结构为：先指出一句“你具体做到了什么”（引用对方的原话或动作）；再指出“还差的关键一步”；最后给出一版更合适的示范说法或做法。不要空泛地说“多沟通”“要自信”。不要作心理诊断。不要使用 Markdown、标题或符号列表，只输出纯文本。',
      },
      {
        role: 'user',
        content: `【情境训练】\n${lines.join('\n')}\n\n请给出针对这段回答的点评和示范。`,
      },
    ],
    { temperature: 0.5, maxTokens: 650 }
  );
  return content.content;
}

function parseJsonArray(content: string): unknown[] {
  let cleaned = content.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
  if (!cleaned) throw new AiError('智能服务返回了空内容', 'AI_EMPTY');
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('[');
    const end = cleaned.lastIndexOf(']');
    if (start !== -1 && end > start) {
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        parsed = null;
      }
    }
    if (parsed === null) {
      const objStart = cleaned.indexOf('{');
      const objEnd = cleaned.lastIndexOf('}');
      if (objStart !== -1 && objEnd > objStart) {
        try {
          const obj = JSON.parse(cleaned.slice(objStart, objEnd + 1)) as { questions?: unknown };
          if (Array.isArray(obj.questions)) parsed = obj.questions;
        } catch {
          parsed = null;
        }
      }
    }
  }
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { questions?: unknown[] }).questions)) {
    return (parsed as { questions: unknown[] }).questions;
  }
  throw new AiError('智能服务返回的题目不是有效的 JSON 数组，请再试一次。', 'AI_BAD_JSON');
}

function roundRobin(keys: string[], count: number): string[] {
  const list: string[] = [];
  for (let i = 0; i < count; i += 1) list.push(keys[i % keys.length]);
  return list;
}

function buildQuestionPrompt(
  kind: QuestionKind,
  meta: QuotientMeta | AssessmentMeta,
  count: number,
  groups: string[]
): { system: string; user: string; isMbti: boolean } {
  const isMbti = kind === 'assess' && (meta as AssessmentMeta).mode === 'mbti';
  const system =
    '你是一位中文自评量表出题助手。只输出严格合法的 JSON 数组，不要输出代码块、解释或任何额外文字。题目要具体、清楚、没有诱导性，同一份题不要重复。';
  const lines = ['【出题任务】', `测评名称：${meta.name}`, `题量：${count}`];
  let groupText = '';

  if (kind === 'quotient') {
    const qmeta = meta as QuotientMeta;
    const names = groups.map((key) => qmeta.subs.find((s) => s.key === key)?.name || key);
    groupText = `题目按以下子维度循环排列，第 1 题属于「${names[0]}」，第 2 题属于「${names[1]}」，依次循环。\n子维度循环：${names.join(' → ')}`;
    lines.push('题型：五级自评陈述。JSON 的每个元素格式必须是 {"text":"第一人称自我描述陈述"}。题干用“我”开头，只描述一个具体行为或想法，避免双重否定和“总是/从不”这类极端措辞。');
  } else if (isMbti) {
    const ameta = meta as AssessmentMeta;
    const axes = ameta.intro.axes || [];
    const axisByKey = new Map(axes.map((a) => [a.axis, a]));
    const descriptions = groups.map((key) => {
      const axis = axisByKey.get(key);
      if (!axis) return key;
      return `${axis.axis} ${axis.leftName}(${axis.left}) ↔ ${axis.rightName}(${axis.right})`;
    });
    groupText = `题目按以下偏好轴循环排列，第 1 题测第 1 个轴，依次循环：${descriptions.join(' → ')}。`;
    lines.push('题型：MBTI 情境二选一。每个元素格式必须是 {"text":"具体生活或学习场景", "left":"更偏向左边的选项", "right":"更偏向右边的选项"}。left 对应循环中的左侧，right 对应右侧，不要写出字母，不要暗示哪边更好。');
  } else if ((meta as AssessmentMeta).mode === 'trait') {
    const ameta = meta as AssessmentMeta;
    const names = groups.map((key) => ameta.traits.find((t) => t.key === key)?.name || key);
    groupText = `题目按以下特质循环排列，第 1 题属于「${names[0]}」，依次循环：${names.join(' → ')}。`;
    lines.push('题型：五级自评陈述。JSON 的每个元素格式必须是 {"text":"第一人称自我描述陈述"}。题干用“我”开头，只描述一个具体行为或想法，避免双重否定和“总是/从不”这类极端措辞。');
  } else {
    groupText = '所有题目都围绕同一份单量表，不区分维度。';
    lines.push('题型：五级自评陈述。JSON 的每个元素格式必须是 {"text":"第一人称自我描述陈述"}。题干用“我”开头，只描述一个具体状态或行为，避免双重否定和“总是/从不”这类极端措辞。');
  }

  lines.push(groupText, `输出：恰好 ${count} 个元素的 JSON 数组，不要包含其他文字。`);
  return { system, user: lines.join('\n'), isMbti };
}

export async function generateAiQuestions(
  kind: QuestionKind,
  id: string,
  tier: Tier,
  config: ModelConfig
): Promise<Question[]> {
  const quotientMeta = kind === 'quotient' ? getQuotient(id) : undefined;
  const assessmentMeta = kind === 'assess' ? getAssessment(id) : undefined;
  const meta = quotientMeta || assessmentMeta;
  if (!meta) throw new AiError('没有找到这项测评', 'NOT_FOUND');

  const count = (kind === 'quotient' ? planCount('quotient', id) : planCount('assess', id))[tier];
  if (count > 24) throw new AiError('智能出题目前支持 24 题以内的档位，请切换为精简档。', 'TOO_MANY_QUESTIONS');

  let groups: string[];
  if (kind === 'quotient') {
    groups = roundRobin((meta as QuotientMeta).subs.map((s) => s.key), count);
  } else {
    const ameta = meta as AssessmentMeta;
    if (ameta.mode === 'mbti') {
      groups = roundRobin(ameta.intro.axes.map((a) => a.axis), count);
    } else if (ameta.mode === 'trait') {
      groups = roundRobin(ameta.traits.map((t) => t.key), count);
    } else {
      groups = Array.from({ length: count }, () => 'scale');
    }
  }

  const prompt = buildQuestionPrompt(kind, meta, count, groups);
  const response = await requestChat(
    config,
    [
      { role: 'system', content: prompt.system },
      { role: 'user', content: prompt.user },
    ],
    { temperature: 0.72, maxTokens: Math.min(6500, 700 + count * 230) }
  );
  const items = parseJsonArray(response.content);
  if (items.length < count) {
    throw new AiError(`智能服务只返回了 ${items.length} 道题（需要 ${count} 道），请再试一次。`, 'AI_TOO_FEW');
  }

  const stamp = Date.now();
  const questions: Question[] = [];
  for (let i = 0; i < count; i += 1) {
    const item = items[i];
    const obj = typeof item === 'string' ? { text: item } : (item as Record<string, unknown>);
    const text = String(obj?.text || '').trim();
    if (text.length < 6) throw new AiError('智能服务返回的题目内容不完整，请再试一次。', 'AI_BAD_ITEM');
    const qid = `ai_${stamp}_${i + 1}`;

    if (kind === 'quotient') {
      questions.push({ id: qid, sub: groups[i], text, reverse: false });
    } else {
      const ameta = meta as AssessmentMeta;
      if (ameta.mode === 'mbti') {
        const leftText = String(obj.left || '').trim();
        const rightText = String(obj.right || '').trim();
        if (leftText.length < 2 || rightText.length < 2) {
          throw new AiError('智能服务返回的二选一选项不完整，请再试一次。', 'AI_BAD_OPTION');
        }
        const axis = ameta.intro.axes.find((a) => a.axis === groups[i]);
        if (!axis) throw new AiError('智能出题的偏好轴不完整。', 'AI_BAD_AXIS');
        questions.push({
          id: qid,
          axis: axis.axis,
          text,
          options: [
            { label: leftText, value: axis.left },
            { label: rightText, value: axis.right },
          ],
        });
      } else if (ameta.mode === 'trait') {
        questions.push({ id: qid, trait: groups[i], text, reverse: false });
      } else {
        questions.push({ id: qid, text, reverse: false });
      }
    }
  }
  return questions;
}
