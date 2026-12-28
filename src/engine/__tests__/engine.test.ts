import { describe, expect, it } from 'bun:test';
import type { DifficultyTier } from '../../types/chess';
import { Board } from '../board';
import { evaluate } from '../eval';
import { getBookMoves, getOpeningBookSize, lookupBookMove } from '../openingBook';
import {
  INITIAL_FEN,
  applyMove,
  evaluateGameResult,
  getBoardPieces,
  getCapturedAndMaterial,
  getKingInCheckSquare,
  getLegalMovesForSquare,
  getTurn,
  isPromotionMove,
} from '../rules';
import { chooseBestMove, chooseHintMove } from '../search';
import { ChessAIClient } from '../aiClient';

const ALL_TIERS: DifficultyTier[] = [
  'novice',
  'casual',
  'intermediate',
  'advanced',
  'club',
];

const KIWIPETE_FEN =
  'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
const ENDGAME_FEN = '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1';
const PROMO_PERFT_FEN =
  'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8';

function perft(board: Board, depth: number): number {
  if (depth === 0) return 1;
  const moves = new Int32Array(256);
  const count = board.generatePseudoLegalMoves(moves, false);
  let nodes = 0;
  for (let i = 0; i < count; i++) {
    if (board.makeMove(moves[i])) {
      nodes += depth === 1 ? 1 : perft(board, depth - 1);
      board.unmakeMove();
    }
  }
  return nodes;
}

describe('rules.ts (zero-dependency FIDE rules)', () => {
  it('reads initial board pieces and turn correctly', () => {
    const pieces = getBoardPieces(INITIAL_FEN);
    expect(pieces).toHaveLength(32);
    expect(getTurn(INITIAL_FEN)).toBe('w');
    expect(getKingInCheckSquare(INITIAL_FEN)).toBeNull();

    const e2Moves = getLegalMovesForSquare(INITIAL_FEN, 'e2');
    expect(e2Moves.map((m) => m.to).sort()).toEqual(['e3', 'e4']);
    expect(e2Moves.every((m) => !m.isCapture && !m.isPromotion)).toBe(true);
  });

  it('handles castling (kingside & queenside) and prevents castling through/out of check', () => {
    const castleFen = 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1';
    const kingMoves = getLegalMovesForSquare(castleFen, 'e1').map((m) => m.to);
    expect(kingMoves).toContain('g1');
    expect(kingMoves).toContain('c1');

    const res = applyMove(castleFen, 'e1', 'g1');
    expect(res.valid).toBe(true);
    expect(res.record?.san).toBe('O-O');
    expect(res.record?.flags).toBe('k');
    expect(res.nextFen).toBeDefined();

    // Rook on f8 attacks f1, preventing white kingside castling
    const attackedCastleFen = '4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1';
    const restrictedMoves = getLegalMovesForSquare(attackedCastleFen, 'e1').map(
      (m) => m.to
    );
    expect(restrictedMoves).not.toContain('g1');
    expect(restrictedMoves).toContain('c1');

    // Rook on e8 gives check to e1, preventing both castling moves
    const inCheckCastleFen = '4r2k/8/8/8/8/8/8/R3K2R w KQ - 0 1';
    const inCheckMoves = getLegalMovesForSquare(inCheckCastleFen, 'e1').map(
      (m) => m.to
    );
    expect(inCheckMoves).not.toContain('g1');
    expect(inCheckMoves).not.toContain('c1');
  });

  it('handles en passant capture and rejects horizontally pinned en passant', () => {
    const epFen = 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3';
    const moves = getLegalMovesForSquare(epFen, 'e5');
    const epMove = moves.find((m) => m.to === 'f6');
    expect(epMove).toBeDefined();
    expect(epMove?.isCapture).toBe(true);

    const applied = applyMove(epFen, 'e5', 'f6');
    expect(applied.valid).toBe(true);
    expect(applied.record?.san).toBe('exf6');
    expect(applied.record?.captured).toBe('p');
    expect(applied.record?.flags).toContain('e');
    const remaining = getBoardPieces(applied.nextFen!);
    expect(remaining.find((p) => p.square === 'f5')).toBeUndefined();
    expect(remaining.find((p) => p.square === 'f6')?.color).toBe('w');

    // Pinned en passant: White king a5, white pawn d5, black pawn e5, black rook h5
    // Capturing dxe6 would remove both pawns and expose a5 king to h5 rook!
    const pinnedEpFen = '4k3/8/8/K2Pp2r/8/8/8/8 w - e6 0 1';
    const pinnedMoves = getLegalMovesForSquare(pinnedEpFen, 'd5').map((m) => m.to);
    expect(pinnedMoves).not.toContain('e6');
    expect(applyMove(pinnedEpFen, 'd5', 'e6').valid).toBe(false);
  });

  it('detects and applies pawn promotion (including underpromotion) and SAN disambiguation', () => {
    const promoFen = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1';
    expect(isPromotionMove(promoFen, 'a7', 'a8')).toBe(true);
    expect(isPromotionMove(promoFen, 'e1', 'e2')).toBe(false);

    // Legal moves deduplicated per destination square
    const pawnMoves = getLegalMovesForSquare(promoFen, 'a7');
    expect(pawnMoves).toHaveLength(1);
    expect(pawnMoves[0]).toMatchObject({
      from: 'a7',
      to: 'a8',
      isPromotion: true,
    });

    const underpromo = applyMove(promoFen, 'a7', 'a8', 'n');
    expect(underpromo.valid).toBe(true);
    expect(underpromo.record?.promotion).toBe('n');
    expect(underpromo.record?.san).toBe('a8=N');
    expect(
      getBoardPieces(underpromo.nextFen!).find((p) => p.square === 'a8')?.type
    ).toBe('n');

    // SAN disambiguation: two white knights on b1 and f3 can both go to d2
    const disambigFen = '4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1';
    const nb = applyMove(disambigFen, 'b1', 'd2');
    expect(nb.valid).toBe(true);
    expect(nb.record?.san).toBe('Nbd2');
  });

  it('detects check, checkmate, stalemate, insufficient material, 50-move rule, and threefold repetition', () => {
    // Check & Checkmate (Fool's Mate)
    const checkFen =
      'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    expect(getKingInCheckSquare(checkFen)).toBe('e1');
    expect(evaluateGameResult(checkFen, [])).toEqual({
      winner: 'b',
      reason: 'checkmate',
    });

    // Stalemate
    const stalemateFen = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1';
    expect(evaluateGameResult(stalemateFen, [])).toEqual({
      winner: 'draw',
      reason: 'stalemate',
    });

    // Insufficient material (K+B vs K)
    const insuffFen = '8/8/8/4k3/8/8/3B4/4K3 w - - 0 1';
    expect(evaluateGameResult(insuffFen, [])).toEqual({
      winner: 'draw',
      reason: 'insufficient_material',
    });

    // 50-move rule (halfmove clock >= 100)
    const fiftyFen = '8/8/8/4k3/8/8/3R4/4K3 w - - 100 60';
    expect(evaluateGameResult(fiftyFen, [])).toEqual({
      winner: 'draw',
      reason: 'fifty_move_rule',
    });

    // Threefold repetition (first 4 FEN fields repeated 3 times across history + current)
    const rep1 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const rep2 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 4 3';
    const rep3 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 8 5';
    expect(evaluateGameResult(rep3, [rep1, rep2])).toEqual({
      winner: 'draw',
      reason: 'threefold_repetition',
    });
    expect(evaluateGameResult(rep2, [rep1])).toBeNull();
  });

  it('computes captured pieces (sorted high-to-low) and material advantage', () => {
    expect(getCapturedAndMaterial(INITIAL_FEN)).toEqual({
      capturedByWhite: [],
      capturedByBlack: [],
      whiteAdvantage: 0,
      blackAdvantage: 0,
    });

    // Black missing Q + P; White missing N => white advantage = (9 + 1) - 3 = 7
    const fen = 'rnb1kbnr/ppppppp1/8/8/8/8/PPPPPPPP/R1BQKBNR w KQkq - 0 1';
    const mat = getCapturedAndMaterial(fen);
    expect(mat.capturedByWhite).toEqual(['q', 'p']);
    expect(mat.capturedByBlack).toEqual(['n']);
    expect(mat.whiteAdvantage).toBe(7);
    expect(mat.blackAdvantage).toBe(0);
  });
});

describe('board.ts FIDE perft & Zobrist integrity', () => {
  it('matches canonical FIDE Perft node counts across standard benchmark positions', () => {
    // Initial position: depth 1=20, 2=400, 3=8902, 4=197281
    const startBoard = Board.fromFen(INITIAL_FEN);
    expect(perft(startBoard, 1)).toBe(20);
    expect(perft(startBoard, 2)).toBe(400);
    expect(perft(startBoard, 3)).toBe(8902);
    expect(perft(startBoard, 4)).toBe(197281);

    // Kiwipete: depth 1=48, 2=2039, 3=97862
    const kiwiBoard = Board.fromFen(KIWIPETE_FEN);
    expect(perft(kiwiBoard, 1)).toBe(48);
    expect(perft(kiwiBoard, 2)).toBe(2039);
    expect(perft(kiwiBoard, 3)).toBe(97862);

    // Endgame + en passant pins: depth 1=14, 2=191, 3=2812, 4=43238
    const epPinBoard = Board.fromFen(ENDGAME_FEN);
    expect(perft(epPinBoard, 1)).toBe(14);
    expect(perft(epPinBoard, 2)).toBe(191);
    expect(perft(epPinBoard, 3)).toBe(2812);
    expect(perft(epPinBoard, 4)).toBe(43238);

    // Promotions + checks: depth 1=44, 2=1486, 3=62379
    const promoBoard = Board.fromFen(PROMO_PERFT_FEN);
    expect(perft(promoBoard, 1)).toBe(44);
    expect(perft(promoBoard, 2)).toBe(1486);
    expect(perft(promoBoard, 3)).toBe(62379);
  });

  it('maintains exact incremental Zobrist hash across make/unmake', () => {
    for (const fen of [INITIAL_FEN, KIWIPETE_FEN, ENDGAME_FEN, PROMO_PERFT_FEN]) {
      const board = Board.fromFen(fen);
      const origLo = board.hashLo;
      const origHi = board.hashHi;
      const legalMoves = board.generateLegalMoves(false);

      for (const m of legalMoves) {
        expect(board.makeMove(m)).toBe(true);
        const incrementalLo = board.hashLo;
        const incrementalHi = board.hashHi;
        board.recomputeHash();
        expect(incrementalLo).toBe(board.hashLo);
        expect(incrementalHi).toBe(board.hashHi);
        board.unmakeMove();
        expect(board.hashLo).toBe(origLo);
        expect(board.hashHi).toBe(origHi);
      }
    }
  });

  it('evaluates material advantage with right sign for side to move', () => {
    const whiteUpQueen = '4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1';
    const whiteUpQueenBlackTurn = '4k3/8/8/8/8/8/4Q3/4K3 b - - 0 1';
    expect(evaluate(Board.fromFen(whiteUpQueen))).toBeGreaterThan(700);
    expect(evaluate(Board.fromFen(whiteUpQueenBlackTurn))).toBeLessThan(-700);
  });
});

describe('openingBook.ts', () => {
  it('contains curated openings and returns strictly legal weighted book moves', () => {
    expect(getOpeningBookSize()).toBeGreaterThan(50);
    const startMoves = getBookMoves(INITIAL_FEN);
    const ucis = startMoves.map((m) => `${m.from}${m.to}`);
    expect(ucis).toContain('e2e4');
    expect(ucis).toContain('d2d4');

    const picked = lookupBookMove(INITIAL_FEN);
    expect(picked).not.toBeNull();
    expect(
      applyMove(INITIAL_FEN, picked!.from, picked!.to, picked!.promotion).valid
    ).toBe(true);

    // After 1. e4 e5 2. Nf3 Nc6, Italian (Bc4) and Ruy Lopez (Bb5) should be in book
    const openGameFen =
      'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    const openMoves = getBookMoves(openGameFen).map((m) => `${m.from}${m.to}`);
    expect(openMoves).toContain('f1c4');
    expect(openMoves).toContain('f1b5');
  });
});

describe('search.ts', () => {
  it('finds mate-in-1 at intermediate, advanced, and club tiers', () => {
    // Back-rank mate in 1: Re8#
    const mateIn1Fen = '6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1';
    for (const tier of ['intermediate', 'advanced', 'club'] as DifficultyTier[]) {
      const res = chooseBestMove(mateIn1Fen, tier);
      expect(res.from).toBe('e1');
      expect(res.to).toBe('e8');
      expect(res.scoreCp).toBeGreaterThan(20000);
    }

    // Forced back-rank mate in 2: 1. Re8+ Rxe8 2. Rxe8#
    const mateIn2Fen = 'r5k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1';
    for (const tier of ['intermediate', 'advanced', 'club'] as DifficultyTier[]) {
      const res = chooseBestMove(mateIn2Fen, tier);
      expect(res.from).toBe('e2');
      expect(res.to).toBe('e8');
      expect(res.scoreCp).toBeGreaterThan(20000);
    }
  });

  it('finds hanging queen capture tactic at intermediate and club tiers', () => {
    // Black queen hanging on d5, white rook on d1 can take Rxd5
    const tacticFen = '4k3/ppp2ppp/8/3q4/8/8/PPP2PPP/3R2K1 w - - 0 1';
    for (const tier of ['intermediate', 'club'] as DifficultyTier[]) {
      const res = chooseBestMove(tacticFen, tier);
      expect(res.from).toBe('d1');
      expect(res.to).toBe('d5');
      expect(applyMove(tacticFen, res.from, res.to, res.promotion).valid).toBe(true);
    }
  });

  it('returns strictly legal moves for all 5 tiers across opening, midgame, and endgame', () => {
    const fens = [INITIAL_FEN, KIWIPETE_FEN, ENDGAME_FEN];
    for (const fen of fens) {
      for (const tier of ALL_TIERS) {
        const start = performance.now();
        const move = chooseBestMove(fen, tier);
        const elapsed = performance.now() - start;

        const applied = applyMove(fen, move.from, move.to, move.promotion);
        expect(applied.valid).toBe(true);
        // Ensure search respects time budget comfortably
        expect(elapsed).toBeLessThan(1600);
      }
    }
  });

  it('chooseHintMove finds mate-in-1 and respects ~400ms budget', () => {
    const mateIn1Fen = '6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1';
    const hint = chooseHintMove(mateIn1Fen);
    expect(hint.from).toBe('e1');
    expect(hint.to).toBe('e8');

    const start = performance.now();
    const midHint = chooseHintMove(KIWIPETE_FEN);
    const elapsed = performance.now() - start;
    expect(
      applyMove(KIWIPETE_FEN, midHint.from, midHint.to, midHint.promotion).valid
    ).toBe(true);
    expect(elapsed).toBeLessThan(900);
  });

  it('throws cleanly on terminal positions with no legal moves', () => {
    const stalemateFen = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1';
    expect(() => chooseBestMove(stalemateFen, 'club')).toThrow();
  });
});

describe('aiClient.ts', () => {
  it('returns legal moves via fallback, respects minDelayMs, and supports cancelPending', async () => {
    const client = new ChessAIClient();

    const start = performance.now();
    const res = await client.requestBestMove(INITIAL_FEN, 'novice', 80);
    const elapsed = performance.now() - start;

    expect(res.type).toBe('bestmove');
    expect(applyMove(INITIAL_FEN, res.from, res.to, res.promotion).valid).toBe(true);
    expect(elapsed).toBeGreaterThanOrEqual(70);

    const hintRes = await client.requestHint(KIWIPETE_FEN);
    expect(hintRes.type).toBe('hint');
    expect(
      applyMove(KIWIPETE_FEN, hintRes.from, hintRes.to, hintRes.promotion).valid
    ).toBe(true);

    // Cancellation rejects pending request cleanly
    const pendingPromise = client.requestBestMove(INITIAL_FEN, 'casual', 500);
    client.cancelPending();
    await expect(pendingPromise).rejects.toThrow(/cancelled/i);

    client.dispose();
  });
});
