#!/usr/bin/env node
/**
 * 仅用于本地测试的 OpenAI 兼容模拟接口。
 * 例：node scripts/mock-openai.mjs  → http://127.0.0.1:48999/v1
 * 它不会真正调用任何模型，也不用于生产环境。
 */
import http from 'node:http';

const port = Number(process.env.MOCK_PORT || 48999);

function contentFor(messages) {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
  const user = messages.filter((m) => m.role === 'user').map((m) => m.content).join('\n');

  if (system.includes('连接测试助手')) return '连接成功';
  if (system.includes('中文自评量表出题助手')) {
    const count = Number((user.match(/题量：(\d+)/) || [])[1] || 5);
    const isMbti = user.includes('MBTI 情境二选一');
    const list = Array.from({ length: count }, (_, i) => isMbti
      ? {
          text: `智能测试情境 ${i + 1}：社团要临时调整周末活动安排，你会先怎么参与？`,
          left: '先把想到的新安排说出来，再听大家补充',
          right: '先把大家的想法听完，再慢慢整理自己的方案',
        }
      : {
          text: `智能测试题 ${i + 1}：面对一个没做过的小任务，我会先弄清最关键的下一步。`,
        });
    return JSON.stringify(list);
  }
  if (system.includes('自评结果解读者')) {
    return '这次自评呈现出的倾向是：你已经开始留意自己的做事方式，也会在行动前多确认一步。\n\n你比较突出的地方，是能把问题拆开、把想法说清楚；相对需要补的，是在被临时打断后及时回到原来的计划上。\n\n今天可以先做一件小事：把眼下最想推进的任务拆成三步，只开始第一步，并把手机放到看不见的地方。';
  }
  if (system.includes('情境训练教练')) {
    return '你具体做到了先说明事实，再提出自己的请求，这让对方知道接下来该怎么做。\n\n还可以补上时间点：把“希望以后注意”改成“这次讨论结束后，你能把分工发到群里吗”。\n\n更合适的说法是：“刚才的分工和我理解的不一样。我想先确认我的部分，再看要不要调整，我们能在今天放学前对一下吗？”';
  }
  return '连接成功';
}

const server = http.createServer((req, res) => {
  if (req.method !== 'POST' || !/\/chat\/completions$/.test(req.url || '')) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: { message: 'Not Found' } }));
    return;
  }
  let raw = '';
  req.on('data', (chunk) => (raw += chunk));
  req.on('end', () => {
    if (!req.headers.authorization || !req.headers.authorization.startsWith('Bearer ')) {
      res.statusCode = 401;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: { message: 'Missing API Key' } }));
      return;
    }
    try {
      const body = JSON.parse(raw || '{}');
      const content = contentFor(Array.isArray(body.messages) ? body.messages : []);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({
        id: 'chatcmpl-mock-' + Date.now(),
        object: 'chat.completion',
        model: body.model || 'mock-model',
        choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 12, completion_tokens: 30, total_tokens: 42 },
      }));
    } catch (error) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: { message: error instanceof Error ? error.message : 'Bad Request' } }));
    }
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Mock OpenAI server ready: http://127.0.0.1:${port}/v1`);
});
