/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

// engine.js — 纯 JavaScript 中国象棋引擎

// ============================================================
// 步骤1：常量与数据结构
// ============================================================

const BOARD_COLS = 9;
const BOARD_ROWS = 10;
const SQUARE_NB = 90;

// Piece type constants (matching engine encoding)
const NO_PIECE = 0;
const W_ROOK = 1, W_ADVISOR = 2, W_CANNON = 3, W_PAWN = 4, W_KNIGHT = 5, W_BISHOP = 6, W_KING = 7;
const B_ROOK = 9, B_ADVISOR = 10, B_CANNON = 11, B_PAWN = 12, B_KNIGHT = 13, B_BISHOP = 14, B_KING = 15;
const PIECE_NB = 16;

// Piece type (pc & 7)
const PIECE_TYPE_NB = 8;
const PTYPE_ROOK = 1, PTYPE_ADVISOR = 2, PTYPE_CANNON = 3, PTYPE_PAWN = 4;
const PTYPE_KNIGHT = 5, PTYPE_BISHOP = 6, PTYPE_KING = 7, PTYPE_KNIGHT_TO = 7; // same as KING for attack lookup

// Color: WHITE=0 (Red side), BLACK=1
const WHITE = 0, BLACK = 1;

// Directions (sq = file + rank*9)
const NORTH = 9, EAST = 1, SOUTH = -9, WEST = -1;

// Rank/File helpers
function fileOf(sq) { return sq % 9; }
function rankOf(sq) { return Math.floor(sq / 9); }
function makeSquare(f, r) { return r * 9 + f; }
function typeOf(pc) { return pc & 7; }
function colorOf(pc) { return pc >> 3; } // 0=WHITE/Red, 1=BLACK
function makePiece(c, pt) { return (c << 3) + pt; }

// Board boundaries
function isValidSquare(sq) { return sq >= 0 && sq < SQUARE_NB; }

// Palace boundaries (file 3-5)
function inPalace(sq, color) {
    const f = fileOf(sq), r = rankOf(sq);
    if (f < 3 || f > 5) return false;
    if (color === WHITE) return r >= 0 && r <= 2;
    return r >= 7 && r <= 9;
}

// River: rank 0-4 is red side, rank 5-9 is black side
function onRedSide(sq) { return rankOf(sq) <= 4; }
function onBlackSide(sq) { return rankOf(sq) >= 5; }
function crossedRiver(sq, color) {
    if (color === WHITE) return rankOf(sq) >= 5;
    return rankOf(sq) <= 4;
}

// Piece value constants (for evaluation later)
const VALUE_MATE = 32000;
const PIECE_VALUE_MG = [0, 1200, 220, 640, 80, 550, 200, 0, 0, 1200, 220, 640, 80, 550, 200, 0];
const PIECE_VALUE_EG = [0, 1400, 200, 580, 120, 720, 180, 0, 0, 1400, 200, 580, 120, 720, 180, 0];

// Search constants — 
const VALUE_INFINITE = 32002;
const MATE_VALUE = 32000;
const MATE_SCORE = 31000;
const NO_HASH = 32767;
const MAX_HISTORY = 8192;
const TOTAL_PHASE = 56;

// TT flags — 对应 Go: TT_ALPHA / TT_BETA / TT_EXACT
const TT_ALPHA = 1;
const TT_BETA = 2;
const TT_EXACT = 3;

// SEE piece values — 对应 Go: seeValues
const SEE_VALUES = [0, 1200, 200, 600, 100, 550, 200, 0, 0, 1200, 200, 600, 100, 550, 200, 0];

// Starting FEN
const START_FEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';

// ============================================================
// PST (Piece-Square Tables) 
// ============================================================

const PST_MG = [
  [], // NO_PIECE_TYPE (0)
  // PTYPE_ROOK (1) MG — prefers central files and advanced positions
  [-6,-4,-2,0,6,0,-2,-4,-6,
   -4,0,4,8,8,8,4,0,-4,
   -2,2,6,8,10,8,6,2,-2,
   0,4,8,10,12,10,8,4,0,
   4,8,10,12,14,12,10,8,4,
   4,8,12,14,16,14,12,8,4,
   8,12,16,18,20,18,16,12,8,
   8,10,14,18,22,18,14,10,8,
   10,14,18,22,30,22,18,14,10,
   8,10,12,16,18,16,12,10,8],
  // PTYPE_ADVISOR (2) MG — only valid in palace positions
  [0,0,0,0,0,0,0,0,0,
   0,0,0,0,15,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0],
  // PTYPE_CANNON (3) MG — center strong, prefers own half with screens
  [0,0,2,4,8,4,2,0,0,
   0,2,4,6,12,6,4,2,0,
   2,4,6,8,14,8,6,4,2,
   0,2,4,6,10,6,4,2,0,
   -2,0,2,4,8,4,2,0,-2,
   -2,-2,0,2,6,2,0,-2,-2,
   -4,-2,-2,0,4,0,-2,-2,-4,
   -6,-4,-4,-2,0,-2,-4,-4,-6,
   -6,-4,-4,-2,0,-2,-4,-4,-6,
   -8,-6,-6,-4,-2,-4,-6,-6,-8],
  // PTYPE_PAWN (4) MG — big bonus for crossing river
  [0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,4,0,0,0,0,
   2,0,4,0,8,0,4,0,2,
   6,12,18,22,28,22,18,12,6,
   10,20,28,34,40,34,28,20,10,
   14,26,36,46,52,46,36,26,14,
   10,20,30,44,50,44,30,20,10,
   2,6,10,18,20,18,10,6,2],
  // PTYPE_KNIGHT (5) MG — center and advanced positions preferred
  [-10,0,-4,-2,0,-2,-4,0,-10,
   -6,0,0,2,0,2,0,0,-6,
   -2,4,6,8,4,8,6,4,-2,
   0,6,10,10,12,10,10,6,0,
   4,8,12,14,16,14,12,8,4,
   4,10,14,18,20,18,14,10,4,
   2,12,16,22,24,22,16,12,2,
   0,8,14,20,22,20,14,8,0,
   -4,4,10,18,20,18,10,4,-4,
   -10,-2,0,8,10,8,0,-2,-10],
  // PTYPE_BISHOP (6) MG — only 7 valid positions for white
  [0,0,-2,0,0,0,-2,0,0,
   0,0,0,0,0,0,0,0,0,
   -5,0,0,0,10,0,0,0,-5,
   0,0,0,0,0,0,0,0,0,
   0,0,5,0,0,0,5,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0],
  // PTYPE_KING (7) MG — prefer starting square e0
  [0,0,0,2,10,2,0,0,0,
   0,0,0,-2,-5,-2,0,0,0,
   0,0,0,-8,-10,-8,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0],
];

const PST_EG = [
  [], // NO_PIECE_TYPE (0)
  // PTYPE_ROOK (1) EG — activity matters more
  [-4,-2,0,2,4,2,0,-2,-4,
   -2,2,4,6,6,6,4,2,-2,
   0,4,6,8,8,8,6,4,0,
   2,6,8,10,10,10,8,6,2,
   4,8,10,12,12,12,10,8,4,
   6,10,12,14,14,14,12,10,6,
   8,12,14,16,18,16,14,12,8,
   8,12,14,18,20,18,14,12,8,
   10,14,16,20,24,20,16,14,10,
   8,10,12,16,18,16,12,10,8],
  // PTYPE_ADVISOR (2) EG
  [0,0,0,0,0,0,0,0,0,
   0,0,0,0,10,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0],
  // PTYPE_CANNON (3) EG — weaker in endgame (fewer screens)
  [-4,-2,-2,0,2,0,-2,-2,-4,
   -2,0,0,2,4,2,0,0,-2,
   -2,0,2,4,6,4,2,0,-2,
   -2,0,2,4,4,4,2,0,-2,
   -4,-2,0,2,4,2,0,-2,-4,
   -4,-2,-2,0,2,0,-2,-2,-4,
   -4,-4,-2,0,0,0,-2,-4,-4,
   -6,-4,-4,-2,-2,-2,-4,-4,-6,
   -6,-4,-4,-4,-2,-4,-4,-4,-6,
   -8,-6,-6,-4,-4,-4,-6,-6,-8],
  // PTYPE_PAWN (4) EG — crossed pawns even more valuable
  [0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,6,0,0,0,0,
   4,0,6,0,10,0,6,0,4,
   10,16,24,30,36,30,24,16,10,
   16,28,36,44,52,44,36,28,16,
   20,34,46,56,64,56,46,34,20,
   16,28,40,54,62,54,40,28,16,
   4,10,16,24,28,24,16,10,4],
  // PTYPE_KNIGHT (5) EG — stronger in endgame
  [-8,0,-2,0,2,0,-2,0,-8,
   -4,2,4,6,4,6,4,2,-4,
   0,6,8,10,8,10,8,6,0,
   2,8,12,14,14,14,12,8,2,
   4,10,14,18,18,18,14,10,4,
   6,12,16,20,22,20,16,12,6,
   4,14,18,24,28,24,18,14,4,
   2,10,16,22,26,22,16,10,2,
   -2,6,12,20,24,20,12,6,-2,
   -6,0,4,10,14,10,4,0,-6],
  // PTYPE_BISHOP (6) EG
  [0,0,-4,0,0,0,-4,0,0,
   0,0,0,0,0,0,0,0,0,
   -5,0,0,0,5,0,0,0,-5,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0],
  // PTYPE_KING (7) EG — more active king needed
  [0,0,0,-2,0,-2,0,0,0,
   0,0,0,0,2,0,0,0,0,
   0,0,0,0,2,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0,
   0,0,0,0,0,0,0,0,0],
];
// 步骤1+2：XiangqiEngine 类框架 + FEN解析
// ============================================================

class XiangqiEngine {
    constructor() {
        this.board = new Array(SQUARE_NB).fill(NO_PIECE);
        this.sideToMove = WHITE;
        this.kingSq = [0, 0]; // [WHITE_KING_SQ, BLACK_KING_SQ]
        this.gamePly = 0;
        this.nodes = 0;
        this.moveHistory = []; // for undo
        this.pieceCount = new Array(PIECE_NB).fill(0);
        this._initSearch();
    }

    // 步骤2：FEN解析与新局初始化
    newGame(fenStr) {
        this.board = new Array(SQUARE_NB).fill(NO_PIECE);
        this.pieceCount = new Array(PIECE_NB).fill(0);
        this.moveHistory = [];
        this.gamePly = 0;
        this.nodes = 0;
        this.sideToMove = WHITE;
        this.kingSq = [-1, -1];

        if (!fenStr) fenStr = START_FEN;

        const tokens = fenStr.split(' ');
        if (tokens.length < 2) {
            throw new Error('Bad FEN: ' + fenStr);
        }

        // 1. Piece placement — parse from top-left (a9 = sq 81)
        let sq = 81; // SQ_A9 = file 0, rank 9

        for (const ch of tokens[0]) {
            if (ch >= '1' && ch <= '9') {
                sq += (parseInt(ch)) * EAST;
            } else if (ch === '/') {
                sq += 2 * SOUTH; // go to next row (rank -= 2, since we already moved EAST within the row)
            } else {
                const pc = XiangqiEngine.pieceFromChar(ch);
                if (pc > 0) {
                    this.putPiece(pc, sq);
                }
                sq++;
            }
        }

        // 2. Active color
        this.sideToMove = tokens[1] === 'w' ? WHITE : BLACK;

        // 3-4. Move counters (optional fields)
        if (tokens.length >= 6) {
            this.gamePly = Math.max(2 * (parseInt(tokens[5]) - 1), 0);
            if (this.sideToMove === BLACK) this.gamePly += 1;
        }

        // Find king squares
        this.kingSq[WHITE] = this.findKing(WHITE);
        this.kingSq[BLACK] = this.findKing(BLACK);

        return this;
    }

    // Put a piece on the board and update piece count
    putPiece(pc, sq) {
        this.board[sq] = pc;
        this.pieceCount[pc]++;
    }

    // Remove a piece from the board
    removePiece(sq) {
        const pc = this.board[sq];
        if (pc !== NO_PIECE) {
            this.pieceCount[pc]--;
            this.board[sq] = NO_PIECE;
        }
        return pc;
    }

    // Move piece from->to (no capture tracking here, used in doMove)
    movePiece(from, to) {
        const pc = this.board[from];
        this.board[from] = NO_PIECE;
        this.board[to] = pc;
        if (typeOf(pc) === PTYPE_KING) {
            this.kingSq[colorOf(pc)] = to;
        }
    }

    // Find king square for a given color
    findKing(color) {
        const kingPc = makePiece(color, PTYPE_KING);
        for (let sq = 0; sq < SQUARE_NB; sq++) {
            if (this.board[sq] === kingPc) return sq;
        }
        return -1;
    }

    // Query: piece on square
    pieceOn(sq) { return this.board[sq]; }
    empty(sq) { return this.board[sq] === NO_PIECE; }

    // FEN piece char -> piece code
    // Uses both "RACPNBK" and "RACPHEK" style FEN
    static pieceFromChar(ch) {
        const map = {
            'R': W_ROOK, 'A': W_ADVISOR, 'C': W_CANNON, 'P': W_PAWN,
            'N': W_KNIGHT, 'B': W_BISHOP, 'K': W_KING,
            'H': W_BISHOP, 'E': W_ADVISOR,  // alternative FEN chars
            'r': B_ROOK, 'a': B_ADVISOR, 'c': B_CANNON, 'p': B_PAWN,
            'n': B_KNIGHT, 'b': B_BISHOP, 'k': B_KING,
            'h': B_BISHOP, 'e': B_ADVISOR,
        };
        return map[ch] || NO_PIECE;
    }

    // ============================================================
    // 步骤3：走棋生成 — 攻击格计算
    // ============================================================
    // 只是用数组代替 Bitboard

    // 检查两个格子之间的距离（用于检测走棋是否跨越边界）
    // 对应 Go: Distance(s, to) <= 2 / Distance(s, to) < 4
    _distance(s1, s2) {
        const df = Math.abs(fileOf(s1) - fileOf(s2));
        const dr = Math.abs(rankOf(s1) - rankOf(s2));
        return Math.max(df, dr);
    }

    // 检查从 sq 沿 direction 方向的一步是否在棋盘内且相邻
    // 对应 Go: IsOKSquare(to) && Distance(sq, to) == 1
    _adjacent(sq, direction) {
        const to = sq + direction;
        if (to < 0 || to >= SQUARE_NB) return false;
        return this._distance(sq, to) === 1;
    }

    // 检查从 sq 沿 direction 方向的目标格是否在棋盘内且距离<=2
    // 对应 Go: safeDestination(s, step)
    _safeDestination(sq, step) {
        const to = sq + step;
        if (!isValidSquare(to)) return false;
        return this._distance(sq, to) <= 2;
    }

    // 检查某格是否被某方棋子占据
    _isColorOn(sq, color) {
        const pc = this.board[sq];
        return pc !== NO_PIECE && colorOf(pc) === color;
    }

    // --------------------------------------------------------
    // 车(Rook)攻击 — 对应 Go: SlidingAttack(sq, occupied, ROOK)
    // --------------------------------------------------------
    rookAttacks(sq) {
        const targets = [];
        for (const d of [NORTH, SOUTH, EAST, WEST]) {
            for (let s = sq + d; isValidSquare(s) && this._distance(s - d, s) === 1; s += d) {
                targets.push(s);
                if (this.board[s] !== NO_PIECE) break; // 遇子停
            }
        }
        return targets;
    }

    // --------------------------------------------------------
    // 炮(Cannon)攻击 — 对应 Go: SlidingAttack(sq, occupied, CANNON)
    // 非吃子：同车规则（滑动到空格，遇子停）
    // 吃子：需隔一子(炮架)跳跃吃掉炮架后方的第一个子
    // --------------------------------------------------------
    cannonAttacks(sq) {
        const captureTargets = [];
        const quietTargets = [];
        for (const d of [NORTH, SOUTH, EAST, WEST]) {
            let hurdle = false;
            for (let s = sq + d; isValidSquare(s) && this._distance(s - d, s) === 1; s += d) {
                if (!hurdle) {
                    // 非吃子阶段：同车，可走空格
                    if (this.board[s] === NO_PIECE) {
                        quietTargets.push(s);
                    } else {
                        // 找到炮架
                        hurdle = true;
                    }
                } else {
                    // 吃子阶段：炮架后方第一个子可吃
                    if (this.board[s] !== NO_PIECE) {
                        captureTargets.push(s);
                        break; // 吃子后停止
                    }
                    // 空格不能走（炮跳过炮架后只能吃不能走空格）
                }
            }
        }
        return { captureTargets, quietTargets };
    }

    // --------------------------------------------------------
    // 马(Knight)攻击 — 对应 Go: LameLeaperAttack(KNIGHT, sq, occupied)
    // 日字走法，蹩腿检测：检查马腿位置是否有子阻挡
    // --------------------------------------------------------
    knightAttacks(sq) {
        const targets = [];
        // directions:
        // 2*SOUTH+WEST=-19, 2*SOUTH+EAST=-17, SOUTH+2*WEST=-11, SOUTH+2*EAST=-7,
        // NORTH+2*WEST=7, NORTH+2*EAST=11, 2*NORTH+WEST=17, 2*NORTH+EAST=19
        const KNIGHT_DIRS = [-19, -17, -11, -7, 7, 11, 17, 19];
        for (const d of KNIGHT_DIRS) {
            const to = sq + d;
            if (!isValidSquare(to) || this._distance(sq, to) >= 4) continue;
            // 蹩腿检测 — 对应 Go: lameLeaperPathWithDirection(KNIGHT_TO, sq, d)
            // 逆推：从目标到源的蹩腿位置
            const leg = this._knightLeg(sq, to, d);
            if (leg >= 0 && this.board[leg] !== NO_PIECE) continue; // 蹩腿，跳过
            targets.push(to);
        }
        return targets;
    }

    // 计算马的蹩腿位置 — 对应 Go: LameLeaperPathWithDirection
    _knightLeg(from, to, d) {
        // diff = |fileDiff| - |rankDiff|
        const df = Math.abs(fileOf(to) - fileOf(from));
        const dr = Math.abs(rankOf(to) - fileOf(from)); // bug? should be rankOf
        // Actually: diff := abs(FileOf(to)-FileOf(s)) - abs(RankOf(to)-RankOf(s))
        const diff = Math.abs(fileOf(to) - fileOf(from)) - Math.abs(rankOf(to) - rankOf(from));
        if (diff > 0) {
            // 横向跳：马腿在横向中间
            const df2 = fileOf(to) > fileOf(from) ? EAST : WEST;
            return from + df2;
        } else if (diff < 0) {
            // 纵向跳：马腿在纵向中间
            const dr2 = d > 0 ? NORTH : SOUTH;
            return from + dr2;
        } else {
            // 斜跳(diff=0)：马腿在斜方向
            const df2 = fileOf(to) > fileOf(from) ? EAST : WEST;
            const dr2 = d > 0 ? NORTH : SOUTH;
            return from + df2 + dr2;
        }
    }

    // --------------------------------------------------------
    // 象(Bishop/相象)攻击 — 对应 Go: LameLeaperAttack(BISHOP, sq, occupied)
    // 田字走法+塞象眼+不过河
    // --------------------------------------------------------
    bishopAttacks(sq, color) {
        const targets = [];
        // 对应 Go: 2*NORTH_EAST, 2*SOUTH_EAST, 2*SOUTH_WEST, 2*NORTH_WEST
        const BISHOP_DIRS = [NORTH * 2 + EAST * 2, SOUTH * 2 + EAST * 2,
                             SOUTH * 2 + WEST * 2, NORTH * 2 + WEST * 2];
        for (const d of BISHOP_DIRS) {
            const to = sq + d;
            if (!isValidSquare(to) || this._distance(sq, to) >= 4) continue;
            // 不过河检测
            if (color === WHITE && rankOf(to) > 4) continue;
            if (color === BLACK && rankOf(to) < 5) continue;
            // 塞象眼检测
            const leg = this._bishopLeg(sq, to, d);
            if (leg >= 0 && this.board[leg] !== NO_PIECE) continue;
            targets.push(to);
        }
        return targets;
    }

    // 象眼位置 — 对应 Go: LameLeaperPathWithDirection(BISHOP, sq, d)
    _bishopLeg(from, to, d) {
        // 象走田字，象眼在(from+to)/2方向 = from + d/2 = from + 斜方向一步
        const df2 = fileOf(to) > fileOf(from) ? EAST : WEST;
        const dr2 = d > 0 ? NORTH : SOUTH;
        // diff for bishop is always 0 (diagonal)
        const leg = from + df2 + dr2;
        if (!isValidSquare(leg)) return -1;
        return leg;
    }

    // --------------------------------------------------------
    // 仕(Advisor)攻击 — 对应 Go: PseudoAttacks[ADVISOR][sq]
    // 九宫内斜走一格
    // --------------------------------------------------------
    advisorAttacks(sq, color) {
        const targets = [];
        const ADVISOR_DIRS = [NORTH + EAST, NORTH + WEST, SOUTH + EAST, SOUTH + WEST];
        for (const d of ADVISOR_DIRS) {
            const to = sq + d;
            if (!isValidSquare(to) || !inPalace(to, color)) continue;
            targets.push(to);
        }
        return targets;
    }

    // --------------------------------------------------------
    // 将帅(King)攻击 — 对应 Go: PseudoAttacks[KING][sq]
    // 九宫内直走一格
    // --------------------------------------------------------
    kingAttacks(sq, color) {
        const targets = [];
        const KING_DIRS = [NORTH, SOUTH, EAST, WEST];
        for (const d of KING_DIRS) {
            const to = sq + d;
            if (!isValidSquare(to) || !inPalace(to, color)) continue;
            targets.push(to);
        }
        return targets;
    }

    // --------------------------------------------------------
    // 兵卒(Pawn)攻击 — 对应 Go: PawnAttacks[color][sq]
    // 红兵(WHITE): 未过河前进(rank+1)，过河后前进+横走
    // 黑卒(BLACK): 未过河前进(rank-1)，过河后前进+横走
    // --------------------------------------------------------
    pawnAttacks(sq, color) {
        const targets = [];
        if (color === WHITE) {
            // 红兵前进方向: rank增加( NORTH = +9)
            const fwd = sq + NORTH;
            if (isValidSquare(fwd) && this._distance(sq, fwd) === 1) {
                targets.push(fwd);
            }
            // 过河后可横走
            if (rankOf(sq) >= 5) {
                const left = sq + WEST;
                const right = sq + EAST;
                if (isValidSquare(left) && this._distance(sq, left) === 1) targets.push(left);
                if (isValidSquare(right) && this._distance(sq, right) === 1) targets.push(right);
            }
        } else {
            // 黑卒前进方向: rank减少( SOUTH = -9)
            const fwd = sq + SOUTH;
            if (isValidSquare(fwd) && this._distance(sq, fwd) === 1) {
                targets.push(fwd);
            }
            // 过河后可横走
            if (rankOf(sq) <= 4) {
                const left = sq + WEST;
                const right = sq + EAST;
                if (isValidSquare(left) && this._distance(sq, left) === 1) targets.push(left);
                if (isValidSquare(right) && this._distance(sq, right) === 1) targets.push(right);
            }
        }
        return targets;
    }

    // --------------------------------------------------------
    // 通用攻击格计算 — 对应 Go: AttacksBB(pt, sq, occupied)
    // --------------------------------------------------------
    attacksBB(pt, sq, color) {
        switch (pt) {
            case PTYPE_ROOK: return this.rookAttacks(sq);
            case PTYPE_KNIGHT: return this.knightAttacks(sq);
            case PTYPE_BISHOP: return this.bishopAttacks(sq, color);
            case PTYPE_ADVISOR: return this.advisorAttacks(sq, color);
            case PTYPE_KING: return this.kingAttacks(sq, color);
            case PTYPE_PAWN: return this.pawnAttacks(sq, color);
            case PTYPE_CANNON: return this.cannonAttacks(sq); // returns {captureTargets, quietTargets}
            default: return [];
        }
    }

    // ============================================================
    // 步骤4：将军检测 — 对应 Go: CheckersTo / Checkers / blockersForKing / GivesCheck
    // ============================================================

    // --------------------------------------------------------
    // 反向兵攻击 — 对应 Go: PawnAttacksTo[c][sq]
    // 返回哪些兵能攻击 sq（反向推算兵的来源格）
    // PawnAttacksTo[WHITE][sq]: 红兵能攻击sq的来源 = sq+SOUTH, sq+SOUTH+EAST, sq+SOUTH+WEST
    // PawnAttacksTo[BLACK][sq]: 黑卒能攻击sq的来源 = sq+NORTH, sq+NORTH+EAST, sq+NORTH+WEST
    // --------------------------------------------------------
    pawnAttacksTo(c, sq) {
        const sources = [];
        if (c === WHITE) {
            // 红兵在 sq+SOUTH 处，前进方向 NORTH 可攻击 sq
            const src = sq + SOUTH;
            if (isValidSquare(src) && this._distance(sq, src) === 1) {
                // 红兵未过河只能前进，所以来源兵必须在 rank<=4
                // 但 pawnAttacksTo 不考虑过河限制，它只是"能到达sq的兵的位置"
                // 对应 Go: Shift(SOUTH, b) — 不考虑过河
                sources.push(src);
            }
            // 红兵过河后可横走，所以 sq+SOUTH+EAST/WEST 也能攻击 sq
            const srcE = sq + SOUTH + EAST;
            if (isValidSquare(srcE) && this._distance(sq, srcE) <= 2) {
                sources.push(srcE);
            }
            const srcW = sq + SOUTH + WEST;
            if (isValidSquare(srcW) && this._distance(sq, srcW) <= 2) {
                sources.push(srcW);
            }
        } else {
            // 黑卒在 sq+NORTH 处，前进方向 SOUTH 可攻击 sq
            const src = sq + NORTH;
            if (isValidSquare(src) && this._distance(sq, src) === 1) {
                sources.push(src);
            }
            const srcE = sq + NORTH + EAST;
            if (isValidSquare(srcE) && this._distance(sq, srcE) <= 2) {
                sources.push(srcE);
            }
            const srcW = sq + NORTH + WEST;
            if (isValidSquare(srcW) && this._distance(sq, srcW) <= 2) {
                sources.push(srcW);
            }
        }
        return sources;
    }

    // --------------------------------------------------------
    // 将军检测 — 对应 Go: CheckersTo(c, s, occupied)
    // 返回 c 方攻击 sq 的所有棋子类型对应的棋子
    // Go: (PawnAttacksTo ∩ Pieces(PAWN)) ∪ (KnightAttacks ∩ Pieces(KNIGHT))
    //     ∪ (RookAttacks ∩ Pieces(KING,ROOK)) ∪ (CannonCaptures ∩ Pieces(CANNON))
    //     限定 c 方
    // --------------------------------------------------------
    checkersTo(c, sq) {
        const checkers = [];

        // 1. 兵卒攻击 — PawnAttacksTo[c][sq] 上的 c 方兵
        for (const src of this.pawnAttacksTo(c, sq)) {
            const pc = this.board[src];
            if (pc !== NO_PIECE && colorOf(pc) === c && typeOf(pc) === PTYPE_PAWN) {
                checkers.push(src);
            }
        }

        // 2. 马(KNIGHT_TO)攻击 — 马攻击sq的位置上的 c 方马
        for (const src of this.knightAttacks(sq)) {
            const pc = this.board[src];
            if (pc !== NO_PIECE && colorOf(pc) === c && typeOf(pc) === PTYPE_KNIGHT) {
                checkers.push(src);
            }
        }

        // 3. 车+将帅攻击 — 车攻击sq的位置上的 c 方车或将帅
        // 对应 Go: AttacksBB(ROOK, s, occupied).And(PiecesAllColor(KING, ROOK))
        // 将帅在无阻挡情况下沿直线攻击（飞将规则）
        for (const src of this.rookAttacks(sq)) {
            const pc = this.board[src];
            if (pc !== NO_PIECE && colorOf(pc) === c) {
                const pt = typeOf(pc);
                if (pt === PTYPE_ROOK || pt === PTYPE_KING) {
                    checkers.push(src);
                }
            }
        }

        // 4. 炮攻击 — 炮攻击sq(吃子模式)的位置上的 c 方炮
        // 对应 Go: AttacksBB(CANNON, s, occupied).And(PiecesAllColor(CANNON))
        const { captureTargets } = this.cannonAttacks(sq);
        for (const src of captureTargets) {
            const pc = this.board[src];
            if (pc !== NO_PIECE && colorOf(pc) === c && typeOf(pc) === PTYPE_CANNON) {
                checkers.push(src);
            }
        }

        return checkers;
    }

    // --------------------------------------------------------
    // 当前走棋方是否被将军 — 对应 Go: Checkers().IsNotZero()
    // --------------------------------------------------------
    isInCheck() {
        const us = this.sideToMove;
        const ksq = this.kingSq[us];
        if (ksq < 0) return false;
        return this.checkersTo(1 - us, ksq).length > 0;
    }

    // --------------------------------------------------------
    // 对方是否被将军（走棋后检测）
    // --------------------------------------------------------
    isOpponentInCheck() {
        const them = 1 - this.sideToMove;
        const ksq = this.kingSq[them];
        if (ksq < 0) return false;
        return this.checkersTo(this.sideToMove, ksq).length > 0;
    }

    // --------------------------------------------------------
    // 牵制/挡子检测 — 对应 Go: blockersForKing(sliders, s, pinners)
    // 找出所有在将帅和攻击者之间的棋子（牵制或闪击）
    // JS简化版：直接扫描车/炮/将帅/马的攻击线，检测中间格数
    // --------------------------------------------------------
    blockersForKing(c) {
        const blockers = [];
        const pinners = [];
        const ksq = this.kingSq[c];
        if (ksq < 0) return { blockers, pinners };

        const opp = 1 - c;

        // 1. 沿直线方向扫描：车、将帅、炮的潜在牵制
        // 对应 Go: snipers = AttacksBBEmptyOcc(ROOK, s).And(Pieces(ROOK,CANNON,KING))
        for (const d of [NORTH, SOUTH, EAST, WEST]) {
            let hurdleCount = 0;
            let hurdleSquares = [];
            let hurdleColors = [];
            let foundCannon = false;
            let foundCannonSq = -1;
            let foundRookOrKing = false;
            let foundRookOrKingSq = -1;

            for (let s = ksq + d; isValidSquare(s) && this._distance(s - d, s) === 1; s += d) {
                const pc = this.board[s];
                if (pc !== NO_PIECE) {
                    hurdleCount++;
                    hurdleSquares.push(s);
                    hurdleColors.push(colorOf(pc));

                    if (colorOf(pc) === opp) {
                        const pt = typeOf(pc);
                        if (pt === PTYPE_ROOK || pt === PTYPE_KING) {
                            // 车/将帅：中间恰好1个棋子 → 牵制
                            // 对应 Go: !isCannon && !MoreThanOne(b)
                            if (hurdleCount === 1) {
                                // 第一个子是挡子，车/将帅是pinner
                                blockers.push(hurdleSquares[0]);
                                pinners.push(s);
                                foundRookOrKing = true;
                                foundRookOrKingSq = s;
                            }
                            break; // 遇到对方车/将帅后停止
                        }
                        if (pt === PTYPE_CANNON) {
                            // 炮：中间恰好2个棋子 → 牵制
                            // 对应 Go: isCannon && b.PopCount() == 2
                            if (hurdleCount === 2) {
                                blockers.push(hurdleSquares[0]);
                                blockers.push(hurdleSquares[1]);
                                pinners.push(s);
                                foundCannon = true;
                                foundCannonSq = s;
                            }
                            // 炮可能在更多棋子后面，继续扫描（但hurdleCount>2时不再满足2条件）
                            // 实际上Go中炮一旦隔2子就确定牵制，超过2子就不是
                            // 所以hurdleCount达到3+时，继续扫描也不会再产生牵制
                            // 但我们仍需继续扫描看是否还有其他车/将帅/炮
                        }
                    }
                    // 己方棋子也会阻挡，继续扫描
                }
            }
        }

        // 2. 沿马方向扫描：马的潜在牵制（较少见，但Go中包含）
        // 对应 Go: AttacksBBEmptyOcc(KNIGHT, s).And(Pieces(KNIGHT))
        // 马的牵制：如果马蹩腿位置被己方棋子占据，移开那个子就露出马攻击
        // snipers 包含马，blockers 包含蹩腿位置的子
        const KNIGHT_DIRS = [-19, -17, -11, -7, 7, 11, 17, 19];
        for (const d of KNIGHT_DIRS) {
            const to = ksq + d;
            if (!isValidSquare(to) || this._distance(ksq, to) >= 4) continue;
            const pc = this.board[to];
            if (pc === NO_PIECE || colorOf(pc) !== opp || typeOf(pc) !== PTYPE_KNIGHT) continue;
            // 对方马在 to 位置
            // 蹩腿位置：马的蹩腿格如果有己方棋子，移开它就露出马将军 → 牵制
            const leg = this._knightLeg(ksq, to, d);
            if (leg >= 0 && this.board[leg] !== NO_PIECE && colorOf(this.board[leg]) === c) {
                blockers.push(leg);
                pinners.push(to);
            }
        }

        return { blockers, pinners };
    }

    // --------------------------------------------------------
    // 三格共线检测 — 对应 Go: Aligned(s1, s2, s3)
    // s1,s2,s3 是否在同一直线（横/纵/斜）上
    // --------------------------------------------------------
    aligned(s1, s2, s3) {
        // 横线：rank 相同
        if (rankOf(s1) === rankOf(s2) && rankOf(s2) === rankOf(s3)) return true;
        // 纵线：file 相同
        if (fileOf(s1) === fileOf(s2) && fileOf(s2) === fileOf(s3)) return true;
        // 对角线：file差和rank差比值相同
        const df12 = fileOf(s2) - fileOf(s1), dr12 = rankOf(s2) - rankOf(s1);
        const df23 = fileOf(s3) - fileOf(s2), dr23 = rankOf(s3) - rankOf(s2);
        if (df12 === 0 && dr12 === 0) return true;
        if (df23 === 0 && dr23 === 0) return true;
        // Check diagonal alignment: s1-s2 和 s2-s3 斜率相同
        if (Math.abs(df12) === Math.abs(dr12) && Math.abs(df23) === Math.abs(dr23)
            && ((df12 > 0 && df23 > 0) || (df12 < 0 && df23 < 0))
            && ((dr12 > 0 && dr23 > 0) || (dr12 < 0 && dr23 < 0))) return true;
        return false;
    }

    // --------------------------------------------------------
    // 走棋是否给对方将军 — 对应 Go: GivesCheck(m)
    // --------------------------------------------------------
    givesCheck(move) {
        const from = this._fromSq(move);
        const to = this._toSq(move);
        const pc = this.board[from];
        if (pc === NO_PIECE) return false;
        const pt = typeOf(pc);
        const them = 1 - this.sideToMove;
        const oppKsq = this.kingSq[them];
        if (oppKsq < 0) return false;

        // 1. 直接将军 — 对应 Go: CheckSquares[pt] ∩ SquareBB[to]
        // 检查 to 位置是否在对方将帅的攻击范围内（对应棋子类型）


        if (pt === PTYPE_CANNON) {
            // 炮的特殊处理 
            // 需要模拟移动后的棋盘来计算炮是否攻击对方将帅
            // occupied = 全部棋子 - from + to
            const savedFrom = this.board[from];
            const savedTo = this.board[to];
            this.board[from] = NO_PIECE;
            this.board[to] = savedFrom;
            const { captureTargets } = this.cannonAttacks(oppKsq);
            const result = captureTargets.includes(to);
            this.board[from] = savedFrom;
            this.board[to] = savedTo;
            if (result) return true;
        } else if (pt === PTYPE_PAWN) {
            // 兵：检查 to 是否在对方将帅被兵攻击的格子中
            // 对应 Go: PawnAttacks[us][from] ∩ SquareBB[to]（但这里检查攻击对方将帅）
            // 从 to 位置看，该兵是否能攻击 oppKsq
            const targets = this.pawnAttacks(to, this.sideToMove);
            if (targets.includes(oppKsq)) return true;
        } else if (pt === PTYPE_KNIGHT) {
            // 马：从 to 位置看是否能攻击 oppKsq
            const targets = this.knightAttacks(to);
            if (targets.includes(oppKsq)) return true;
        } else if (pt === PTYPE_ROOK) {
            // 车：从 to 位置看是否能沿直线攻击 oppKsq
            const targets = this.rookAttacks(to);
            if (targets.includes(oppKsq)) return true;
        } else if (pt === PTYPE_KING) {
            // 将帅不会直接将军（除非飞将）
            // 飞将：如果两将帅同列中间无子
            if (fileOf(to) === fileOf(oppKsq)) {
                let blocked = false;
                const minR = Math.min(rankOf(to), rankOf(oppKsq));
                const maxR = Math.max(rankOf(to), rankOf(oppKsq));
                for (let r = minR + 1; r < maxR; r++) {
                    if (this.board[makeSquare(fileOf(to), r)] !== NO_PIECE) {
                        blocked = true;
                        break;
                    }
                }
                if (!blocked) return true;
            }
        }
        // 仕/象不会将军

        // 2. 闪击将军（discovered check）
        // 如果移动的棋子是在将帅和攻击者之间的挡子，且移动方向不共线
        const { blockers, pinners } = this.blockersForKing(them);
        if (blockers.includes(from) && !this.aligned(from, to, oppKsq)) {
            return true;
        }

        // 3. 炮的闪击 — 对应 Go: AttacksBBEmptyOcc(ROOK, ksq) ∩ Pieces(CANNON)
        // 如果对方将帅所在列/行有己方炮，移走棋子可能暴露炮将军
        // 检查对方将帅是否有己方炮在同一行/列且中间有棋子
        // 这个在 blockersForKing 中已经涵盖了

        return false;
    }

    // --------------------------------------------------------
    // 生成某方某棋子类型的伪合法走棋
    // 对应 Go: GenerateMoves(us, pt, typ, movieList, target)
    // --------------------------------------------------------
    _generatePieceMoves(us, pt, moveList) {
        for (let sq = 0; sq < SQUARE_NB; sq++) {
            const pc = this.board[sq];
            if (pc === NO_PIECE || colorOf(pc) !== us || typeOf(pc) !== pt) continue;

            if (pt === PTYPE_CANNON) {
                // 炮的特殊处理 
                const { captureTargets, quietTargets } = this.cannonAttacks(sq);
                for (const to of captureTargets) {
                    if (this._isColorOn(to, us)) continue; // 不能吃己方
                    moveList.push(this._makeMove(sq, to));
                }
                for (const to of quietTargets) {
                    if (this.board[to] !== NO_PIECE) continue; // 空格才能走
                    moveList.push(this._makeMove(sq, to));
                }
            } else if (pt === PTYPE_PAWN) {
                const targets = this.pawnAttacks(sq, us);
                for (const to of targets) {
                    if (this._isColorOn(to, us)) continue; // 不能吃己方
                    moveList.push(this._makeMove(sq, to));
                }
            } else {
                const targets = this.attacksBB(pt, sq, us);
                for (const to of targets) {
                    if (this._isColorOn(to, us)) continue; // 不能吃己方
                    moveList.push(this._makeMove(sq, to));
                }
            }
        }
    }

    // --------------------------------------------------------
    // 生成所有伪合法走棋（不含将帅）
    // 对应 Go: GenerateMovesWithoutKing(us, typ, movieList, target)
    // --------------------------------------------------------
    _generateMovesWithoutKing(us, moveList) {
        this._generatePieceMoves(us, PTYPE_ROOK, moveList);
        this._generatePieceMoves(us, PTYPE_ADVISOR, moveList);
        this._generatePieceMoves(us, PTYPE_CANNON, moveList);
        this._generatePieceMoves(us, PTYPE_PAWN, moveList);
        this._generatePieceMoves(us, PTYPE_KNIGHT, moveList);
        this._generatePieceMoves(us, PTYPE_BISHOP, moveList);
    }

    // --------------------------------------------------------
    // 生成将帅走棋 + 将帅对面(飞将)检测
    // 对应 Go: GenerateAll 中 king 部分 + flyingGeneral
    // --------------------------------------------------------
    _generateKingMoves(us, moveList) {
        const ksq = this.kingSq[us];
        if (ksq < 0) return;
        const targets = this.kingAttacks(ksq, us);
        for (const to of targets) {
            if (this._isColorOn(to, us)) continue;
            moveList.push(this._makeMove(ksq, to));
        }
        // 飞将：如果两将帅在同一列且中间无子，可将帅吃对方将帅

        const oppKsq = this.kingSq[1 - us];
        if (oppKsq >= 0 && fileOf(ksq) === fileOf(oppKsq)) {
            // 检查中间是否有子
            let blocked = false;
            const minR = Math.min(rankOf(ksq), rankOf(oppKsq));
            const maxR = Math.max(rankOf(ksq), rankOf(oppKsq));
            for (let r = minR + 1; r < maxR; r++) {
                if (this.board[makeSquare(fileOf(ksq), r)] !== NO_PIECE) {
                    blocked = true;
                    break;
                }
            }
            if (!blocked) {
                // 飞将：将帅可视为攻击对方将帅的位置
                // 这会在合法性检测中自然处理（走完后不能被将军）
            }
        }
    }

    // --------------------------------------------------------
    // 生成所有伪合法走棋
    // 对应 Go: Generate(PSEUDO_LEGAL, movieList)
    // --------------------------------------------------------
    generatePseudoLegal() {
        const moveList = [];
        const us = this.sideToMove;
        this._generateMovesWithoutKing(us, moveList);
        this._generateKingMoves(us, moveList);
        return moveList;
    }

    // --------------------------------------------------------
    // 走棋编码 — 对应 Go: MakeMove(from, to) = (from << 7) + to
    // --------------------------------------------------------
    _makeMove(from, to) {
        return (from << 7) + to;
    }

    _fromSq(m) { return m >> 7; }
    _toSq(m) { return m & 0x7F; }

    // ============================================================
    // 步骤5：合法走棋过滤 — 对应 Go: Legal / GenerateLEGAL / GenerateEVASIONS
    // ============================================================

    // --------------------------------------------------------
    // 判断一个伪合法走棋是否合法 — 对应 Go: Legal(m)
    // 核心逻辑：走棋后己方将帅不能被将军
    // --------------------------------------------------------
    legal(move) {
        const us = this.sideToMove;
        const from = this._fromSq(move);
        const to = this._toSq(move);
        const pc = this.board[from];
        if (pc === NO_PIECE || colorOf(pc) !== us) return false;

        // 对应 Go: occupied = PiecesAllColor(ALL_PIECES).Xor(SquareBB[from]).Or(SquareBB[to])
        // 模拟走棋后的棋盘：from 清空，to 填入
        // 如果是将帅移动，ksq = to；否则 ksq = kingSq[us]

        // 对应 Go: 快速路径 — needSlowCheck == false 且不在牵制中且不是将帅
        // JS 简化：直接用 checkersTo 在模拟棋盘上检测

        // 将帅走棋：检查目标格是否被对方攻击
        // 对应 Go: CheckersTo(notColor(us), to, occupied) == Bitboard{}
        if (typeOf(pc) === PTYPE_KING) {
            // 模拟走棋：from 清空，to 填入
            const savedFrom = this.board[from];
            const savedTo = this.board[to];
            this.board[from] = NO_PIECE;
            this.board[to] = savedFrom;
            // 临时更新将帅位置
            const savedKingSq = this.kingSq[us];
            this.kingSq[us] = to;

            const opp = 1 - us;
            const checkers = this.checkersTo(opp, to);

            // 恢复棋盘
            this.board[from] = savedFrom;
            this.board[to] = savedTo;
            this.kingSq[us] = savedKingSq;

            return checkers.length === 0;
        }

        // 非将帅走棋：走完后己方将帅不能被将军
        // 因为 to 上现在有己方棋子，它不应该被计入攻击将帅的棋子

        // 模拟走棋
        const savedFrom = this.board[from];
        const savedTo = this.board[to];
        this.board[from] = NO_PIECE;
        this.board[to] = savedFrom;

        const ksq = this.kingSq[us];
        const opp = 1 - us;
        const checkers = this.checkersTo(opp, ksq);

        // 恢复棋盘
        this.board[from] = savedFrom;
        this.board[to] = savedTo;

        // 对应 Go: .And(SquareBB[to].Not()) — 排除来自 to 位置的攻击者
        // 因为 to 现在被己方棋子占据，那个攻击者不会真正攻击将帅
        // 但在我们的实现中，checkersTo 是在模拟棋盘上计算的，
        // 模拟棋盘上 from 已清空、to 已填入，所以 to 上的棋子是己方的，
        // checkersTo 只返回 opp 方的棋子，不会包含 to 上的己方棋子
        // 所以不需要额外排除

        return checkers.length === 0;
    }

    // --------------------------------------------------------
    // 生成逃将走棋 — 对应 Go: GenerateEVASIONS(movieList)
    // 当己方被将军时，只能走逃将走棋
    // --------------------------------------------------------
    generateEvasions() {
        const moveList = [];
        const us = this.sideToMove;
        const ksq = this.kingSq[us];
        if (ksq < 0) return moveList;

        const checkers = this.checkersTo(1 - us, ksq);

        // 如果被多个棋子将军，只能走将帅（对应 Go: MoreThanOne(Checkers))
        if (checkers.length > 1) {
            // 只能走将帅
            const targets = this.kingAttacks(ksq, us);
            for (const to of targets) {
                if (this._isColorOn(to, us)) continue;
                moveList.push(this._makeMove(ksq, to));
            }
            return moveList;
        }

        // 单个将军 — 对应 Go: 单将军情况
        const checksq = checkers[0];
        const checkerPc = this.board[checksq];
        const checkerPt = typeOf(checkerPc);

        // 1. 将帅逃走 — 对应 Go: AttacksBBEmptyOcc(KING, ksq).And(Pieces(us).Not())
        const kingTargets = this.kingAttacks(ksq, us);
        for (const to of kingTargets) {
            if (this._isColorOn(to, us)) continue;
            // 对应 Go: 如果将军是车/炮，将帅不能沿将军线逃走
            // 因为沿将军线逃走后仍会被攻击
            // LineBB[checksq][ksq].Not().Or(Pieces(notColor(us)))
            // 即：目标格不在将军线上，或者是对方棋子（吃掉将军者）
            if (checkerPt === PTYPE_ROOK || checkerPt === PTYPE_CANNON) {
                // 检查 to 是否在 checksq 和 ksq 的连线（将军线）上
                // 如果在将军线上且不是对方棋子，不能逃到那里
                const isOnLine = this._isOnLine(checksq, ksq, to);
                if (isOnLine && colorOf(this.board[to]) !== (1 - us)) continue;
            }
            moveList.push(this._makeMove(ksq, to));
        }

        // 2. 吃掉将军者 — 找所有能攻击 checksq 的己方棋子
        // 对应 Go: 通过生成所有伪合法走棋，目标为将军者位置
        // 但将帅走棋已在上面处理
        if (checkerPt === PTYPE_CANNON) {
            // 炮将军的特殊情况：可以移走炮架来解将
            // 对应 Go: hurdle = BetweenBB[ksq][checksq].And(Pieces(us))
            // 炮架是己方棋子，移走炮架后炮就失去攻击
            const hurdleSq = this._findHurdleBetween(ksq, checksq);
            if (hurdleSq >= 0) {
                // 炮架是己方棋子，移走它可解将
                // 但移走炮架的棋子不能沿将军线移走（否则仍被将军）
                // 对应 Go: PawnAttacks[us][hurdleSq].And(LineBB[checksq][hurdleSq].Not().And(Pieces(us).Not()))
                const hurdleTargets = this._getPieceTargets(hurdleSq, us);
                for (const to of hurdleTargets) {
                    if (this._isColorOn(to, us)) continue;
                    // 不能沿 checksq-hurdleSq 连线移走
                    if (this._isOnLine(checksq, hurdleSq, to) && !this._isColorOn(to, 1 - us)) continue;
                    moveList.push(this._makeMove(hurdleSq, to));
                }
            }
        }

        // 3. 挡住将军线 — 对应 Go: 非将帅棋子移到将军者和将帅之间
        // 只对车/炮将军有效（马/兵无法挡）
        if (checkerPt === PTYPE_ROOK || checkerPt === PTYPE_CANNON) {
            // 找到将军者和将帅之间的空格
            const betweenSquares = this._squaresBetween(ksq, checksq);
            for (const blockSq of betweenSquares) {
                // 找所有能移到 blockSq 的己方棋子（非将帅）
                for (let sq = 0; sq < SQUARE_NB; sq++) {
                    const pc2 = this.board[sq];
                    if (pc2 === NO_PIECE || colorOf(pc2) !== us || typeOf(pc2) === PTYPE_KING) continue;
                    const targets = this._getPieceTargets(sq, us);
                    if (targets.includes(blockSq)) {
                        moveList.push(this._makeMove(sq, blockSq));
                    }
                }
            }
        }

        // 4. 吃掉将军者（非将帅棋子吃）
        // 任何非将帅棋子都可以直接走到 checksq 吃掉将军者
        // 炮将军时，车/马/兵等都可以直接吃炮（不需要炮架）
        for (let sq = 0; sq < SQUARE_NB; sq++) {
            const pc2 = this.board[sq];
            if (pc2 === NO_PIECE || colorOf(pc2) !== us || typeOf(pc2) === PTYPE_KING) continue;
            const targets = this._getPieceTargets(sq, us);
            if (targets.includes(checksq)) {
                moveList.push(this._makeMove(sq, checksq));
            }
        }

        return moveList;
    }

    // --------------------------------------------------------
    // 生成所有合法走棋 — 对应 Go: GenerateLEGAL(movieList)
    // 如果被将军 → 生成逃将走棋
    // 否则 → 生成伪合法走棋，逐个过滤
    // --------------------------------------------------------
    generateLegal() {
        if (this.isInCheck()) {
            // 对应 Go: Checkers() != Bitboard{} → GenerateEVASIONS
            const evasions = this.generateEvasions();
            // 过滤非法的逃将走棋
            return evasions.filter(m => this.legal(m));
        }

        // 对应 Go: Generate(PSEUDO_LEGAL) 然后用 Legal() 过滤
        const pseudoLegal = this.generatePseudoLegal();
        return pseudoLegal.filter(m => this.legal(m));
    }

    // --------------------------------------------------------
    // 获取某格某方棋子的所有目标格 — 辅助函数
    // --------------------------------------------------------
    _getPieceTargets(sq, us) {
        const pc = this.board[sq];
        if (pc === NO_PIECE) return [];
        const pt = typeOf(pc);
        switch (pt) {
            case PTYPE_ROOK: return this.rookAttacks(sq);
            case PTYPE_KNIGHT: return this.knightAttacks(sq);
            case PTYPE_BISHOP: return this.bishopAttacks(sq, us);
            case PTYPE_ADVISOR: return this.advisorAttacks(sq, us);
            case PTYPE_KING: return this.kingAttacks(sq, us);
            case PTYPE_PAWN: return this.pawnAttacks(sq, us);
            case PTYPE_CANNON: {
                const { captureTargets, quietTargets } = this.cannonAttacks(sq);
                return [...captureTargets, ...quietTargets];
            }
            default: return [];
        }
    }

    // --------------------------------------------------------
    // 检查三个格子是否共线 — 对应 Go: LineBB[checksq][ksq].Not()
    // _isOnLine(s1, s2, s3) — s3 是否在 s1-s2 的连线上
    // --------------------------------------------------------
    _isOnLine(s1, s2, s3) {
        // 横线
        if (rankOf(s1) === rankOf(s2) && rankOf(s2) === rankOf(s3)) return true;
        // 纵线
        if (fileOf(s1) === fileOf(s2) && fileOf(s2) === fileOf(s3)) return true;
        return false;
    }

    // --------------------------------------------------------
    // 找到两个格子之间的所有空格 — 对应 Go: BetweenBB[s1][s2]
    // --------------------------------------------------------
    _squaresBetween(s1, s2) {
        const squares = [];

        // 同列（纵向）
        if (fileOf(s1) === fileOf(s2)) {
            const minR = Math.min(rankOf(s1), rankOf(s2));
            const maxR = Math.max(rankOf(s1), rankOf(s2));
            for (let r = minR + 1; r < maxR; r++) {
                squares.push(makeSquare(fileOf(s1), r));
            }
        }
        // 同行（横向）
        else if (rankOf(s1) === rankOf(s2)) {
            const minF = Math.min(fileOf(s1), fileOf(s2));
            const maxF = Math.max(fileOf(s1), fileOf(s2));
            for (let f = minF + 1; f < maxF; f++) {
                squares.push(makeSquare(f, rankOf(s1)));
            }
        }

        return squares;
    }

    // --------------------------------------------------------
    // 找炮架位置 — 炮将军时，将帅和炮之间己方棋子（炮架）
    // 对应 Go: BetweenBB[ksq][checksq].And(Pieces(us))
    // --------------------------------------------------------
    _findHurdleBetween(ksq, checksq) {
        const between = this._squaresBetween(ksq, checksq);
        for (const sq of between) {
            const pc = this.board[sq];
            if (pc !== NO_PIECE && colorOf(pc) === this.sideToMove) {
                return sq;
            }
        }
        return -1;
    }

    // ============================================================
    // 步骤6：走棋执行与撤销 — 对应 Go: DoMove / UndoMove / StateInfo
    // ============================================================

    // --------------------------------------------------------
    // 执行走棋 — 对应 Go: DoMove(m, newSt)
    // 保存状态信息到 moveHistory，修改棋盘，切换走棋方
    // --------------------------------------------------------
    doMove(move) {
        const from = this._fromSq(move);
        const to = this._toSq(move);
        const movedPc = this.board[from];
        const capturedPc = this.board[to];
        const us = this.sideToMove;
        const them = 1 - us;

        // 对应 Go: StateInfo — 保存所有需要撤销的信息
        const st = {
            move: move,
            from: from,
            to: to,
            movedPc: movedPc,
            capturedPc: capturedPc,
            sideToMove: us,
            gamePly: this.gamePly,
            kingSq: [this.kingSq[0], this.kingSq[1]], // 保存双方将帅位置
            pieceCount: [...this.pieceCount],           // 保存棋子计数
            // 对应 Go: givesCheck 计算
            givesCheck: this.givesCheck(move),
        };

        // 对应 Go: pos.Nodes++
        this.nodes++;

        // 对应 Go: pos.GamePly++
        this.gamePly++;

        // 对应 Go: captured != NO_PIECE → RemovePiece(capsq)
        if (capturedPc !== NO_PIECE) {
            this.board[to] = NO_PIECE;
            this.pieceCount[capturedPc]--;
            // 如果被吃的是对方将帅,更新 kingSq (防护措施)
            if (typeOf(capturedPc) === PTYPE_KING) {
                this.kingSq[them] = -1;
            }
        }

        // 对应 Go: MovePiece(from, to)
        this.board[from] = NO_PIECE;
        this.board[to] = movedPc;

        // 对应 Go: 更新将帅位置（MovePiece 内部已处理）
        if (typeOf(movedPc) === PTYPE_KING) {
            this.kingSq[us] = to;
        }

        // 对应 Go: pos.SideToMove = notColor(pos.SideToMove)
        this.sideToMove = them;

        // 对应 Go: st.lastMove = m
        // 对应 Go: pos.LastMoveTo = to, pos.LastMovePc = pc
        this.lastMoveTo = to;
        this.lastMovePc = movedPc;

        // Push state to history — 对应 Go: pos.St.Push(newSt)
        this.moveHistory.push(st);

        return st;
    }

    // --------------------------------------------------------
    // 撤销走棋 — 对应 Go: UndoMove(m)
    // 从 moveHistory 弹出状态，恢复棋盘，切换走棋方
    // --------------------------------------------------------
    undoMove() {
        if (this.moveHistory.length === 0) return null;

        // Pop state from history — 对应 Go: pos.St.Pop()
        const st = this.moveHistory.pop();

        // 对应 Go: pos.SideToMove = notColor(pos.SideToMove)
        this.sideToMove = st.sideToMove;

        // 对应 Go: pos.GamePly--
        this.gamePly = st.gamePly;

        const from = st.from;
        const to = st.to;
        const movedPc = st.movedPc;
        const capturedPc = st.capturedPc;

        // 对应 Go: MovePiece(to, from) — 把棋子从 to 移回 from
        this.board[to] = NO_PIECE;
        this.board[from] = movedPc;

        // 对应 Go: 恢复将帅位置
        if (typeOf(movedPc) === PTYPE_KING) {
            this.kingSq[st.sideToMove] = from;
        }

        // 对应 Go: if st.capturedPiece != NO_PIECE → PutPiece(captured, capsq)
        if (capturedPc !== NO_PIECE) {
            this.board[to] = capturedPc;
            this.pieceCount[capturedPc]++;
        }

        // 对应 Go: 恢复 pieceCount（从保存的状态恢复）
        this.pieceCount = st.pieceCount;

        // 对应 Go: 恢复 counter-move tracking
        // st.prevLastMoveTo / prevLastMovePc 保存在前一个状态中
        // JS 简化：从上一个状态恢复
        if (this.moveHistory.length > 0) {
            const prevSt = this.moveHistory[this.moveHistory.length - 1];
            this.lastMoveTo = prevSt.to;
            this.lastMovePc = prevSt.movedPc;
        } else {
            this.lastMoveTo = -1;
            this.lastMovePc = NO_PIECE;
        }

        return st;
    }

    // --------------------------------------------------------
    // Null Move（空走）— 对应 Go: DoNullMove(newSt)
    // 仅切换走棋方，不移动任何棋子。用于 null move pruning
    // --------------------------------------------------------
    doNullMove() {
        const st = {
            move: 0, // MOVE_NULL
            from: -1,
            to: -1,
            movedPc: NO_PIECE,
            capturedPc: NO_PIECE,
            sideToMove: this.sideToMove,
            gamePly: this.gamePly,
            kingSq: [this.kingSq[0], this.kingSq[1]],
            pieceCount: [...this.pieceCount],
            givesCheck: false,
            isNullMove: true,
        };

        this.sideToMove = 1 - this.sideToMove;
        this.gamePly++;
        this.moveHistory.push(st);

        return st;
    }

    undoNullMove() {
        if (this.moveHistory.length === 0) return null;
        const st = this.moveHistory.pop();
        if (!st.isNullMove) return null; // safety check

        this.sideToMove = st.sideToMove;
        this.gamePly = st.gamePly;

        return st;
    }

    // --------------------------------------------------------
    // 获取走棋历史长度 — 用于 UI 显示步数
    // --------------------------------------------------------
    moveHistoryLength() {
        return this.moveHistory.length;
    }

    // --------------------------------------------------------
    // 判断是否吃子走棋 — 对应 Go: pos.Capture(m)
    // --------------------------------------------------------
    isCapture(move) {
        const to = this._toSq(move);
        return this.board[to] !== NO_PIECE;
    }

    // --------------------------------------------------------
    // 获取被吃棋子 — 对应 Go: st.capturedPiece
    // --------------------------------------------------------
    capturedPiece() {
        if (this.moveHistory.length === 0) return NO_PIECE;
        return this.moveHistory[this.moveHistory.length - 1].capturedPc;
    }

    // ============================================================
    // 步骤7：游戏状态查询
    // ============================================================

    // --------------------------------------------------------
    // 获取棋盘状态JSON — 对应 Go: engineGetBoard()
    // 返回 JSON 字符串：{board, sideToMove, inCheck, isGameOver, lastMoveFrom, lastMoveTo}
    // --------------------------------------------------------
    getBoard() {
        // 对应 Go: pos.Checkers().IsNotZero()
        const inCheck = this.isInCheck();

        // 安全检查: 如果对方将帅不在棋盘上(被吃),游戏结束
        // 正常情况下不应该发生,但作为防护措施
        const us = this.sideToMove;
        const them = 1 - us;
        const oppKsq = this.kingSq[them];
        const oppKingMissing = oppKsq < 0 || this.board[oppKsq] !== (them === WHITE ? W_KING : B_KING);

        // 对应 Go: pos.GenerateLEGAL(list[:]); size == 0 → IsGameOver
        // 过滤掉吃对方将帅的走棋(不应该出现在UI中)
        const allLegal = this.generateLegal();
        const oppKingSq = this.kingSq[them];
        const legalMoves = allLegal.filter(m => this._toSq(m) !== oppKingSq);
        const isGameOver = legalMoves.length === 0 || oppKingMissing;

        // 对应 Go: moveHistory[last].move → FromSQ/ToSQ
        let lastMoveFrom = -1;
        let lastMoveTo = -1;
        if (this.moveHistory.length > 0) {
            const last = this.moveHistory[this.moveHistory.length - 1];
            lastMoveFrom = last.from;
            lastMoveTo = last.to;
        }

        const state = {
            board: [...this.board],
            sideToMove: this.sideToMove,
            inCheck: inCheck,
            isGameOver: isGameOver,
            lastMoveFrom: lastMoveFrom,
            lastMoveTo: lastMoveTo,
        };

        return JSON.stringify(state);
    }

    // --------------------------------------------------------
    // 获取某格的合法目标格数组 — 对应 Go: engineGetLegalMovesFrom(sq)
    // 返回 JSON 字符串数组：目标格索引列表
    // --------------------------------------------------------
    getLegalMovesFrom(sq) {
        if (sq < 0 || sq >= SQUARE_NB) return '[]';

        // 过滤掉吃对方将帅的走棋 — 在中国象棋中不能吃对方将帅
        const allLegal = this.generateLegal();
        const oppKingSq = this.kingSq[1 - this.sideToMove];
        const targets = [];
        for (const m of allLegal) {
            if (this._fromSq(m) === sq && this._toSq(m) !== oppKingSq) {
                targets.push(this._toSq(m));
            }
        }

        return JSON.stringify(targets);
    }

    // ============================================================
    // 步骤8：AI搜索 
    // ============================================================

    // --------------------------------------------------------
    // 搜索基础设施初始化
    // --------------------------------------------------------
    _initSearch() {
        this.killers = []; // [ply][0..1] killer moves
        this.historyTable = new Array(2).fill(null).map(() =>
            new Array(SQUARE_NB).fill(null).map(() => new Array(SQUARE_NB).fill(0)));
        this.counterMoves = new Array(PIECE_NB).fill(null).map(() => new Array(SQUARE_NB).fill(0));
        this.pvTable = [];
        this.pvLength = [];
        this.stopFlag = false;
        this.startTime = 0;
        this.timeLimitMs = 0;
        // TT (transposition table) — simplified hash map
        this.tt = {};
        this.ttAge = 0;
    }

    _clearSearch() {
        this.killers = [];
        this.pvTable = [];
        this.pvLength = [];
        this.stopFlag = false;
        this.nodes = 0;
        this.ttAge++;
        // History aging: divide by 2
        for (let c = 0; c < 2; c++) {
            for (let f = 0; f < SQUARE_NB; f++) {
                for (let t = 0; t < SQUARE_NB; t++) {
                    this.historyTable[c][f][t] = Math.floor(this.historyTable[c][f][t] / 2);
                }
            }
        }
    }

    // --------------------------------------------------------
    // 评估函数 — 对应 Go: evaluation.go
    // 简化版：子力价值 + PST位置表 + 阶段加权
    // --------------------------------------------------------
    evaluate() {
        let phase = 0;
        let mgScore = [0, 0]; // [WHITE, BLACK]
        let egScore = [0, 0];

        for (let sq = 0; sq < SQUARE_NB; sq++) {
            const pc = this.board[sq];
            if (pc === NO_PIECE) continue;
            const pt = typeOf(pc);
            const c = colorOf(pc);
            // PST index: for BLACK, flip the square
            const idx = c === WHITE ? sq : this._flipSquare(sq);

            if (pt !== PTYPE_KING) {
                mgScore[c] += PIECE_VALUE_MG[pc];
                egScore[c] += PIECE_VALUE_EG[pc];
                phase += this._phaseContribution(pt);
            }
            mgScore[c] += PST_MG[pt][idx];
            egScore[c] += PST_EG[pt][idx];
        }

        phase = Math.min(phase, TOTAL_PHASE);
        const mg = mgScore[WHITE] - mgScore[BLACK];
        const eg = egScore[WHITE] - egScore[BLACK];
        let score = Math.floor((mg * phase + eg * (TOTAL_PHASE - phase)) / TOTAL_PHASE);
        score += 3; // tempo bonus
        if (this.sideToMove === BLACK) score = -score;
        return score;
    }

    _flipSquare(sq) {
        const f = fileOf(sq);
        const r = 9 - rankOf(sq);
        return r * 9 + f;
    }

    _phaseContribution(pt) {
        switch (pt) {
            case PTYPE_ROOK: return 6;
            case PTYPE_KNIGHT: return 3;
            case PTYPE_CANNON: return 3;
            case PTYPE_ADVISOR: return 1;
            case PTYPE_BISHOP: return 1;
            default: return 0;
        }
    }

    // --------------------------------------------------------
    // SEE (静态交换评估) — 对应 Go: see.go
    // 简化版：不考虑炮架移除后重算攻击者
    // --------------------------------------------------------
    see(move) {
        let from = this._fromSq(move);
        const to = this._toSq(move);
        const target = this.board[to];
        if (target === NO_PIECE) return 0;

        const gain = new Array(32).fill(0);
        let depth = 0;
        gain[depth] = SEE_VALUES[typeOf(target)];

        let stm = colorOf(this.board[from]);
        let movedPt = typeOf(this.board[from]);

        // Collect initial attackers to 'to' square
        let attackers = this._collectAttackersTo(to);

        while (true) {
            depth++;
            gain[depth] = SEE_VALUES[movedPt] - gain[depth - 1];

            if (Math.max(-gain[depth - 1], gain[depth]) < 0) break;

            // Remove the piece that just captured from attackers
            attackers = attackers.filter(s => s !== from);

            stm = 1 - stm;

            // Find least valuable attacker of current side
            const stmAttackers = attackers.filter(s => {
                const pc = this.board[s];
                return pc !== NO_PIECE && colorOf(pc) === stm;
            });

            if (stmAttackers.length === 0) break;

            // Pick least valuable attacker
            let bestIdx = 0;
            let bestVal = SEE_VALUES[typeOf(this.board[stmAttackers[0]])];
            for (let i = 1; i < stmAttackers.length; i++) {
                const val = SEE_VALUES[typeOf(this.board[stmAttackers[i]])];
                if (val < bestVal) { bestVal = val; bestIdx = i; }
            }
            from = stmAttackers[bestIdx];
            movedPt = typeOf(this.board[from]);
        }

        // Negamax the gain list
        for (depth--; depth > 0; depth--) {
            gain[depth - 1] = -Math.max(-gain[depth - 1], gain[depth]);
        }
        return gain[0];
    }

    _collectAttackersTo(sq) {
        // 对应 Go: AttackersTo(sq, occupied)
        // 简化版：收集所有能攻击 sq 的棋子位置
        const attackers = [];
        for (let s = 0; s < SQUARE_NB; s++) {
            const pc = this.board[s];
            if (pc === NO_PIECE) continue;
            const pt = typeOf(pc);
            const c = colorOf(pc);
            switch (pt) {
                case PTYPE_ROOK:
                    if (this.rookAttacks(s).includes(sq)) attackers.push(s);
                    break;
                case PTYPE_KNIGHT:
                    if (this.knightAttacks(s).includes(sq)) attackers.push(s);
                    break;
                case PTYPE_CANNON:
                    if (this.cannonAttacks(s).captureTargets.includes(sq)) attackers.push(s);
                    break;
                case PTYPE_PAWN:
                    if (this.pawnAttacks(s, c).includes(sq)) attackers.push(s);
                    break;
                case PTYPE_KING:
                    if (this.kingAttacks(s, c).includes(sq)) attackers.push(s);
                    break;
                case PTYPE_ADVISOR:
                    if (this.advisorAttacks(s, c).includes(sq)) attackers.push(s);
                    break;
                case PTYPE_BISHOP:
                    if (this.bishopAttacks(s, c).includes(sq)) attackers.push(s);
                    break;
            }
        }
        return attackers;
    }

    // --------------------------------------------------------
    // 走棋排序 (MovePicker) — 对应 Go: movepicker.go
    // 简化版：生成所有合法走棋后排序
    // --------------------------------------------------------
    _pickMoves(ttMove, ply) {
        const legalMoves = this.generateLegal();
        const moves = [];

        for (const m of legalMoves) {
            const from = this._fromSq(m);
            const to = this._toSq(m);
            const isCapture = this.board[to] !== NO_PIECE;
            const movedPc = this.board[from];

            let score = 0;
            if (m === ttMove) {
                score = 100000; // TT move always first
            } else if (isCapture) {
                // MVV-LVA: victim value * 16 - attacker value / 8
                const victim = this.board[to];
                score = PIECE_VALUE_MG[victim] * 16 - PIECE_VALUE_MG[movedPc] / 8;
                // SEE bonus
                const seeScore = this.see(m);
                score += seeScore * 4;
                if (seeScore < 0) score += seeScore * 8;
                // Check bonus
                if (this.givesCheck(m)) score += 48;
            } else {
                // Quiet moves: killer moves first, then history
                const k1 = (this.killers[ply] && this.killers[ply][0]) || 0;
                const k2 = (this.killers[ply] && this.killers[ply][1]) || 0;
                if (m === k1) score = 90000;
                else if (m === k2) score = 80000;
                else {
                    const cm = this._getCounterMove();
                    if (m === cm) score = 70000;
                    else score = this.historyTable[this.sideToMove][from][to];
                }
            }
            moves.push({ move: m, score });
        }

        // Sort by score descending
        moves.sort((a, b) => b.score - a.score);
        return moves.map(m => m.move);
    }

    _pickMovesQuiescence(ttMove) {
        // Quiescence: only capture moves (and TT move if capture)
        const legalMoves = this.generateLegal();
        const moves = [];

        for (const m of legalMoves) {
            const from = this._fromSq(m);
            const to = this._toSq(m);
            const isCapture = this.board[to] !== NO_PIECE;
            if (!isCapture && m !== ttMove) continue; // skip quiets in qsearch

            let score = 0;
            if (m === ttMove) {
                score = 100000;
            } else {
                const victim = this.board[to];
                const movedPc = this.board[from];
                score = PIECE_VALUE_MG[victim] * 16 - PIECE_VALUE_MG[movedPc] / 8;
                const seeScore = this.see(m);
                score += seeScore * 4;
                if (seeScore < 0) score += seeScore * 8;
            }
            moves.push({ move: m, score });
        }

        moves.sort((a, b) => b.score - a.score);
        return moves.map(m => m.move);
    }

    // --------------------------------------------------------
    // Killer / Counter-move / History 
    // --------------------------------------------------------
    _storeKiller(move, ply) {
        if (!this.killers[ply]) this.killers[ply] = [0, 0];
        if (this.killers[ply][0] !== move) {
            this.killers[ply][1] = this.killers[ply][0];
            this.killers[ply][0] = move;
        }
    }

    _getCounterMove() {
        if (this.moveHistory.length > 0) {
            const prev = this.moveHistory[this.moveHistory.length - 1];
            return this.counterMoves[prev.movedPc][prev.to];
        }
        return 0;
    }

    _storeCounterMove(move) {
        if (this.moveHistory.length > 0) {
            const prev = this.moveHistory[this.moveHistory.length - 1];
            this.counterMoves[prev.movedPc][prev.to] = move;
        }
    }

    _updateHistory(move, bonus) {
        const from = this._fromSq(move);
        const to = this._toSq(move);
        const c = this.sideToMove;
        const entry = this.historyTable[c][from][to];
        // Gravity formula to prevent overflow — 对应 Go: bonus - entry*abs(bonus)/maxHistory
        this.historyTable[c][from][to] = entry + bonus - Math.floor(entry * Math.abs(bonus) / MAX_HISTORY);
    }

    // --------------------------------------------------------
    // 置换表 (TT) — 对应 Go: tt.go
    // 简化版：用 JS 对象做 hash map
    // --------------------------------------------------------
    _ttProbe(key) {
        const entry = this.tt[key];
        if (entry) return entry;
        return null;
    }

    _ttStore(key, score, bestMove, depth, ply, flag) {
        // Adjust mate scores for storage
        let adjustedScore = score;
        if (adjustedScore < -MATE_SCORE) adjustedScore += ply;
        if (adjustedScore > MATE_SCORE) adjustedScore -= ply;

        const existing = this.tt[key];
        // Replace if: different age, higher depth, or exact bound
        if (!existing || existing.age !== this.ttAge || existing.depth <= depth || flag === TT_EXACT) {
            this.tt[key] = {
                key, score: adjustedScore, bestMove, depth, flag, age: this.ttAge,
            };
        }
    }

    // --------------------------------------------------------
    // PV (Principal Variation) — 对应 Go: PvTable / PvLength
    // --------------------------------------------------------
    _storePvMove(move, ply) {
        if (!this.pvTable[ply]) this.pvTable[ply] = [];
        this.pvTable[ply][ply] = move;
        if (this.pvLength[ply + 1]) {
            for (let next = ply + 1; next < this.pvLength[ply + 1]; next++) {
                this.pvTable[ply][next] = this.pvTable[ply + 1][next];
            }
        }
        this.pvLength[ply] = this.pvLength[ply + 1] || ply + 1;
    }

    // --------------------------------------------------------
    // 静态搜索 (Quiescence) — 对应 Go: Quiescence()
    // 只搜索吃子走棋，防止水平线效应
    // --------------------------------------------------------
    _quiescence(alpha, beta, ply) {
        this.pvLength[ply] = ply;
        const evaluation = this.evaluate();

        if (evaluation >= beta) return evaluation;
        if (evaluation > alpha) alpha = evaluation;

        const moves = this._pickMovesQuiescence(0);

        for (const move of moves) {
            // Skip losing captures in quiescence (SEE < 0) — 对应 Go
            if (this.see(move) < 0) continue;

            const st = this.doMove(move);
            const score = -this._quiescence(-beta, -alpha, ply + 1);
            this.undoMove();

            if (score > alpha) {
                this._storePvMove(move, ply);
                alpha = score;
                if (score >= beta) return score;
            }
        }
        return alpha;
    }

    // --------------------------------------------------------
    // Negamax 搜索 — 对应 Go: Negamax()
    // 核心：alpha-beta剪枝 + PVS + LMR + null move pruning
    // --------------------------------------------------------
    _negamax(alpha, beta, depth, doNullMove, ply) {
        // Check time periodically — 对应 Go: pos.Nodes&4095 == 0 && shouldStop()
        if (this.nodes & 4095 === 0 && this._shouldStop()) return 0;

        this.pvLength[ply] = ply;
        const rootNode = ply === 0;
        const pvNode = alpha !== beta - 1;
        let hashFlag = TT_ALPHA;
        let bestMove = 0;

        // TT probe — 对应 Go: readHashEntry
        let ttMove = 0;
        if (!rootNode) {
            const key = this._positionKey();
            const ttEntry = this._ttProbe(key);
            if (ttEntry) {
                ttMove = ttEntry.bestMove;
                if (ttEntry.depth >= depth && !pvNode) {
                    let ttScore = ttEntry.score;
                    // Adjust mate scores for ply
                    if (ttScore < -MATE_SCORE) ttScore += ply;
                    if (ttScore > MATE_SCORE) ttScore -= ply;
                    if (ttEntry.flag === TT_EXACT) return ttScore;
                    if (ttEntry.flag === TT_ALPHA && ttScore <= alpha) return alpha;
                    if (ttEntry.flag === TT_BETA && ttScore >= beta) return beta;
                }
            }
        }

        // Leaf node: quiescence search — 对应 Go: depth == 0
        if (depth <= 0) {
            return this._quiescence(alpha, beta, ply);
        }

        // Mate distance pruning — 对应 Go
        if (!rootNode) {
            const matingScore = MATE_VALUE - ply;
            if (alpha < -matingScore) alpha = -matingScore;
            if (beta > matingScore - 1) beta = matingScore - 1;
            if (alpha >= beta) return alpha;
        }

        const inCheck = this.isInCheck();
        if (inCheck) depth++; // Check extension — 对应 Go

        let staticEval = 0;
        if (!pvNode && !inCheck) {
            staticEval = this.evaluate();

            // Razoring — 对应 Go: depth <= 3 && staticEval+margin < alpha
            if (depth <= 3 && !rootNode) {
                const razoringMargin = 300 + 200 * depth;
                if (staticEval + razoringMargin < alpha) {
                    if (depth === 1) return this._quiescence(alpha, beta, ply);
                    const qScore = this._quiescence(alpha, beta, ply);
                    if (qScore < alpha) return qScore;
                }
            }

            // Reverse futility pruning — 对应 Go: staticEval - 80*depth >= beta
            if (depth <= 5 && !rootNode && staticEval - 80 * depth >= beta) {
                return staticEval;
            }

            // Null move pruning — 对应 Go: doNullMove && depth > 2 && staticEval >= beta
            if (doNullMove && ply > 0 && depth > 2 && staticEval >= beta) {
                let r = 3 + Math.floor(depth / 6);
                if (r > depth - 1) r = depth - 1;
                this.doNullMove();
                const score = -this._negamax(-beta, -beta + 1, depth - 1 - r, false, ply + 1);
                this.undoNullMove();
                if (score >= beta) return beta;
            }
        }

        // Futility pruning condition — 对应 Go
        let futilityPruning = false;
        if (!pvNode && !inCheck && depth <= 3) {
            const futilityMargin = 200 * depth;
            const evalForFutility = staticEval || this.evaluate();
            if (Math.abs(alpha) < MATE_SCORE && evalForFutility + futilityMargin <= alpha) {
                futilityPruning = true;
            }
        }

        // Move ordering via MovePicker — 对应 Go: InitalizeMovePicker
        const moves = this._pickMoves(ttMove, ply);
        let legalMoves = 0;
        let movesSearched = 0;
        const quietsSearched = [];

        for (const currentMove of moves) {
            const from = this._fromSq(currentMove);
            const to = this._toSq(currentMove);
            const isCapture = this.board[to] !== NO_PIECE;

            // Futility pruning: skip quiet non-checking moves — 对应 Go
            if (futilityPruning && movesSearched > 0 && !isCapture && !this.givesCheck(currentMove)) {
                continue;
            }

            // Do move — 对应 Go: pos.DoMove(currentMove, &st)
            this.doMove(currentMove);
            legalMoves++;

            // PVS + LMR — 对应 Go
            let score;
            if (movesSearched === 0) {
                // First move: full window search — 对应 Go: PVS first move
                score = -this._negamax(-beta, -alpha, depth - 1, true, ply + 1);
            } else {
                let reduction = 0;

                // LMR: reduce depth for late quiet moves — 对应 Go
                if (depth >= 3 && movesSearched >= 3 && !isCapture && !inCheck) {
                    const d = Math.min(depth, 63);
                    const m = Math.min(movesSearched, 63);
                    reduction = Math.floor(0.75 + Math.log(d) * Math.log(m) / 2.25);

                    // Reduce less for killer moves — uses killers from BEFORE doMove (same ply)
                    const k1 = (this.killers[ply] && this.killers[ply][0]) || 0;
                    const k2 = (this.killers[ply] && this.killers[ply][1]) || 0;
                    if (currentMove === k1 || currentMove === k2) {
                        if (reduction > 0) reduction--;
                    }

                    // Adjust by history score — uses sideToMove BEFORE doMove
                    const histScore = this.historyTable[1 - this.sideToMove][from][to]; // sideToMove has been flipped by doMove
                    if (histScore > 0 && reduction > 0) reduction--;
                    else if (histScore < -100) reduction++;

                    // Don't reduce below 1
                    if (reduction >= depth - 1) reduction = depth - 2;
                }

                // PVS: search with null window — 对应 Go
                score = -this._negamax(-alpha - 1, -alpha, depth - 1 - reduction, true, ply + 1);

                // Re-search at full depth if LMR failed high
                if (reduction > 0 && score > alpha) {
                    score = -this._negamax(-alpha - 1, -alpha, depth - 1, true, ply + 1);
                }

                // Re-search with full window if PVS failed high in PV nodes
                if (score > alpha && score < beta) {
                    score = -this._negamax(-beta, -alpha, depth - 1, true, ply + 1);
                }
            }

            // Undo move — 对应 Go: pos.UndoMove(currentMove)
            this.undoMove();
            movesSearched++;

            // Check for search abort
            if (this._shouldStop()) return 0;

            if (score > alpha) {
                hashFlag = TT_EXACT;
                bestMove = currentMove;
                alpha = score;
                this._storePvMove(currentMove, ply);

                if (score >= beta) {
                    // Store TT entry with beta flag
                    this._ttStore(this._positionKey(), beta, bestMove, depth, ply, TT_BETA);

                    if (!isCapture) {
                        this._storeKiller(currentMove, ply);
                        // Update history — 对应 Go: bonus = depth^2
                        const bonus = depth * depth;
                        this._updateHistory(currentMove, bonus);
                        // History malus — 对应 Go
                        for (let i = 0; i < quietsSearched.length; i++) {
                            this._updateHistory(quietsSearched[i], -bonus);
                        }
                        this._storeCounterMove(currentMove);
                    }
                    return beta;
                }
            }

            // Track searched quiet moves for history malus
            if (!isCapture) quietsSearched.push(currentMove);
        }

        // No legal moves: checkmate or stalemate — 对应 Go
        // In xiangqi, stalemate = loss for side with no moves
        if (legalMoves === 0) {
            return -(MATE_VALUE - ply);
        }

        // Store TT entry
        this._ttStore(this._positionKey(), alpha, bestMove, depth, ply, hashFlag);
        return alpha;
    }

    // --------------------------------------------------------
    // 位置哈希键 — 用于 TT probe/store
    // 简化版：基于棋盘内容的字符串哈希
    // --------------------------------------------------------
    _positionKey() {
        // Simple hash: board + sideToMove
        let key = this.sideToMove;
        for (let sq = 0; sq < SQUARE_NB; sq++) {
            key = ((key << 5) - key + this.board[sq]) | 0;
        }
        return key;
    }

    // --------------------------------------------------------
    // 时间控制 — 对应 Go: shouldStop()
    // --------------------------------------------------------
    _shouldStop() {
        if (this.stopFlag) return true;
        if (this.timeLimitMs > 0) {
            const elapsed = Date.now() - this.startTime;
            if (elapsed >= this.timeLimitMs) {
                this.stopFlag = true;
                return true;
            }
        }
        return false;
    }

    // --------------------------------------------------------
    // 迭代加深搜索入口 — 对应 Go: SearchPositionWithLimits()
    // --------------------------------------------------------
    searchPosition(depth, timeMs) {
        if (!this.historyTable) this._initSearch();
        this._clearSearch();
        this.startTime = Date.now();
        this.timeLimitMs = timeMs || 0;
        this.stopFlag = false;

        let prevScore = 0;
        let bestMove = 0;

        // Iterative deepening — 对应 Go
        for (let currentDepth = 1; currentDepth <= depth; currentDepth++) {
            let alpha = -VALUE_INFINITE;
            let beta = VALUE_INFINITE;

            // Aspiration windows for depth > 2 — 对应 Go
            if (currentDepth > 2) {
                const window = 30;
                alpha = Math.max(prevScore - window, -VALUE_INFINITE);
                beta = Math.min(prevScore + window, VALUE_INFINITE);
            }

            const score = this._negamax(alpha, beta, currentDepth, true, 0);

            // Re-search with wider windows if aspiration failed — 对应 Go
            if (currentDepth > 2 && (score <= alpha || score >= beta)) {
                const window = 60;
                alpha = Math.max(prevScore - window, -VALUE_INFINITE);
                beta = Math.min(prevScore + window, VALUE_INFINITE);
                const score2 = this._negamax(alpha, beta, currentDepth, true, 0);

                // Full window if still failing
                if (score2 <= alpha || score2 >= beta) {
                    this._negamax(-VALUE_INFINITE, VALUE_INFINITE, currentDepth, true, 0);
                }
            }

            // If search was stopped mid-iteration, use best move from last complete iteration
            if (this._shouldStop() && currentDepth > 1) break;

            prevScore = score;
            bestMove = this.pvTable[0] ? this.pvTable[0][0] : 0;
        }

        if (!bestMove && this.pvTable[0]) {
            bestMove = this.pvTable[0][0];
        }
        return bestMove;
    }

    // --------------------------------------------------------
    // 走棋字符串转换 — 对应 Go: Move2Str
    // --------------------------------------------------------
    moveToStr(move) {
        const from = this._fromSq(move);
        const to = this._toSq(move);
        const ff = fileOf(from);
        const fr = rankOf(from);
        const tf = fileOf(to);
        const tr = rankOf(to);
        // UCCI format: a0-i9
        return `${String.fromCharCode(97 + ff)}${fr}${String.fromCharCode(97 + tf)}${tr}`;
    }
}

// Export as global for app.js compatibility
function pieceFromChar(ch) {
    return XiangqiEngine.pieceFromChar(ch);
}

// 显式挂到全局，供主线程其余脚本、Web Worker 与 Node 回归测试复用。
globalThis.XiangqiEngine = XiangqiEngine;
