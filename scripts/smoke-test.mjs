import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const training = JSON.parse(fs.readFileSync(path.join(root, 'src/data/training.json'), 'utf8'));
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('dialog', (d) => d.accept());

const go = async (route) => {
  await page.goto(base + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(80);
};
const state = async () => page.evaluate(() => JSON.parse(localStorage.getItem('zihua-web-state-v1') || 'null'));
const clickButton = async (name) => page.getByRole('button', { name }).click();
const link = async (name) => page.getByRole('link', { name }).first().click();

await go('/');
console.log('✓ 看板加载');
assert.equal(await page.locator('.orbit-bubble').count(), 10, '十商星图应有 10 个气泡');
assert.equal(await page.locator('.assess-card').count(), 0);
assert.equal(await page.locator('.bottom-nav').isVisible(), false);
assert.equal(await page.locator('h1').first().isVisible(), true);

// 十商星图：仅悬停不转，按住左键拖动才旋转，拖动不误触跳转
const orbit = page.locator('.orbit-wrap');
await orbit.scrollIntoViewIfNeeded();
const box = await orbit.boundingBox();
const bubblePositions = () => page.locator('.orbit-bubble').evaluateAll((els) => els.map((el) => ({ left: parseFloat(el.style.left), top: parseFloat(el.style.top) })));
const beforeOrbit = await bubblePositions();
await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.1);
await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.5, { steps: 12 });
await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.9, { steps: 12 });
await page.waitForTimeout(350);
const hoverOrbit = await bubblePositions();
assert.ok(
  hoverOrbit.every((p, i) => Math.abs(p.left - beforeOrbit[i].left) < 0.5 && Math.abs(p.top - beforeOrbit[i].top) < 0.5),
  '仅移动鼠标悬停时星图不应旋转'
);
const cx = box.x + box.width * 0.5;
const cy = box.y + box.height * 0.5;
await page.mouse.move(cx, cy);
await page.mouse.down({ button: 'left' });
await page.mouse.move(box.x + box.width * 0.92, box.y + box.height * 0.55, { steps: 16 });
await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.94, { steps: 16 });
await page.waitForTimeout(500);
const afterOrbit = await bubblePositions();
const moved = afterOrbit.filter((p, i) => Math.abs(p.left - beforeOrbit[i].left) > 1 || Math.abs(p.top - beforeOrbit[i].top) > 1).length;
assert.ok(moved >= 8, '按住鼠标拖动时十商气泡应沿轨道旋转');
assert.ok(afterOrbit.every((p) => p.left > 0 && p.left < 100 && p.top > 0 && p.top < 100), '气泡应始终留在轨道范围内');
await page.mouse.up({ button: 'left' });
await page.waitForTimeout(180);
assert.equal(new URL(page.url()).pathname, '/', '拖动旋转后不应误触跳转');
await page.locator('.orbit-bubble').first().click({ force: true });
await page.waitForURL('**/assess/quotient/**');
await go('/');
console.log('✓ 十商星图按住拖动旋转、悬停不转且点击可跳转');

// 推荐训练做题 + 十商下拉 + 分数组合图（按日期 / 按次数）
assert.equal(await page.locator('.training-recommend-card').count(), 1, '首页应显示推荐训练做题卡片');
assert.equal(await page.locator('.training-recommend-card select option').count(), 10, '下拉应覆盖十商');
assert.equal(await page.locator('.quotient-select span').count(), 0, '下拉旁不应显示多余小字');
assert.equal(await page.locator('.training-recommend-card .combo-chart').count(), 1, '应有折线 + 直方组合图');
assert.equal(await page.locator('.chart-mode-toggle button').count(), 2, '应可切换按日期/按次数');
await page.locator('.training-recommend-card select').selectOption('eq');
assert.match(await page.locator('.training-recommend-card .recommend-code').innerText(), /EQ/);
assert.ok((await page.locator('.training-recommend-card .recommend-body h3').innerText()).length > 0, '应显示推荐题目');
await page.locator('.chart-mode-toggle button', { hasText: '次数' }).click();
assert.match(await page.locator('.training-chart-block .section-kicker').innerText(), /按次数/);
assert.match(await page.locator('.training-chart-foot').innerText(), /单次得分/);
await page.locator('.chart-mode-toggle button', { hasText: '日期' }).click();
assert.match(await page.locator('.training-chart-block .section-kicker').innerText(), /按日期/);
assert.match(await page.locator('.training-chart-foot').innerText(), /当日均分/);
await page.locator('.training-recommend-card select').selectOption('iq');
console.log('✓ 推荐训练做题卡片、十商下拉与双视图组合图');

// 每日一题（独立页）
await go('/daily');
await page.locator('.daily-option').last().click();
await page.locator('.daily-response-card:not(.is-waiting)').waitFor({ state: 'visible' });
assert.equal((await state()).daily[Object.keys((await state()).daily)[0]].value, 5);
console.log('✓ 每日一题作答并保存');

// 记录页：未测试画像显示未测试方框，点击可跳到测评页
await go('/records');
assert.equal(await page.locator('.untested-box').count(), 3, 'MBTI、十商、训练未测试时应各有未测试方框');
assert.equal(await page.locator('.other-portrait-item.is-untested').count(), 3, '拓展画像未测试时应显示未测试跳转');
await page.locator('.mbti-portrait-card .untested-box').click();
await page.waitForURL('**/assess/assess/mbti');
console.log('✓ 记录页未测试画像方框可跳转测评');

// 测评列表
await go('/assess');
assert.equal(await page.locator('.assess-card:not(.fortune-note-card)').count(), 22, '应有 22 项测评');
assert.equal(await page.locator('.fortune-note-card').count(), 8, '占卜与术数应使用与测评一致的便签卡片展示 8 个分组');
assert.equal(await page.locator('.assess-section').count(), 5, '应有 4 个测评板块和 1 个占卜与术数板块');
assert.equal(await page.locator('.assess-card:not(.fortune-note-card) .assess-emoji svg').count(), 22, '测评图标应使用清晰的矢量图');
assert.equal(await page.locator('.fortune-note-card .assess-emoji svg').count(), 8, '占卜分组图标应使用清晰的矢量图');
assert.equal(await page.locator('.assess-emoji img').count(), 0, '不应再出现低分辨率位图图标');
assert.equal(await page.locator('.fortune-section').count(), 1);
await page.getByRole('tab', { name: /占卜与术数/ }).click();
assert.equal(await page.locator('.fortune-group').count(), 8, '占卜与术数应有 8 个类别');
await page.getByRole('tab', { name: /^全部/ }).click();
console.log('✓ 22 项测评、占卜与术数板块与矢量图标');

// 完成一次 12 题的智商测评
await page.locator('a.assess-card[href="/assess/quotient/iq"]').click();
await page.waitForURL('**/assess/quotient/iq');
assert.equal(await page.locator('.detail-hero h1').innerText(), '智商');
assert.equal(await page.getByText('怎么读结果', { exact: true }).count(), 0, '应移除“怎么读结果”');
assert.equal(await page.getByText('适合什么时候测', { exact: true }).count(), 0, '应移除“适合什么时候测”');
await page.getByRole('button', { name: /开始测评/ }).click();
await page.waitForURL('**/quiz/quotient/iq');
await page.locator('.likert-option').first().waitFor({ state: 'visible' });
for (let i = 0; i < 12; i += 1) {
  await page.locator('.likert-option').last().click();
  if (i < 11) await page.getByRole('button', { name: /下一题/ }).click();
  else await page.getByRole('button', { name: /提交并查看结果/ }).click();
}
await page.waitForURL('**/result/**');
await page.locator('.result-score-line').waitFor({ state: 'visible' });
assert.match(await page.locator('h1').first().innerText(), /智商/);
assert.match(await page.locator('.result-score-line strong').innerText(), /^\d+$/);
assert.equal((await state()).records.length, 1);
assert.equal(await page.locator('.dim-row').count(), 4, '结果应有四个子维度');
assert.equal(await page.locator('.action-item').count(), 3, '结果应有三条行动建议');
console.log('✓ 完成智商测评并生成结果', await page.locator('.result-score-line strong').innerText());

// 结果页保存笔记
const note = page.locator('.note-card textarea');
await note.fill('今天先做一件小事。');
await note.blur();
assert.equal((await state()).records[0].note, '今天先做一件小事。');
console.log('✓ 结果笔记保存');

// 首页星图更新
await go('/');
assert.match(await page.locator('.orbit-bubble.is-tested').first().innerText(), /智商/);
assert.match(await page.locator('.orbit-bubble.is-tested strong').innerText(), /^\d+$/);
console.log('✓ 首页星图同步最新得分');

// 情境训练
await go('/train');
assert.equal(await page.locator('.train-card').count(), 18, '应有 18 项训练');
await page.locator('a.train-card[href="/train/eq"]').click();
await page.waitForURL('**/train/eq');
await page.locator('.scene-card').first().waitFor({ state: 'visible' });
assert.equal(await page.locator('.scene-card').count(), 8, '每项应有 8 个情境');
await page.locator('.scene-card').first().click();
await page.waitForURL('**/train/eq/**');
await page.locator('#practice-answer').waitFor({ state: 'visible' });
const eqScene = training.items.find((it) => it.key === 'eq').scenes[0];
await page.locator('#practice-answer').fill(eqScene.question.model.say);
await page.getByRole('button', { name: /看看我的回答/ }).click();
await page.waitForURL('**/practice-result/**');
await page.locator('.practice-result-hero').waitFor({ state: 'visible' });
assert.equal((await state()).practice.length, 1);
assert.ok((await state()).practice[0].evaluation.score > 0, '训练评分应大于 0');
assert.ok(await page.locator('.feedback-card').count() >= 2);
console.log('✓ 情境训练完成并评分', (await state()).practice[0].evaluation.score);

// 首页推荐训练卡片同步训练分数与时长
await go('/');
await page.locator('.training-recommend-card select').selectOption('eq');
assert.ok(await page.locator('.training-recommend-card .combo-chart rect').count() >= 1, '训练后应出现当日分数直方图');
assert.match(await page.locator('.training-recommend-card .training-chart-stat').innerText(), /1 次/);
console.log('✓ 推荐训练卡片同步训练分数与时长');

// 记录页
await go('/records');
assert.equal(await page.locator('.record-row').count(), 2, '应显示 1 条测评 + 1 条训练');
assert.equal(await page.locator('.record-group').count(), 1);
assert.equal(await page.locator('.record-portrait-card').count(), 4, '记录页应有四张画像/趋势卡片');
assert.equal(await page.locator('.quotient-pill.is-tested').count(), 1, '十商画像应点亮已测的智商');
assert.equal(await page.locator('.quotient-pill.is-untested').count(), 9, '其余九商显示未测试');
assert.equal(await page.locator('.mbti-portrait-card .untested-box').count(), 1, '未测 MBTI 显示未测试方框');
assert.equal(await page.locator('.training-forecast-card .forecast-chart').count(), 1, '有训练记录时显示趋势图');
console.log('✓ 记录页汇总测评与训练，并显示画像与训练趋势');

// 自主出题
await go('/builder');
await page.getByRole('button', { name: '5 题' }).click();
await page.getByRole('button', { name: /开始组卷/ }).click();
await page.waitForURL('**/paper-run');
await page.locator('.quiz-card').waitFor({ state: 'visible' });
for (let i = 0; i < 5; i += 1) {
  if (await page.locator('.binary-option').count()) await page.locator('.binary-option').first().click();
  else await page.locator('.likert-option').nth(2).click();
  if (i < 4) await page.getByRole('button', { name: /下一题/ }).click();
  else await page.getByRole('button', { name: /生成我的画像/ }).click();
}
await page.waitForURL('**/paper-result/**');
await page.locator('.paper-result-hero').waitFor({ state: 'visible' });
assert.equal((await state()).papers.length, 1);
assert.ok(await page.locator('.paper-highlight-card').count() >= 1, '自主出题应生成画像亮点');
console.log('✓ 自主出题组卷、答题与画像');

// MBTI 20 题完整流程
await go('/assess/assess/mbti');
await page.getByRole('button', { name: /开始测评/ }).click();
await page.waitForURL('**/quiz/assess/mbti');
await page.locator('.binary-option').first().waitFor({ state: 'visible' });
for (let i = 0; i < 20; i += 1) {
  await page.locator('.binary-option').first().click();
  if (i < 19) await page.getByRole('button', { name: /下一题/ }).click();
  else await page.getByRole('button', { name: /提交并查看结果/ }).click();
}
await page.waitForURL('**/result/**');
assert.match(await page.locator('.mbti-type-line strong').innerText(), /^[EI][SN][TF][JP]$/);
console.log('✓ MBTI 测评生成类型', await page.locator('.mbti-type-line strong').innerText());

// 记录页：MBTI 画像与四轴倾向
await go('/records');
assert.match(await page.locator('.mbti-portrait-card .mbti-portrait-id strong').innerText(), /^[EI][SN][TF][JP]$/);
assert.equal(await page.locator('.mbti-portrait-axis').count(), 4, 'MBTI 画像应显示四轴倾向');
assert.equal(await page.locator('.mbti-portrait-card img').count(), 1, 'MBTI 画像应显示人物形象');
console.log('✓ 记录页显示 MBTI 画像与四轴倾向');

// 16 型图鉴
await go('/types');
assert.equal(await page.locator('.mbti-group').count(), 4, '应按 NT/NF/SJ/SP 四组展示');
assert.equal(await page.locator('.mbti-card').count(), 16);
await page.locator('.mbti-card').first().click();
await page.locator('.modal-card').waitFor({ state: 'visible' });
await page.locator('.modal-head .icon-button').click();
console.log('✓ 16 型人格图鉴（四组分区）');

// 趋势页、设置、深色
await go('/trend?key=iq');
assert.equal(await page.locator('.trend-chart-card').count(), 1);
await go('/me');
assert.equal(await page.locator('.quotient-tile.is-on').count(), 1);
await page.getByRole('button', { name: '深色' }).click();
assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
await page.getByRole('button', { name: '浅色' }).click();
assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
await page.getByRole('button', { name: '大', exact: true }).click();
assert.equal(await page.evaluate(() => document.documentElement.dataset.font), 'large');
await page.getByRole('button', { name: '标准' }).click();
console.log('✓ 趋势、档案与显示设置');

// 记录删除确认
await go('/records');
const before = (await state()).practice.length;
await page.locator('.record-row:has-text("情境训练") .record-delete').first().click();
await page.waitForTimeout(100);
assert.equal((await state()).practice.length, before - 1, '删除记录应同步到本机状态');
console.log('✓ 删除记录');

// 记录页：多日训练数据生成未来 3 天趋势预测
await page.evaluate(() => {
  const st = JSON.parse(localStorage.getItem('zihua-web-state-v1'));
  const now = Date.now();
  const mk = (id, daysAgo, score) => ({
    id,
    type: 'practice',
    ts: now - daysAgo * 86400000,
    dim: 'eq',
    dimName: '情商',
    sceneKey: 'criticized',
    sceneName: '沟通与关系',
    questionTitle: '趋势测试题',
    answer: '记录页趋势可视化测试作答内容',
    evaluation: { tooShort: false, charCount: 60, score, level: { label: '不错', text: '' }, hits: [], misses: [], risks: [], summary: '', coverage: { hit: 1, total: 3 } },
  });
  st.practice = [mk('trend1', 3, 55), mk('trend2', 2, 62), mk('trend3', 1, 70)];
  localStorage.setItem('zihua-web-state-v1', JSON.stringify(st));
});
await page.reload({ waitUntil: 'networkidle' });
await page.locator('.training-forecast-card .forecast-chart').waitFor({ state: 'visible' });
assert.ok(await page.locator('.training-forecast-card .forecast-chart path[stroke-dasharray]').count() >= 1, '多日训练应绘制未来预测虚线');
assert.match(await page.locator('.forecast-note').innerText(), /3 天后约 \d+ 分/, '应给出未来 3 天预测说明');
assert.match(await page.locator('.forecast-chip').first().innerText(), /累计 \d+ 分钟/, '趋势卡应包含训练时长');
console.log('✓ 记录页训练走势与未来 3 天趋势预测');

// 移动端路由 + 无横向溢出
const mobile = await context.newPage();
await mobile.setViewportSize({ width: 390, height: 844 });
for (const route of ['/', '/assess', '/assess/quotient/iq', '/train', '/train/eq', '/records', '/model', '/me', '/trend', '/daily', '/types', '/builder']) {
  await mobile.goto(base + route, { waitUntil: 'networkidle' });
  const width = await mobile.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  assert.ok(width.sw <= width.cw + 1, `${route} 在 390px 出现横向溢出: ${JSON.stringify(width)}`);
}
assert.equal(await mobile.locator('.bottom-nav').isVisible(), true);
console.log('✓ 390px 移动端全路由无横向溢出');
await mobile.close();

assert.deepEqual(errors, [], `浏览器出现错误: ${errors.join('\n')}`);
console.log('\n全部冒烟测试通过');
if (process.env.SMOKE_STATE_OUT) await context.storageState({ path: process.env.SMOKE_STATE_OUT });
await browser.close();
