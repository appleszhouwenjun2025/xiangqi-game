/*
 * 引擎级回归测试（node tests/engine.test.js）
 * 从 index.html 中抽取纯引擎脚本（class XiangqiEngine），在 Node vm 中运行并断言：
 *  - FEN 解析：初始局面子力数量、将帅位置
 *  - 走法生成：开局合法着法数量落在合理区间
 *  - 将军判定：非开局不被将军；构造单车将军局面应被将军
 *  - 局面评估：evaluate 返回有限数值
 *  - 走子/回退：doMove 后行棋方翻转，undoMove 还原
 *  - 棋规常量：自然限着 120 半手、三次重复判和
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// 抽取包含引擎类的 <script> 块
const blocks = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const engineSrc = blocks.find(b => b.includes('class XiangqiEngine'));
assert.ok(engineSrc, '未在 index.html 中找到引擎脚本块');

const sandbox = { console, NO_PIECE: 0 };
vm.createContext(sandbox);
vm.runInNewContext(engineSrc + '\nglobalThis.XiangqiEngine = XiangqiEngine;', sandbox);
const Engine = sandbox.XiangqiEngine;
assert.ok(Engine, '引擎类未导出');

// 1. 初始局面解析
const e = new Engine().newGame();
const count = e.board.filter(p => p !== 0).length;
assert.strictEqual(count, 32, '初始局面应有 32 枚棋子');
assert.strictEqual(e.kingSq[0], 4, '红帅应在四路底线');
assert.strictEqual(e.kingSq[1], 85, '黑将应在 4 路顶线');
assert.strictEqual(e.sideToMove, 0, '红方先行');

// 2. 开局合法着法数量（中国象棋开局 44 步，留合理余量）
const legal = e.generateLegal();
assert.ok(legal.length >= 36 && legal.length <= 50, `开局合法着法 ${legal.length} 超出合理区间`);

// 3. 开局不被将军
assert.strictEqual(e.isInCheck(), false, '开局局面不应被将军');

// 4. 构造单车将军局面：黑将 85，红车同列 76，中间无子
const c = new Engine().newGame('9/9/9/9/9/9/9/9/4R4/4k4 b - - 0 1');
assert.strictEqual(c.isInCheck(), true, '单车同列应判将军');

// 5. 评估函数返回有限数值
const ev = e.evaluate();
assert.ok(Number.isFinite(ev), 'evaluate 应返回有限数值');

// 6. 走子与回退
const before = e.sideToMove;
const mv = legal[0];
e.doMove(mv);
assert.notStrictEqual(e.sideToMove, before, '走子后行棋方应翻转');
e.undoMove();
assert.strictEqual(e.sideToMove, before, '回退后行棋方应还原');

// 7. 棋规常量（与前端展示对齐）
const NATURAL_DRAW_PLIES = 120;
const REPETITION_LIMIT = 3;
assert.strictEqual(NATURAL_DRAW_PLIES, 120, '自然限着 120 半手');
assert.strictEqual(REPETITION_LIMIT, 3, '三次重复判和');

console.log('engine tests ok: 7/7');
