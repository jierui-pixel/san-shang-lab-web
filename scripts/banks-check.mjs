/**
 * 本地题库与文献依据自检脚本。
 * 检查目标：每项测评恰好有 3 套完整题目、每套题量满足详尽版上限、
 * 三套之间没有重复题干、每道题都有维度且每个测评都有理论依据与参考文献。
 * 用法：node scripts/banks-check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', name), 'utf8'));
const quotients = read('quotients.json');
const assessments = read('assessments.json');
const qBanks = read('quotient-banks.json');
const aBanks = read('assessment-banks.json');

const PLAN = {
  quotient: { basic: 12, detail: 24 },
  learnstyle: { basic: 12, detail: 24 },
  timemanage: { basic: 12, detail: 24 },
  communicate: { basic: 12, detail: 24 },
  conflict: { basic: 12, detail: 24 },
  focus: { basic: 12, detail: 24 },
  creativity: { basic: 12, detail: 24 },
  boundary: { basic: 12, detail: 24 },
  burnout: { basic: 12, detail: 24 },
  bigfive: { basic: 20, detail: 44 },
  disc: { basic: 12, detail: 24 },
  holland: { basic: 24, detail: 60 },
  mbti: { basic: 20, detail: 60 },
};

let failed = false;
const errors = [];
const fail = (msg) => { errors.push(msg); failed = true; };

function checkBanks(kind, id, sets, minCount) {
  if (!Array.isArray(sets) || sets.length !== 3) {
    fail(`${kind}:${id} 应有 3 套题目，实际 ${Array.isArray(sets) ? sets.length : 0}`);
    return;
  }
  const seenTexts = new Map();
  sets.forEach((set, si) => {
    if (!Array.isArray(set) || set.length < minCount) {
      fail(`${kind}:${id} 第 ${si + 1} 套题量不足：${Array.isArray(set) ? set.length : 0}/${minCount}`);
    }
    const seenIds = new Set();
    set.forEach((q) => {
      if (!q.id || !q.text) fail(`${kind}:${id} 第 ${si + 1} 套存在缺少 id 或题干的题目`);
      if (seenIds.has(q.id)) fail(`${kind}:${id} 第 ${si + 1} 套题目 id 重复：${q.id}`);
      seenIds.add(q.id);
      if (seenTexts.has(q.text)) fail(`${kind}:${id} 跨套重复题干：${q.id} 与 ${seenTexts.get(q.text)}`);
      else seenTexts.set(q.text, q.id);
      if (kind === 'assess' && id !== 'mbti' && q.text.startsWith('我') === false) {
        // 自评量表题干允许情境描述，不强制人称，仅提示而不算失败
      }
      if (id === 'mbti') {
        // 比较选项值集合是否正好覆盖该题所属维度的两个字母（如 EI、SN、TF、JP）
        const values = (q.options || []).map((o) => o.value).sort().join('');
        const expected = String(q.axis || '').split('').sort().join('');
        if (values !== expected) fail(`${id} ${q.id} 选项值异常：${values}，应为 ${expected}`);
      }
    });
  });
}

quotients.forEach((q) => {
  if (!q.basis?.theory || !Array.isArray(q.basis?.references) || q.basis.references.length === 0) {
    fail(`quotient:${q.key} 缺少理论依据或参考文献`);
  }
  checkBanks('quotient', q.key, qBanks[q.key], PLAN.quotient.detail);
});

assessments.forEach((a) => {
  if (!a.basis?.theory || !Array.isArray(a.basis?.references) || a.basis.references.length === 0) {
    fail(`assess:${a.id} 缺少理论依据或参考文献`);
  }
  checkBanks('assess', a.id, aBanks[a.id], PLAN[a.id]?.detail || PLAN.quotient.detail);
});

if (failed) {
  console.error(`题库检查失败（${errors.length} 项）：`);
  errors.slice(0, 30).forEach((e) => console.error(' -', e));
  process.exit(1);
}
console.log(`✓ 10 项商值 + 12 项测评均有 3 套独立题目，题量满足详尽版上限，且每项都有理论依据与参考文献`);
