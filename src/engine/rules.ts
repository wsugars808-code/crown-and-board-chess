import type {
  GameResult,
  MoveRecord,
  PieceColor,
  PieceType,
  Square,
} from '../types/chess';
import {
  Board,
  EMPTY,
  FLAG_CASTLE,
  FLAG_DOUBLE_PUSH,
  FLAG_EP,
  PIECE_PAWN,
  WHITE,
  algebraicToSq,
  moveCaptured,
  moveFlags,
  moveFrom,
  movePiece,
  movePromo,
  moveTo,
  pieceColor,
  pieceType,
  promoPieceToChar,
  sq64To0x88,
  sqToAlgebraic,
} from './board';

export const INITIAL_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const STARTING_COUNTS: Record<Exclude<PieceType, 'k'>, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
};

const PIECE_ORDER: Array<Exclude<PieceType, 'k'>> = ['q', 'r', 'b', 'n', 'p'];

const PIECE_TYPES: PieceType[] = ['p', 'n', 'b', 'r', 'q', 'k'];

const SAN_PIECE_LETTER = ['', 'N', 'B', 'R', 'Q', 'K'];

const MATERIAL_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function fenPositionKey(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.slice(0, 4).join(' ');
}

function buildMoveFlags(move: number): string {
  const flags = moveFlags(move);
  const captured = moveCaptured(move);
  const promo = movePromo(move);
  const to = moveTo(move);

  if (flags & FLAG_CASTLE) {
    return to === 0x76 || to === 0x06 ? 'k' : 'q';
  }
  if (flags & FLAG_EP) {
    return 'e';
  }
  if (flags & FLAG_DOUBLE_PUSH) {
    return 'b';
  }

  let out = captured !== EMPTY ? 'c' : 'n';
  if (promo !== 0) {
    out += 'p';
  }
  return out;
}

function formatSan(
  boardBefore: Board,
  allLegalMoves: number[],
  move: number,
  boardAfter: Board
): string {
  const from = moveFrom(move);
  const to = moveTo(move);
  const piece = movePiece(move);
  const pt = pieceType(piece);
  const captured = moveCaptured(move);
  const promo = movePromo(move);
  const flags = moveFlags(move);

  let san = '';

  if (flags & FLAG_CASTLE) {
    san = to === 0x76 || to === 0x06 ? 'O-O' : 'O-O-O';
  } else if (pt === PIECE_PAWN) {
    const fromAlg = sqToAlgebraic(from);
    const toAlg = sqToAlgebraic(to);
    if (captured !== EMPTY || (flags & FLAG_EP) !== 0) {
      san = `${fromAlg[0]}x${toAlg}`;
    } else {
      san = toAlg;
    }
    const promoChar = promoPieceToChar(promo);
    if (promoChar) {
      san += `=${promoChar.toUpperCase()}`;
    }
  } else {
    const fromAlg = sqToAlgebraic(from);
    const toAlg = sqToAlgebraic(to);
    san = SAN_PIECE_LETTER[pt];

    // Check disambiguation among other legal moves of the same piece type to the same target square
    let hasAmbiguity = false;
    let sameFile = false;
    let sameRank = false;
    const fromFile = from & 7;
    const fromRank = from >> 4;

    for (let i = 0; i < allLegalMoves.length; i++) {
      const other = allLegalMoves[i];
      if (other === move) continue;
      if (moveTo(other) === to && movePiece(other) === piece && moveFrom(other) !== from) {
        hasAmbiguity = true;
        const oFrom = moveFrom(other);
        if ((oFrom & 7) === fromFile) sameFile = true;
        if ((oFrom >> 4) === fromRank) sameRank = true;
      }
    }

    if (hasAmbiguity) {
      if (!sameFile) {
        san += fromAlg[0];
      } else if (!sameRank) {
        san += fromAlg[1];
      } else {
        san += fromAlg;
      }
    }

    if (captured !== EMPTY) {
      san += 'x';
    }
    san += toAlg;
  }

  // Check / Checkmate suffix
  if (boardAfter.isInCheck()) {
    const replies = boardAfter.generateLegalMoves(false);
    san += replies.length === 0 ? '#' : '+';
  }

  // Keep reference so parameter is never flagged unused even if boardBefore is inspected later
  void boardBefore;

  return san;
}

export function getBoardPieces(
  fen: string
): Array<{ square: Square; type: PieceType; color: PieceColor }> {
  const board = Board.fromFen(fen);
  const pieces: Array<{ square: Square; type: PieceType; color: PieceColor }> = [];
  for (let sq64 = 0; sq64 < 64; sq64++) {
    const sq = sq64To0x88(sq64);
    const p = board.squares[sq];
    if (p !== EMPTY) {
      pieces.push({
        square: sqToAlgebraic(sq),
        type: PIECE_TYPES[pieceType(p)],
        color: pieceColor(p) === WHITE ? 'w' : 'b',
      });
    }
  }
  return pieces;
}

export function getLegalMovesForSquare(
  fen: string,
  square: Square
): Array<{ from: Square; to: Square; isCapture: boolean; isPromotion: boolean }> {
  const fromSq = algebraicToSq(square);
  if (fromSq === -1) return [];

  const board = Board.fromFen(fen);
  const legalMoves = board.generateLegalMoves(false);

  // Deduplicate promotion choices by target square so each legal destination appears once
  const byTarget = new Map<
    Square,
    { from: Square; to: Square; isCapture: boolean; isPromotion: boolean }
  >();

  for (let i = 0; i < legalMoves.length; i++) {
    const m = legalMoves[i];
    if (moveFrom(m) !== fromSq) continue;
    const toAlg = sqToAlgebraic(moveTo(m));
    const isCapture = moveCaptured(m) !== EMPTY || (moveFlags(m) & FLAG_EP) !== 0;
    const isPromotion = movePromo(m) !== 0;

    const existing = byTarget.get(toAlg);
    if (!existing) {
      byTarget.set(toAlg, {
        from: square,
        to: toAlg,
        isCapture,
        isPromotion,
      });
    } else {
      existing.isCapture = existing.isCapture || isCapture;
      existing.isPromotion = existing.isPromotion || isPromotion;
    }
  }

  return Array.from(byTarget.values());
}

export function isPromotionMove(fen: string, from: Square, to: Square): boolean {
  const fromSq = algebraicToSq(from);
  const toSq = algebraicToSq(to);
  if (fromSq === -1 || toSq === -1) return false;

  const board = Board.fromFen(fen);
  const legalMoves = board.generateLegalMoves(false);
  for (let i = 0; i < legalMoves.length; i++) {
    const m = legalMoves[i];
    if (moveFrom(m) === fromSq && moveTo(m) === toSq && movePromo(m) !== 0) {
      return true;
    }
  }
  return false;
}

export function applyMove(
  fen: string,
  from: Square,
  to: Square,
  promotion?: 'q' | 'r' | 'b' | 'n'
): { valid: boolean; record?: MoveRecord; nextFen?: string } {
  const fromSq = algebraicToSq(from);
  const toSq = algebraicToSq(to);
  if (fromSq === -1 || toSq === -1) return { valid: false };

  const board = Board.fromFen(fen);
  const legalMoves = board.generateLegalMoves(false);

  let matched = 0;
  for (let i = 0; i < legalMoves.length; i++) {
    const m = legalMoves[i];
    if (moveFrom(m) !== fromSq || moveTo(m) !== toSq) continue;
    const promoChar = promoPieceToChar(movePromo(m));
    if (promoChar) {
      const desired = promotion ?? 'q';
      if (promoChar === desired) {
        matched = m;
        break;
      }
    } else {
      matched = m;
      break;
    }
  }

  if (matched === 0) {
    return { valid: false };
  }

  const moverColor: PieceColor = board.side === WHITE ? 'w' : 'b';
  const boardAfter = Board.fromFen(fen);
  if (!boardAfter.makeMove(matched)) {
    return { valid: false };
  }

  const nextFen = boardAfter.toFen();
  const san = formatSan(board, legalMoves, matched, boardAfter);
  const captured = moveCaptured(matched);
  const promoChar = promoPieceToChar(movePromo(matched));
  const flags = buildMoveFlags(matched);

  const record: MoveRecord = {
    from,
    to,
    ...(promoChar ? { promotion: promoChar } : {}),
    san,
    fenBefore: fen,
    fenAfter: nextFen,
    ...(captured !== EMPTY ? { captured: PIECE_TYPES[pieceType(captured)] } : {}),
    color: moverColor,
    flags,
  };

  return { valid: true, record, nextFen };
}

export function getTurn(fen: string): PieceColor {
  const parts = fen.trim().split(/\s+/);
  return parts[1] === 'b' ? 'b' : 'w';
}

export function getKingInCheckSquare(fen: string): Square | null {
  const board = Board.fromFen(fen);
  if (!board.isInCheck()) return null;
  const kSq = board.kingSq[board.side];
  return kSq !== -1 ? sqToAlgebraic(kSq) : null;
}

export function evaluateGameResult(
  fen: string,
  historyFens: string[]
): GameResult | null {
  const board = Board.fromFen(fen);
  const legalMoves = board.generateLegalMoves(false);

  if (legalMoves.length === 0) {
    if (board.isInCheck()) {
      const winner: PieceColor = board.side === WHITE ? 'b' : 'w';
      return { winner, reason: 'checkmate' };
    }
    return { winner: 'draw', reason: 'stalemate' };
  }

  if (board.isInsufficientMaterial()) {
    return { winner: 'draw', reason: 'insufficient_material' };
  }

  // Threefold repetition across historyFens + current fen (comparing first 4 FEN fields)
  const currentKey = fenPositionKey(fen);
  let occurrences = 1;
  for (let i = 0; i < historyFens.length; i++) {
    if (fenPositionKey(historyFens[i]) === currentKey) {
      occurrences++;
      if (occurrences >= 3) {
        return { winner: 'draw', reason: 'threefold_repetition' };
      }
    }
  }

  // Fifty-move rule (FEN halfmove clock >= 100 plies)
  const parts = fen.trim().split(/\s+/);
  const halfmoveClock = Number.parseInt(parts[4] ?? '0', 10);
  if (!Number.isNaN(halfmoveClock) && halfmoveClock >= 100) {
    return { winner: 'draw', reason: 'fifty_move_rule' };
  }

  return null;
}

export function getCapturedAndMaterial(fen: string): {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  whiteAdvantage: number;
  blackAdvantage: number;
} {
  const pieces = getBoardPieces(fen);

  const whiteCounts: Record<PieceType, number> = {
    p: 0,
    n: 0,
    b: 0,
    r: 0,
    q: 0,
    k: 0,
  };
  const blackCounts: Record<PieceType, number> = {
    p: 0,
    n: 0,
    b: 0,
    r: 0,
    q: 0,
    k: 0,
  };

  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (const piece of pieces) {
    if (piece.color === 'w') {
      whiteCounts[piece.type]++;
      whiteMaterial += MATERIAL_VALUES[piece.type];
    } else {
      blackCounts[piece.type]++;
      blackMaterial += MATERIAL_VALUES[piece.type];
    }
  }

  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  for (const type of PIECE_ORDER) {
    const missingBlack = Math.max(0, STARTING_COUNTS[type] - blackCounts[type]);
    for (let i = 0; i < missingBlack; i++) {
      capturedByWhite.push(type);
    }

    const missingWhite = Math.max(0, STARTING_COUNTS[type] - whiteCounts[type]);
    for (let i = 0; i < missingWhite; i++) {
      capturedByBlack.push(type);
    }
  }

  const diff = whiteMaterial - blackMaterial;
  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: diff > 0 ? diff : 0,
    blackAdvantage: diff < 0 ? -diff : 0,
  };
}
