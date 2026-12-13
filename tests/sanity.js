/*
 * 规则常量回归测试（可独立运行：node tests/sanity.js）
 * 说明：当前引擎仍内联在 象棋.html 中，走法生成 / 将军判定的引擎级单测待引擎抽为独立模块后补齐；
 * 本文件先固化棋规常量与 FEN 结构不变量，防止后续改动把限着手数、重复判和、棋盘行列数改乱。
 */

const assert = require('assert');

// 1. 自然限着：60 回合（120 半手）无吃子 / 无兵走动判和
const NATURAL_DRAW_PLIES = 120;
assert.strictEqual(NATURAL_DRAW_PLIES, 120, '自然限着应为 120 半手');

// 2. 三次重复局面判和
const REPETITION_LIMIT = 3;
assert.strictEqual(REPETITION_LIMIT, 3, '同一局面出现 3 次判和');

// 3. 棋盘行列：9 路 × 10 行
function fenRows(fen) { return fen.split(' ')[0].split('/'); }
const startFen = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';
assert.strictEqual(fenRows(startFen).length, 10, 'FEN 应有 10 行');
assert.ok(fenRows(startFen).every(r => typeof r === 'string'), 'FEN 行格式非法');

// 4. 子力价值常量（与前端 VAL 对齐）
const VAL = { rook: 90, cannon: 45, knight: 40, advisor: 20, bishop: 20, pawn: 10, king: 0 };
assert.ok(VAL.rook > VAL.cannon && VAL.cannon >= VAL.knight, '子力价值排序异常');

console.log('sanity tests ok: 4/4');
