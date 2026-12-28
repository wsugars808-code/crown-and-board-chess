import type { Square } from '../types/chess';

export const WHITE = 0;
export const BLACK = 1;

export const EMPTY = 0;
export const WP = 1;
export const WN = 2;
export const WB = 3;
export const WR = 4;
export const WQ = 5;
export const WK = 6;
export const BP = 7;
export const BN = 8;
export const BB = 9;
export const BR = 10;
export const BQ = 11;
export const BK = 12;

export const PIECE_PAWN = 0;
export const PIECE_KNIGHT = 1;
export const PIECE_BISHOP = 2;
export const PIECE_ROOK = 3;
export const PIECE_QUEEN = 4;
export const PIECE_KING = 5;

export const CASTLE_WK = 1;
export const CASTLE_WQ = 2;
export const CASTLE_BK = 4;
export const CASTLE_BQ = 8;

export const FLAG_EP = 1;
export const FLAG_DOUBLE_PUSH = 2;
export const FLAG_CASTLE = 4;

const FILES = 'abcdefgh';
const RANKS = '87654321';

const KNIGHT_OFFSETS = [-33, -31, -18, -14, 14, 18, 31, 33];
const BISHOP_OFFSETS = [-17, -15, 15, 17];
const ROOK_OFFSETS = [-16, -1, 1, 16];
const QUEEN_OFFSETS = [-17, -16, -15, -1, 1, 15, 16, 17];
const KING_OFFSETS = [-17, -16, -15, -1, 1, 15, 16, 17];

// Castling rights mask indexed by 0x88 square
const CASTLE_MASK = new Uint8Array(128).fill(15);
CASTLE_MASK[0x70] &= ~CASTLE_WQ; // a1
CASTLE_MASK[0x74] &= ~(CASTLE_WK | CASTLE_WQ); // e1
CASTLE_MASK[0x77] &= ~CASTLE_WK; // h1
CASTLE_MASK[0x00] &= ~CASTLE_BQ; // a8
CASTLE_MASK[0x04] &= ~(CASTLE_BK | CASTLE_BQ); // e8
CASTLE_MASK[0x07] &= ~CASTLE_BK; // h8

// Deterministic 64-bit Zobrist tables (split into two Uint32 halves for zero BigInt overhead)
const PIECE_KEYS_LO = new Uint32Array(13 * 64);
const PIECE_KEYS_HI = new Uint32Array(13 * 64);
const CASTLE_KEYS_LO = new Uint32Array(16);
const CASTLE_KEYS_HI = new Uint32Array(16);
const EP_KEYS_LO = new Uint32Array(8);
const EP_KEYS_HI = new Uint32Array(8);
let SIDE_KEY_LO = 0;
let SIDE_KEY_HI = 0;

(function initZobrist() {
  let seed = 0x9e3779b9;
  const nextU32 = (): number => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };

  for (let i = 0; i < 13 * 64; i++) {
    PIECE_KEYS_LO[i] = nextU32();
    PIECE_KEYS_HI[i] = nextU32();
  }
  for (let i = 0; i < 16; i++) {
    CASTLE_KEYS_LO[i] = nextU32();
    CASTLE_KEYS_HI[i] = nextU32();
  }
  for (let i = 0; i < 8; i++) {
    EP_KEYS_LO[i] = nextU32();
    EP_KEYS_HI[i] = nextU32();
  }
  SIDE_KEY_LO = nextU32();
  SIDE_KEY_HI = nextU32();
})();

export function isWhitePiece(p: number): boolean {
  return p >= WP && p <= WK;
}

export function isBlackPiece(p: number): boolean {
  return p >= BP && p <= BK;
}

export function pieceColor(p: number): number {
  return p <= WK ? WHITE : BLACK;
}

export function pieceType(p: number): number {
  return p <= WK ? p - 1 : p - 7;
}

export function sqTo64(sq: number): number {
  return ((sq >> 4) << 3) | (sq & 7);
}

export function sq64To0x88(sq64: number): number {
  return ((sq64 >> 3) << 4) | (sq64 & 7);
}

export function sqToAlgebraic(sq: number): Square {
  return FILES[sq & 7] + RANKS[sq >> 4];
}

export function algebraicToSq(square: Square): number {
  if (square.length !== 2) return -1;
  const col = square.charCodeAt(0) - 97;
  const row = 8 - (square.charCodeAt(1) - 48);
  if (col < 0 || col > 7 || row < 0 || row > 7) return -1;
  return (row << 4) | col;
}

// Move bit-packing (29 bits, positive 31-bit SMI):
// bits 0..6:   from (0..127)
// bits 7..13:  to (0..127)
// bits 14..17: piece (1..12)
// bits 18..21: captured (0..12)
// bits 22..25: promo (0..12)
// bits 26..28: flags (0..7)
export function encodeMove(
  from: number,
  to: number,
  piece: number,
  captured: number,
  promo: number,
  flags: number
): number {
  return (
    from |
    (to << 7) |
    (piece << 14) |
    (captured << 18) |
    (promo << 22) |
    (flags << 26)
  );
}

export function moveFrom(m: number): number {
  return m & 0x7f;
}
export function moveTo(m: number): number {
  return (m >> 7) & 0x7f;
}
export function movePiece(m: number): number {
  return (m >> 14) & 0xf;
}
export function moveCaptured(m: number): number {
  return (m >> 18) & 0xf;
}
export function movePromo(m: number): number {
  return (m >> 22) & 0xf;
}
export function moveFlags(m: number): number {
  return (m >> 26) & 0x7;
}

export function promoPieceToChar(promo: number): 'q' | 'r' | 'b' | 'n' | undefined {
  switch (promo) {
    case WQ:
    case BQ:
      return 'q';
    case WR:
    case BR:
      return 'r';
    case WB:
    case BB:
      return 'b';
    case WN:
    case BN:
      return 'n';
    default:
      return undefined;
  }
}

export function moveToUci(m: number): string {
  const promo = promoPieceToChar(movePromo(m));
  return sqToAlgebraic(moveFrom(m)) + sqToAlgebraic(moveTo(m)) + (promo ?? '');
}

const MAX_UNDO_PLY = 256;

export class Board {
  squares = new Uint8Array(128);
  side = WHITE;
  castling = 0;
  epSquare = -1;
  halfmoveClock = 0;
  fullmoveNumber = 1;
  kingSq: [number, number] = [0x74, 0x04];
  hashLo = 0;
  hashHi = 0;

  // Flat zero-allocation undo stack
  private undoPly = 0;
  private undoMove = new Int32Array(MAX_UNDO_PLY);
  private undoCastling = new Uint8Array(MAX_UNDO_PLY);
  private undoEpSquare = new Int16Array(MAX_UNDO_PLY);
  private undoHalfmove = new Uint16Array(MAX_UNDO_PLY);
  private undoHashLo = new Uint32Array(MAX_UNDO_PLY);
  private undoHashHi = new Uint32Array(MAX_UNDO_PLY);

  // Position hash history for repetition detection in search
  historyLo: number[] = [];
  historyHi: number[] = [];

  static fromFen(fen: string): Board {
    const board = new Board();
    board.loadFen(fen);
    return board;
  }

  loadFen(fen: string): void {
    this.squares.fill(EMPTY);
    this.undoPly = 0;
    this.historyLo.length = 0;
    this.historyHi.length = 0;

    const parts = fen.trim().split(/\s+/);
    const placement = parts[0] ?? '';
    const turnStr = parts[1] ?? 'w';
    const castleStr = parts[2] ?? '-';
    const epStr = parts[3] ?? '-';
    const halfStr = parts[4] ?? '0';
    const fullStr = parts[5] ?? '1';

    let row = 0;
    let col = 0;
    this.kingSq[WHITE] = -1;
    this.kingSq[BLACK] = -1;

    for (let i = 0; i < placement.length; i++) {
      const ch = placement[i];
      if (ch === '/') {
        row++;
        col = 0;
      } else if (ch >= '1' && ch <= '8') {
        col += ch.charCodeAt(0) - 48;
      } else {
        const sq = (row << 4) | col;
        let p = EMPTY;
        switch (ch) {
          case 'P': p = WP; break;
          case 'N': p = WN; break;
          case 'B': p = WB; break;
          case 'R': p = WR; break;
          case 'Q': p = WQ; break;
          case 'K': p = WK; this.kingSq[WHITE] = sq; break;
          case 'p': p = BP; break;
          case 'n': p = BN; break;
          case 'b': p = BB; break;
          case 'r': p = BR; break;
          case 'q': p = BQ; break;
          case 'k': p = BK; this.kingSq[BLACK] = sq; break;
          default: break;
        }
        if (p !== EMPTY && (sq & 0x88) === 0) {
          this.squares[sq] = p;
        }
        col++;
      }
    }

    this.side = turnStr === 'b' ? BLACK : WHITE;

    this.castling = 0;
    if (castleStr.includes('K')) this.castling |= CASTLE_WK;
    if (castleStr.includes('Q')) this.castling |= CASTLE_WQ;
    if (castleStr.includes('k')) this.castling |= CASTLE_BK;
    if (castleStr.includes('q')) this.castling |= CASTLE_BQ;

    this.epSquare = epStr !== '-' ? algebraicToSq(epStr) : -1;
    this.halfmoveClock = Number.parseInt(halfStr, 10) || 0;
    this.fullmoveNumber = Number.parseInt(fullStr, 10) || 1;

    this.recomputeHash();
    this.historyLo.push(this.hashLo);
    this.historyHi.push(this.hashHi);
  }

  recomputeHash(): void {
    let lo = 0;
    let hi = 0;
    for (let sq64 = 0; sq64 < 64; sq64++) {
      const sq = sq64To0x88(sq64);
      const p = this.squares[sq];
      if (p !== EMPTY) {
        const idx = p * 64 + sq64;
        lo = (lo ^ PIECE_KEYS_LO[idx]) >>> 0;
        hi = (hi ^ PIECE_KEYS_HI[idx]) >>> 0;
      }
    }
    if (this.side === BLACK) {
      lo = (lo ^ SIDE_KEY_LO) >>> 0;
      hi = (hi ^ SIDE_KEY_HI) >>> 0;
    }
    lo = (lo ^ CASTLE_KEYS_LO[this.castling]) >>> 0;
    hi = (hi ^ CASTLE_KEYS_HI[this.castling]) >>> 0;
    if (this.epSquare !== -1) {
      const file = this.epSquare & 7;
      lo = (lo ^ EP_KEYS_LO[file]) >>> 0;
      hi = (hi ^ EP_KEYS_HI[file]) >>> 0;
    }
    this.hashLo = lo;
    this.hashHi = hi;
  }

  /**
   * Produces the 4-field FEN key (placement, side, castling, ep-if-legal)
   * matching chess.js v1 canonical FEN formatting.
   */
  toFen4(): string {
    let placement = '';
    for (let row = 0; row < 8; row++) {
      let emptyCount = 0;
      for (let col = 0; col < 8; col++) {
        const p = this.squares[(row << 4) | col];
        if (p === EMPTY) {
          emptyCount++;
        } else {
          if (emptyCount > 0) {
            placement += String(emptyCount);
            emptyCount = 0;
          }
          placement += ' PNBRQKpnbrqk'[p];
        }
      }
      if (emptyCount > 0) placement += String(emptyCount);
      if (row < 7) placement += '/';
    }

    const turnStr = this.side === WHITE ? 'w' : 'b';

    let castleStr = '';
    if (this.castling & CASTLE_WK) castleStr += 'K';
    if (this.castling & CASTLE_WQ) castleStr += 'Q';
    if (this.castling & CASTLE_BK) castleStr += 'k';
    if (this.castling & CASTLE_BQ) castleStr += 'q';
    if (!castleStr) castleStr = '-';

    let epStr = '-';
    if (this.epSquare !== -1 && this.hasLegalEnPassant()) {
      epStr = sqToAlgebraic(this.epSquare);
    }

    return `${placement} ${turnStr} ${castleStr} ${epStr}`;
  }

  /**
   * Produces the full 6-field FEN string (matching FIDE / chess.js v1 canonical EP formatting).
   */
  toFen(): string {
    return `${this.toFen4()} ${this.halfmoveClock} ${this.fullmoveNumber}`;
  }

  hasLegalEnPassant(): boolean {
    if (this.epSquare === -1) return false;
    const ep = this.epSquare;
    const pawn = this.side === WHITE ? WP : BP;
    const offsets = this.side === WHITE ? [15, 17] : [-15, -17];
    const capPawn = this.side === WHITE ? BP : WP;

    for (let i = 0; i < 2; i++) {
      const from = ep + offsets[i];
      if ((from & 0x88) === 0 && this.squares[from] === pawn) {
        const m = encodeMove(from, ep, pawn, capPawn, 0, FLAG_EP);
        if (this.makeMove(m)) {
          this.unmakeMove();
          return true;
        }
      }
    }
    return false;
  }

  isSquareAttacked(sq: number, byColor: number): boolean {
    const squares = this.squares;
    if (byColor === WHITE) {
      // White pawns attack from sq+15 and sq+17
      const p1 = sq + 15;
      if ((p1 & 0x88) === 0 && squares[p1] === WP) return true;
      const p2 = sq + 17;
      if ((p2 & 0x88) === 0 && squares[p2] === WP) return true;

      // White knights
      for (let i = 0; i < 8; i++) {
        const t = sq + KNIGHT_OFFSETS[i];
        if ((t & 0x88) === 0 && squares[t] === WN) return true;
      }

      // White king
      for (let i = 0; i < 8; i++) {
        const t = sq + KING_OFFSETS[i];
        if ((t & 0x88) === 0 && squares[t] === WK) return true;
      }

      // White bishop / queen diagonals
      for (let i = 0; i < 4; i++) {
        const off = BISHOP_OFFSETS[i];
        let t = sq + off;
        while ((t & 0x88) === 0) {
          const p = squares[t];
          if (p !== EMPTY) {
            if (p === WB || p === WQ) return true;
            break;
          }
          t += off;
        }
      }

      // White rook / queen orthogonals
      for (let i = 0; i < 4; i++) {
        const off = ROOK_OFFSETS[i];
        let t = sq + off;
        while ((t & 0x88) === 0) {
          const p = squares[t];
          if (p !== EMPTY) {
            if (p === WR || p === WQ) return true;
            break;
          }
          t += off;
        }
      }
      return false;
    } else {
      // Black pawns attack from sq-15 and sq-17
      const p1 = sq - 15;
      if ((p1 & 0x88) === 0 && squares[p1] === BP) return true;
      const p2 = sq - 17;
      if ((p2 & 0x88) === 0 && squares[p2] === BP) return true;

      // Black knights
      for (let i = 0; i < 8; i++) {
        const t = sq + KNIGHT_OFFSETS[i];
        if ((t & 0x88) === 0 && squares[t] === BN) return true;
      }

      // Black king
      for (let i = 0; i < 8; i++) {
        const t = sq + KING_OFFSETS[i];
        if ((t & 0x88) === 0 && squares[t] === BK) return true;
      }

      // Black bishop / queen diagonals
      for (let i = 0; i < 4; i++) {
        const off = BISHOP_OFFSETS[i];
        let t = sq + off;
        while ((t & 0x88) === 0) {
          const p = squares[t];
          if (p !== EMPTY) {
            if (p === BB || p === BQ) return true;
            break;
          }
          t += off;
        }
      }

      // Black rook / queen orthogonals
      for (let i = 0; i < 4; i++) {
        const off = ROOK_OFFSETS[i];
        let t = sq + off;
        while ((t & 0x88) === 0) {
          const p = squares[t];
          if (p !== EMPTY) {
            if (p === BR || p === BQ) return true;
            break;
          }
          t += off;
        }
      }
      return false;
    }
  }

  isInCheck(color: number = this.side): boolean {
    const kSq = this.kingSq[color];
    if (kSq === -1) return false;
    return this.isSquareAttacked(kSq, color ^ 1);
  }

  /**
   * Applies a pseudo-legal move. Returns false and leaves board unchanged if
   * the move leaves the moving side's king in check.
   */
  makeMove(move: number): boolean {
    const ply = this.undoPly;
    this.undoMove[ply] = move;
    this.undoCastling[ply] = this.castling;
    this.undoEpSquare[ply] = this.epSquare;
    this.undoHalfmove[ply] = this.halfmoveClock;
    this.undoHashLo[ply] = this.hashLo;
    this.undoHashHi[ply] = this.hashHi;
    this.undoPly = ply + 1;

    const from = moveFrom(move);
    const to = moveTo(move);
    const piece = movePiece(move);
    const captured = moveCaptured(move);
    const promo = movePromo(move);
    const flags = moveFlags(move);
    const mover = this.side;

    let lo = this.hashLo;
    let hi = this.hashHi;

    if (this.epSquare !== -1) {
      const f = this.epSquare & 7;
      lo = (lo ^ EP_KEYS_LO[f]) >>> 0;
      hi = (hi ^ EP_KEYS_HI[f]) >>> 0;
    }
    lo = (lo ^ CASTLE_KEYS_LO[this.castling]) >>> 0;
    hi = (hi ^ CASTLE_KEYS_HI[this.castling]) >>> 0;

    // Remove piece from origin
    const fromIdx = piece * 64 + sqTo64(from);
    lo = (lo ^ PIECE_KEYS_LO[fromIdx]) >>> 0;
    hi = (hi ^ PIECE_KEYS_HI[fromIdx]) >>> 0;
    this.squares[from] = EMPTY;

    // Handle capture
    if (flags & FLAG_EP) {
      const capSq = mover === WHITE ? to + 16 : to - 16;
      const capIdx = captured * 64 + sqTo64(capSq);
      lo = (lo ^ PIECE_KEYS_LO[capIdx]) >>> 0;
      hi = (hi ^ PIECE_KEYS_HI[capIdx]) >>> 0;
      this.squares[capSq] = EMPTY;
    } else if (captured !== EMPTY) {
      const capIdx = captured * 64 + sqTo64(to);
      lo = (lo ^ PIECE_KEYS_LO[capIdx]) >>> 0;
      hi = (hi ^ PIECE_KEYS_HI[capIdx]) >>> 0;
    }

    // Place moved/promoted piece
    const placed = promo !== 0 ? promo : piece;
    const toIdx = placed * 64 + sqTo64(to);
    lo = (lo ^ PIECE_KEYS_LO[toIdx]) >>> 0;
    hi = (hi ^ PIECE_KEYS_HI[toIdx]) >>> 0;
    this.squares[to] = placed;

    if (piece === WK) {
      this.kingSq[WHITE] = to;
    } else if (piece === BK) {
      this.kingSq[BLACK] = to;
    }

    // Castling rook move
    if (flags & FLAG_CASTLE) {
      let rFrom = 0;
      let rTo = 0;
      let rook = WR;
      if (to === 0x76) {
        rFrom = 0x77; rTo = 0x75; rook = WR;
      } else if (to === 0x72) {
        rFrom = 0x70; rTo = 0x73; rook = WR;
      } else if (to === 0x06) {
        rFrom = 0x07; rTo = 0x05; rook = BR;
      } else {
        rFrom = 0x00; rTo = 0x03; rook = BR;
      }
      this.squares[rFrom] = EMPTY;
      this.squares[rTo] = rook;
      const rfIdx = rook * 64 + sqTo64(rFrom);
      const rtIdx = rook * 64 + sqTo64(rTo);
      lo = (lo ^ PIECE_KEYS_LO[rfIdx] ^ PIECE_KEYS_LO[rtIdx]) >>> 0;
      hi = (hi ^ PIECE_KEYS_HI[rfIdx] ^ PIECE_KEYS_HI[rtIdx]) >>> 0;
    }

    // Update castling rights
    this.castling &= CASTLE_MASK[from] & CASTLE_MASK[to];
    lo = (lo ^ CASTLE_KEYS_LO[this.castling]) >>> 0;
    hi = (hi ^ CASTLE_KEYS_HI[this.castling]) >>> 0;

    // Update en passant square
    if (flags & FLAG_DOUBLE_PUSH) {
      this.epSquare = mover === WHITE ? from - 16 : from + 16;
      const f = this.epSquare & 7;
      lo = (lo ^ EP_KEYS_LO[f]) >>> 0;
      hi = (hi ^ EP_KEYS_HI[f]) >>> 0;
    } else {
      this.epSquare = -1;
    }

    // Halfmove & fullmove clocks
    if (piece === WP || piece === BP || captured !== EMPTY) {
      this.halfmoveClock = 0;
    } else {
      this.halfmoveClock++;
    }
    if (mover === BLACK) {
      this.fullmoveNumber++;
    }

    // Switch side
    this.side = mover ^ 1;
    lo = (lo ^ SIDE_KEY_LO) >>> 0;
    hi = (hi ^ SIDE_KEY_HI) >>> 0;
    this.hashLo = lo;
    this.hashHi = hi;

    // Check king safety
    if (this.isSquareAttacked(this.kingSq[mover], this.side)) {
      this.historyLo.push(lo);
      this.historyHi.push(hi);
      this.unmakeMove();
      return false;
    }

    this.historyLo.push(lo);
    this.historyHi.push(hi);
    return true;
  }

  unmakeMove(): void {
    this.historyLo.pop();
    this.historyHi.pop();

    const ply = --this.undoPly;
    const move = this.undoMove[ply];
    this.castling = this.undoCastling[ply];
    this.epSquare = this.undoEpSquare[ply];
    this.halfmoveClock = this.undoHalfmove[ply];
    this.hashLo = this.undoHashLo[ply];
    this.hashHi = this.undoHashHi[ply];

    this.side ^= 1;
    const mover = this.side;
    if (mover === BLACK) {
      this.fullmoveNumber--;
    }

    const from = moveFrom(move);
    const to = moveTo(move);
    const piece = movePiece(move);
    const captured = moveCaptured(move);
    const flags = moveFlags(move);

    this.squares[from] = piece;

    if (piece === WK) {
      this.kingSq[WHITE] = from;
    } else if (piece === BK) {
      this.kingSq[BLACK] = from;
    }

    if (flags & FLAG_EP) {
      this.squares[to] = EMPTY;
      const capSq = mover === WHITE ? to + 16 : to - 16;
      this.squares[capSq] = captured;
    } else {
      this.squares[to] = captured;
    }

    if (flags & FLAG_CASTLE) {
      if (to === 0x76) {
        this.squares[0x77] = WR;
        this.squares[0x75] = EMPTY;
      } else if (to === 0x72) {
        this.squares[0x70] = WR;
        this.squares[0x73] = EMPTY;
      } else if (to === 0x06) {
        this.squares[0x07] = BR;
        this.squares[0x05] = EMPTY;
      } else {
        this.squares[0x00] = BR;
        this.squares[0x03] = EMPTY;
      }
    }
  }

  isRepetition(): boolean {
    const len = this.historyLo.length;
    if (len < 5) return false;
    const targetLo = this.hashLo;
    const targetHi = this.hashHi;
    // Only check back as far as halfmoveClock allows (irreversible move stops repetition)
    const minIdx = Math.max(0, len - 1 - this.halfmoveClock);
    for (let i = len - 3; i >= minIdx; i -= 2) {
      if (this.historyLo[i] === targetLo && this.historyHi[i] === targetHi) {
        return true;
      }
    }
    return false;
  }

  isInsufficientMaterial(): boolean {
    let minorCount = 0;
    let bishopSquareColor = -1;
    let bishopCount = 0;

    for (let sq64 = 0; sq64 < 64; sq64++) {
      const sq = sq64To0x88(sq64);
      const p = this.squares[sq];
      if (p === EMPTY || p === WK || p === BK) continue;
      if (p === WP || p === BP || p === WR || p === BR || p === WQ || p === BQ) {
        return false;
      }
      minorCount++;
      if (p === WB || p === BB) {
        const color = ((sq >> 4) + (sq & 7)) & 1;
        if (bishopCount === 0) {
          bishopSquareColor = color;
        } else if (bishopSquareColor !== color) {
          return false;
        }
        bishopCount++;
      }
    }
    // K vs K, K+N vs K, K+B vs K, or K+B* vs K+B* all on same-colored squares
    if (minorCount <= 1) return true;
    if (minorCount === bishopCount) return true;
    return false;
  }

  /**
   * Generates pseudo-legal moves into `out` (returns count).
   * If `capturesOnly` is true, generates captures (including EP) and queen promotions.
   */
  generatePseudoLegalMoves(out: Int32Array | number[], capturesOnly = false): number {
    let count = 0;
    const squares = this.squares;
    const side = this.side;
    const isWhite = side === WHITE;

    for (let sq64 = 0; sq64 < 64; sq64++) {
      const sq = sq64To0x88(sq64);
      const p = squares[sq];
      if (p === EMPTY) continue;
      if (isWhite ? p > WK : p <= WK) continue;

      if (p === WP) {
        const rank = sq >> 4;
        const promoRank = rank === 1;
        // Single push
        const push1 = sq - 16;
        if (squares[push1] === EMPTY) {
          if (promoRank) {
            out[count++] = encodeMove(sq, push1, WP, EMPTY, WQ, 0);
            if (!capturesOnly) {
              out[count++] = encodeMove(sq, push1, WP, EMPTY, WR, 0);
              out[count++] = encodeMove(sq, push1, WP, EMPTY, WB, 0);
              out[count++] = encodeMove(sq, push1, WP, EMPTY, WN, 0);
            }
          } else if (!capturesOnly) {
            out[count++] = encodeMove(sq, push1, WP, EMPTY, 0, 0);
            if (rank === 6) {
              const push2 = sq - 32;
              if (squares[push2] === EMPTY) {
                out[count++] = encodeMove(sq, push2, WP, EMPTY, 0, FLAG_DOUBLE_PUSH);
              }
            }
          }
        }
        // Captures
        for (let c = 0; c < 2; c++) {
          const to = sq + (c === 0 ? -17 : -15);
          if ((to & 0x88) !== 0) continue;
          const target = squares[to];
          if (target >= BP) {
            if (promoRank) {
              out[count++] = encodeMove(sq, to, WP, target, WQ, 0);
              if (!capturesOnly) {
                out[count++] = encodeMove(sq, to, WP, target, WR, 0);
                out[count++] = encodeMove(sq, to, WP, target, WB, 0);
                out[count++] = encodeMove(sq, to, WP, target, WN, 0);
              }
            } else {
              out[count++] = encodeMove(sq, to, WP, target, 0, 0);
            }
          } else if (to === this.epSquare) {
            out[count++] = encodeMove(sq, to, WP, BP, 0, FLAG_EP);
          }
        }
      } else if (p === BP) {
        const rank = sq >> 4;
        const promoRank = rank === 6;
        const push1 = sq + 16;
        if (squares[push1] === EMPTY) {
          if (promoRank) {
            out[count++] = encodeMove(sq, push1, BP, EMPTY, BQ, 0);
            if (!capturesOnly) {
              out[count++] = encodeMove(sq, push1, BP, EMPTY, BR, 0);
              out[count++] = encodeMove(sq, push1, BP, EMPTY, BB, 0);
              out[count++] = encodeMove(sq, push1, BP, EMPTY, BN, 0);
            }
          } else if (!capturesOnly) {
            out[count++] = encodeMove(sq, push1, BP, EMPTY, 0, 0);
            if (rank === 1) {
              const push2 = sq + 32;
              if (squares[push2] === EMPTY) {
                out[count++] = encodeMove(sq, push2, BP, EMPTY, 0, FLAG_DOUBLE_PUSH);
              }
            }
          }
        }
        for (let c = 0; c < 2; c++) {
          const to = sq + (c === 0 ? 15 : 17);
          if ((to & 0x88) !== 0) continue;
          const target = squares[to];
          if (target >= WP && target <= WK) {
            if (promoRank) {
              out[count++] = encodeMove(sq, to, BP, target, BQ, 0);
              if (!capturesOnly) {
                out[count++] = encodeMove(sq, to, BP, target, BR, 0);
                out[count++] = encodeMove(sq, to, BP, target, BB, 0);
                out[count++] = encodeMove(sq, to, BP, target, BN, 0);
              }
            } else {
              out[count++] = encodeMove(sq, to, BP, target, 0, 0);
            }
          } else if (to === this.epSquare) {
            out[count++] = encodeMove(sq, to, BP, WP, 0, FLAG_EP);
          }
        }
      } else if (p === WN || p === BN) {
        for (let i = 0; i < 8; i++) {
          const to = sq + KNIGHT_OFFSETS[i];
          if ((to & 0x88) !== 0) continue;
          const target = squares[to];
          if (target === EMPTY) {
            if (!capturesOnly) out[count++] = encodeMove(sq, to, p, EMPTY, 0, 0);
          } else if (isWhite ? target >= BP : target <= WK) {
            out[count++] = encodeMove(sq, to, p, target, 0, 0);
          }
        }
      } else if (p === WK || p === BK) {
        for (let i = 0; i < 8; i++) {
          const to = sq + KING_OFFSETS[i];
          if ((to & 0x88) !== 0) continue;
          const target = squares[to];
          if (target === EMPTY) {
            if (!capturesOnly) out[count++] = encodeMove(sq, to, p, EMPTY, 0, 0);
          } else if (isWhite ? target >= BP : target <= WK) {
            out[count++] = encodeMove(sq, to, p, target, 0, 0);
          }
        }
        // Castling (only for non-capture generation)
        if (!capturesOnly) {
          if (isWhite && sq === 0x74) {
            if (
              (this.castling & CASTLE_WK) !== 0 &&
              squares[0x75] === EMPTY &&
              squares[0x76] === EMPTY &&
              squares[0x77] === WR &&
              !this.isSquareAttacked(0x74, BLACK) &&
              !this.isSquareAttacked(0x75, BLACK) &&
              !this.isSquareAttacked(0x76, BLACK)
            ) {
              out[count++] = encodeMove(0x74, 0x76, WK, EMPTY, 0, FLAG_CASTLE);
            }
            if (
              (this.castling & CASTLE_WQ) !== 0 &&
              squares[0x73] === EMPTY &&
              squares[0x72] === EMPTY &&
              squares[0x71] === EMPTY &&
              squares[0x70] === WR &&
              !this.isSquareAttacked(0x74, BLACK) &&
              !this.isSquareAttacked(0x73, BLACK) &&
              !this.isSquareAttacked(0x72, BLACK)
            ) {
              out[count++] = encodeMove(0x74, 0x72, WK, EMPTY, 0, FLAG_CASTLE);
            }
          } else if (!isWhite && sq === 0x04) {
            if (
              (this.castling & CASTLE_BK) !== 0 &&
              squares[0x05] === EMPTY &&
              squares[0x06] === EMPTY &&
              squares[0x07] === BR &&
              !this.isSquareAttacked(0x04, WHITE) &&
              !this.isSquareAttacked(0x05, WHITE) &&
              !this.isSquareAttacked(0x06, WHITE)
            ) {
              out[count++] = encodeMove(0x04, 0x06, BK, EMPTY, 0, FLAG_CASTLE);
            }
            if (
              (this.castling & CASTLE_BQ) !== 0 &&
              squares[0x03] === EMPTY &&
              squares[0x02] === EMPTY &&
              squares[0x01] === EMPTY &&
              squares[0x00] === BR &&
              !this.isSquareAttacked(0x04, WHITE) &&
              !this.isSquareAttacked(0x03, WHITE) &&
              !this.isSquareAttacked(0x02, WHITE)
            ) {
              out[count++] = encodeMove(0x04, 0x02, BK, EMPTY, 0, FLAG_CASTLE);
            }
          }
        }
      } else {
        // Sliders: B, R, Q
        let offsets: number[];
        if (p === WB || p === BB) offsets = BISHOP_OFFSETS;
        else if (p === WR || p === BR) offsets = ROOK_OFFSETS;
        else offsets = QUEEN_OFFSETS;

        for (let i = 0; i < offsets.length; i++) {
          const off = offsets[i];
          let to = sq + off;
          while ((to & 0x88) === 0) {
            const target = squares[to];
            if (target === EMPTY) {
              if (!capturesOnly) out[count++] = encodeMove(sq, to, p, EMPTY, 0, 0);
            } else {
              if (isWhite ? target >= BP : target <= WK) {
                out[count++] = encodeMove(sq, to, p, target, 0, 0);
              }
              break;
            }
            to += off;
          }
        }
      }
    }

    return count;
  }

  generateLegalMoves(capturesOnly = false): number[] {
    const pseudo = new Int32Array(256);
    const n = this.generatePseudoLegalMoves(pseudo, capturesOnly);
    const legal: number[] = [];
    for (let i = 0; i < n; i++) {
      const m = pseudo[i];
      if (this.makeMove(m)) {
        legal.push(m);
        this.unmakeMove();
      }
    }
    return legal;
  }

  findLegalMoveByUci(uci: string): number {
    const legal = this.generateLegalMoves(false);
    for (let i = 0; i < legal.length; i++) {
      if (moveToUci(legal[i]) === uci) return legal[i];
    }
    return 0;
  }
}
