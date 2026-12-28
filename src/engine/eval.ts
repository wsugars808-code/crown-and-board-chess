import {
  Board,
  WHITE,
  BLACK,
  EMPTY,
  WP,
  WB,
  WR,
  WK,
  BP,
  BB,
  BR,
  sq64To0x88,
} from './board';

// PeSTO middlegame & endgame material values (centipawns)
export const MG_VALUE = [82, 337, 365, 477, 1025, 0];
export const EG_VALUE = [94, 281, 297, 512, 936, 0];

// Game phase weights per piece type [P, N, B, R, Q, K]
const PHASE_WEIGHT = [0, 1, 1, 2, 4, 0];
const MAX_PHASE = 24;

// PeSTO Piece-Square Tables (indexed 0..63 from White's perspective: a8=0 .. h1=63)
const MG_PAWN = [
    0,   0,   0,   0,   0,   0,   0,   0,
   98, 134,  61,  95,  68, 126,  34, -11,
   -6,   7,  26,  31,  65,  56,  25, -20,
  -14,  13,   6,  21,  23,  12,  17, -23,
  -27,  -2,  -5,  12,  17,   6,  10, -25,
  -26,  -4,  -4, -10,   3,   3,  33, -12,
  -35,  -1, -20, -23, -15,  24,  38, -22,
    0,   0,   0,   0,   0,   0,   0,   0,
];

const EG_PAWN = [
    0,   0,   0,   0,   0,   0,   0,   0,
  178, 173, 158, 134, 147, 132, 165, 187,
   94, 100,  85,  67,  56,  53,  82,  84,
   32,  24,  13,   5,  -2,   4,  17,  17,
   13,   9,  -3,  -7,  -7,  -8,   3,  -1,
    4,   7,  -6,   1,   0,  -5,  -1,  -8,
   13,   8,   8,  10,  13,   0,   2,  -7,
    0,   0,   0,   0,   0,   0,   0,   0,
];

const MG_KNIGHT = [
 -167, -89, -34, -49,  61, -97, -15, -107,
  -73, -41,  72,  36,  23,  62,   7,  -17,
  -47,  60,  37,  65,  84, 129,  73,   44,
   -9,  17,  19,  53,  37,  69,  18,   22,
  -13,   4,  16,  13,  28,  19,  21,   -8,
  -23,  -9,  12,  10,  19,  17,  25,  -16,
  -29, -53, -12,  -3,  -1,  18, -14,  -19,
 -105, -21, -58, -33, -17, -28, -19,  -23,
];

const EG_KNIGHT = [
  -58, -38, -13, -28, -31, -27, -63, -99,
  -25,  -8, -25,  -2,  -9, -25, -24, -52,
  -24, -20,  10,   9,  -1,  -9, -19, -41,
  -17,   3,  22,  22,  22,  11,   8, -18,
  -18,  -6,  16,  25,  16,  17,   4, -18,
  -23,  -3,  -1,  15,  10,  -3, -20, -22,
  -42, -20, -10,  -5,  -2, -20, -23, -44,
  -29, -51, -23, -15, -22, -18, -50, -64,
];

const MG_BISHOP = [
  -29,   4, -82, -37, -25, -42,   7,  -8,
  -26,  16, -18, -13,  30,  59,  18, -47,
  -16,  37,  43,  40,  35,  50,  37,  -2,
   -4,   5,  19,  50,  37,  37,   7,  -2,
   -6,  13,  13,  26,  34,  12,  10,   4,
    0,  15,  15,  15,  14,  27,  18,  10,
    4,  15,  16,   0,   7,  21,  33,   1,
  -33,  -3, -14, -21, -13, -12, -39, -21,
];

const EG_BISHOP = [
  -14, -21, -11,  -8,  -7,  -9, -17, -24,
   -8,  -4,   7, -12,  -3, -13,  -4, -14,
    2,  -8,   0,  -1,  -2,   6,   0,   4,
   -3,   9,  12,   9,  14,  10,   3,   2,
   -6,   3,  13,  19,   7,  10,  -3,  -9,
  -12,  -3,   8,  10,  13,   3,  -7, -15,
  -14, -18,  -7,  -1,   4,  -9, -15, -27,
  -23,  -9, -23,  -5,  -9, -16,  -5, -17,
];

const MG_ROOK = [
   32,  42,  32,  51,  63,   9,  31,  43,
   27,  32,  58,  62,  80,  67,  26,  44,
   -5,  19,  26,  36,  17,  45,  61,  16,
  -24, -11,   7,  26,  24,  35,  -8, -20,
  -36, -26, -12,  -1,   9,  -7,   6, -23,
  -45, -25, -16, -17,   3,   0,  -5, -33,
  -44, -16, -20,  -9,  -1,  11,  -6, -71,
  -19, -13,   1,  17,  16,   7, -37, -26,
];

const EG_ROOK = [
   13,  10,  18,  15,  12,  12,   8,   5,
   11,  13,  13,  11,  -3,   3,   8,   3,
    7,   7,   7,   5,   4,  -3,  -5,  -3,
    4,   3,  13,   1,   2,   1,  -1,   2,
    3,   5,   8,   4,  -5,  -6,  -8, -11,
   -4,   0,  -5,  -1,  -7, -12,  -8, -16,
   -6,  -6,   0,   2,  -9,  -9, -11,  -3,
   -9,   2,   3,  -1,  -5, -13,   4, -20,
];

const MG_QUEEN = [
  -28,   0,  29,  12,  59,  44,  43,  45,
  -24, -39,  -5,   1, -16,  57,  28,  54,
  -13, -17,   7,   8,  29,  56,  47,  57,
  -27, -27, -16, -16,  -1,  17,  -2,   1,
   -9, -26,  -9, -10,  -2,  -4,   3,  -3,
  -14,   2, -11,  -2,  -5,   2,  14,   5,
  -35,  -8,  11,   2,   8,  15,  -3,   1,
   -1, -18,  -9,  10, -15, -25, -31, -50,
];

const EG_QUEEN = [
   -9,  22,  22,  27,  27,  19,  10,  20,
  -17,  20,  32,  41,  58,  25,  30,   0,
  -20,   6,   9,  49,  47,  35,  19,   9,
    3,  22,  24,  45,  57,  40,  57,  36,
  -18,  28,  19,  47,  31,  34,  39,  23,
  -16, -27,  15,   6,   9,  17,  10,   5,
  -22, -23, -30, -16, -16, -23, -36, -32,
  -33, -28, -22, -43,  -5, -32, -20, -41,
];

const MG_KING = [
  -65,  23,  16, -15, -56, -34,   2,  13,
   29,  -1, -20,  -7,  -8,  -4, -38, -29,
   -9,  24,   2, -16, -20,   6,  22, -22,
  -17, -20, -12, -27, -30, -25, -14, -36,
  -49,  -1, -27, -39, -46, -44, -33, -51,
  -14, -14, -22, -46, -44, -30, -15, -27,
    1,   7,  -8, -64, -43, -16,   9,   8,
  -15,  36,  12, -54,   8, -28,  24,  14,
];

const EG_KING = [
  -74, -35, -18, -18, -11,  15,   4, -17,
  -12,  17,  14,  17,  17,  38,  23,  11,
   10,  17,  23,  15,  20,  45,  44,  13,
   -8,  22,  24,  27,  26,  33,  26,   3,
  -18,  -4,  21,  24,  27,  23,   9, -11,
  -19,  -3,  11,  21,  23,  16,   7,  -9,
  -27, -11,   4,  13,  14,   4,  -5, -17,
  -53, -34, -21, -11, -28, -14, -24, -43,
];

const MG_TABLES = [MG_PAWN, MG_KNIGHT, MG_BISHOP, MG_ROOK, MG_QUEEN, MG_KING];
const EG_TABLES = [EG_PAWN, EG_KNIGHT, EG_BISHOP, EG_ROOK, EG_QUEEN, EG_KING];

// Precomputed combined piece+PST tables indexed by [piece (1..12)][sq64 (0..63)]
const MG_PST = new Int16Array(13 * 64);
const EG_PST = new Int16Array(13 * 64);

(function initPst() {
  for (let pt = 0; pt < 6; pt++) {
    const wp = pt + 1;
    const bp = pt + 7;
    for (let sq64 = 0; sq64 < 64; sq64++) {
      MG_PST[wp * 64 + sq64] = MG_VALUE[pt] + MG_TABLES[pt][sq64];
      EG_PST[wp * 64 + sq64] = EG_VALUE[pt] + EG_TABLES[pt][sq64];
      const flip = sq64 ^ 56;
      MG_PST[bp * 64 + sq64] = MG_VALUE[pt] + MG_TABLES[pt][flip];
      EG_PST[bp * 64 + sq64] = EG_VALUE[pt] + EG_TABLES[pt][flip];
    }
  }
})();

// Passed pawn bonuses by advancement (index 0 = start rank, 6 = 7th rank)
const PASSED_MG = [0, 5, 10, 18, 32, 55, 90, 0];
const PASSED_EG = [0, 10, 20, 38, 68, 110, 165, 0];

const BISHOP_OFFSETS = [-17, -15, 15, 17];
const ROOK_OFFSETS = [-16, -1, 1, 16];

// Reusable per-file pawn tracking arrays (zero GC)
const wPawnCount = new Uint8Array(8);
const bPawnCount = new Uint8Array(8);
const wPawnMinRow = new Uint8Array(8); // closest to rank 8 (smallest row)
const wPawnMaxRow = new Uint8Array(8); // closest to rank 1 (largest row)
const bPawnMinRow = new Uint8Array(8); // closest to rank 8 (smallest row)
const bPawnMaxRow = new Uint8Array(8); // closest to rank 1 (largest row)

/**
 * Evaluates the board position in centipawns from the side-to-move's perspective.
 * Combines tapered PeSTO piece-square tables, pawn structure (passed, doubled, isolated),
 * bishop pair, rook open/semi-open files, king pawn shield, and lightweight slider mobility.
 */
export function evaluate(board: Board): number {
  const squares = board.squares;

  let mgWhite = 0;
  let egWhite = 0;
  let mgBlack = 0;
  let egBlack = 0;
  let phase = 0;

  let wBishops = 0;
  let bBishops = 0;

  wPawnCount.fill(0);
  bPawnCount.fill(0);
  wPawnMinRow.fill(8);
  wPawnMaxRow.fill(0);
  bPawnMinRow.fill(8);
  bPawnMaxRow.fill(0);

  let wRookFiles = 0;
  let bRookFiles = 0;

  for (let sq64 = 0; sq64 < 64; sq64++) {
    const sq = sq64To0x88(sq64);
    const p = squares[sq];
    if (p === EMPTY) continue;

    const idx = p * 64 + sq64;
    const row = sq64 >> 3;
    const file = sq64 & 7;

    if (p <= WK) {
      mgWhite += MG_PST[idx];
      egWhite += EG_PST[idx];
      phase += PHASE_WEIGHT[p - 1];

      if (p === WP) {
        wPawnCount[file]++;
        if (row < wPawnMinRow[file]) wPawnMinRow[file] = row;
        if (row > wPawnMaxRow[file]) wPawnMaxRow[file] = row;
      } else if (p === WB) {
        wBishops++;
        // Lightweight bishop mobility
        let mob = 0;
        for (let d = 0; d < 4; d++) {
          const off = BISHOP_OFFSETS[d];
          let t = sq + off;
          while ((t & 0x88) === 0) {
            mob++;
            if (squares[t] !== EMPTY) break;
            t += off;
          }
        }
        mgWhite += (mob - 6) * 3;
        egWhite += (mob - 6) * 3;
      } else if (p === WR) {
        wRookFiles |= 1 << file;
        let mob = 0;
        for (let d = 0; d < 4; d++) {
          const off = ROOK_OFFSETS[d];
          let t = sq + off;
          while ((t & 0x88) === 0) {
            mob++;
            if (squares[t] !== EMPTY) break;
            t += off;
          }
        }
        mgWhite += (mob - 7) * 2;
        egWhite += (mob - 7) * 3;
      }
    } else {
      mgBlack += MG_PST[idx];
      egBlack += EG_PST[idx];
      phase += PHASE_WEIGHT[p - 7];

      if (p === BP) {
        bPawnCount[file]++;
        if (row < bPawnMinRow[file]) bPawnMinRow[file] = row;
        if (row > bPawnMaxRow[file]) bPawnMaxRow[file] = row;
      } else if (p === BB) {
        bBishops++;
        let mob = 0;
        for (let d = 0; d < 4; d++) {
          const off = BISHOP_OFFSETS[d];
          let t = sq + off;
          while ((t & 0x88) === 0) {
            mob++;
            if (squares[t] !== EMPTY) break;
            t += off;
          }
        }
        mgBlack += (mob - 6) * 3;
        egBlack += (mob - 6) * 3;
      } else if (p === BR) {
        bRookFiles |= 1 << file;
        let mob = 0;
        for (let d = 0; d < 4; d++) {
          const off = ROOK_OFFSETS[d];
          let t = sq + off;
          while ((t & 0x88) === 0) {
            mob++;
            if (squares[t] !== EMPTY) break;
            t += off;
          }
        }
        mgBlack += (mob - 7) * 2;
        egBlack += (mob - 7) * 3;
      }
    }
  }

  // Bishop pair bonus
  if (wBishops >= 2) {
    mgWhite += 30;
    egWhite += 45;
  }
  if (bBishops >= 2) {
    mgBlack += 30;
    egBlack += 45;
  }

  // Pawn structure (passed, doubled, isolated) & rook open files
  for (let f = 0; f < 8; f++) {
    const wc = wPawnCount[f];
    const bc = bPawnCount[f];

    if (wc > 0) {
      // Doubled pawns
      if (wc > 1) {
        mgWhite -= (wc - 1) * 12;
        egWhite -= (wc - 1) * 16;
      }
      // Isolated pawn
      const hasNeighbor = (f > 0 && wPawnCount[f - 1] > 0) || (f < 7 && wPawnCount[f + 1] > 0);
      if (!hasNeighbor) {
        mgWhite -= 12;
        egWhite -= 10;
      }
      // Passed pawn check for most advanced white pawn on file f
      const wRow = wPawnMinRow[f];
      let blocked = false;
      for (let df = Math.max(0, f - 1); df <= Math.min(7, f + 1); df++) {
        if (bPawnCount[df] > 0 && bPawnMinRow[df] < wRow) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        const adv = 7 - wRow; // 1..6
        mgWhite += PASSED_MG[adv];
        egWhite += PASSED_EG[adv];
      }
    }

    if (bc > 0) {
      if (bc > 1) {
        mgBlack -= (bc - 1) * 12;
        egBlack -= (bc - 1) * 16;
      }
      const hasNeighbor = (f > 0 && bPawnCount[f - 1] > 0) || (f < 7 && bPawnCount[f + 1] > 0);
      if (!hasNeighbor) {
        mgBlack -= 12;
        egBlack -= 10;
      }
      const bRow = bPawnMaxRow[f];
      let blocked = false;
      for (let df = Math.max(0, f - 1); df <= Math.min(7, f + 1); df++) {
        if (wPawnCount[df] > 0 && wPawnMaxRow[df] > bRow) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        const adv = bRow; // 1..6
        mgBlack += PASSED_MG[adv];
        egBlack += PASSED_EG[adv];
      }
    }

    // Rook on open / semi-open file
    const fBit = 1 << f;
    if (wRookFiles & fBit) {
      if (wc === 0) {
        mgWhite += bc === 0 ? 18 : 10;
        egWhite += bc === 0 ? 10 : 5;
      }
    }
    if (bRookFiles & fBit) {
      if (bc === 0) {
        mgBlack += wc === 0 ? 18 : 10;
        egBlack += wc === 0 ? 10 : 5;
      }
    }
  }

  // Middlegame king safety: pawn shield around castled king
  const wkSq = board.kingSq[WHITE];
  if (wkSq !== -1) {
    const wkRow = wkSq >> 4;
    const wkFile = wkSq & 7;
    if (wkRow >= 6 && (wkFile <= 2 || wkFile >= 5)) {
      const fStart = Math.max(0, wkFile - 1);
      const fEnd = Math.min(7, wkFile + 1);
      for (let f = fStart; f <= fEnd; f++) {
        if (squares[((wkRow - 1) << 4) | f] === WP) {
          mgWhite += 14;
        } else if (wkRow >= 2 && squares[((wkRow - 2) << 4) | f] === WP) {
          mgWhite += 7;
        } else if (wPawnCount[f] === 0) {
          mgWhite -= 12;
        }
      }
    }
  }

  const bkSq = board.kingSq[BLACK];
  if (bkSq !== -1) {
    const bkRow = bkSq >> 4;
    const bkFile = bkSq & 7;
    if (bkRow <= 1 && (bkFile <= 2 || bkFile >= 5)) {
      const fStart = Math.max(0, bkFile - 1);
      const fEnd = Math.min(7, bkFile + 1);
      for (let f = fStart; f <= fEnd; f++) {
        if (squares[((bkRow + 1) << 4) | f] === BP) {
          mgBlack += 14;
        } else if (bkRow <= 5 && squares[((bkRow + 2) << 4) | f] === BP) {
          mgBlack += 7;
        } else if (bPawnCount[f] === 0) {
          mgBlack -= 12;
        }
      }
    }
  }

  const mgPhase = phase > MAX_PHASE ? MAX_PHASE : phase;
  const egPhase = MAX_PHASE - mgPhase;

  const mgDiff = mgWhite - mgBlack;
  const egDiff = egWhite - egBlack;
  const tapered = ((mgDiff * mgPhase + egDiff * egPhase) / MAX_PHASE) | 0;

  // Small tempo bonus (+10 cp for side to move)
  return board.side === WHITE ? tapered + 10 : -tapered + 10;
}
