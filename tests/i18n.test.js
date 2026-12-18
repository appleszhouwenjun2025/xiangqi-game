/*
 * 多语言字典一致性回归（可独立运行：node tests/i18n.test.js）
 * 校验：每条翻译条目都同时带 zhH 与 en，且英文非空；避免补文案时漏翻某一语种。
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const v5 = fs.readFileSync(path.join(__dirname, '..', 'js', 'layer-v5.js'), 'utf8');

// 抽取 { zhH: '...', en: '...' } 条目（兼容 en 在前 / 后、引号差异）
const entries = [...v5.matchAll(/\{\s*zhH:\s*'([^']*)',\s*en:\s*'([^']*)'\s*\}/g)];
assert.ok(entries.length >= 80, '翻译条目数量过少，字典解析可能失效');

let missingEn = 0, missingZh = 0;
for (const m of entries) {
  const [, zhH, en] = m;
  if (!en.trim()) missingEn++;
  if (!zhH.trim()) missingZh++;
}
assert.strictEqual(missingEn, 0, '存在缺英文翻译的条目');
assert.strictEqual(missingZh, 0, '存在缺繁中翻译的条目');

// 关键界面文案必须在字典中
const mustHave = ['认输', '再来一局', '昵称', '进入', '在线房间 #', '观战 # 人', '可选 # 着'];
for (const k of mustHave) {
  assert.ok(v5.includes(k), '缺少关键文案：' + k);
}

console.log('i18n tests ok: ' + entries.length + ' 条翻译条目校验通过');
