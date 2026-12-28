import type { DifficultyTier, Square } from '../types/chess';
import {
  Board,
  EMPTY,
  moveCaptured,
  moveFrom,
  movePiece,
  movePromo,
  moveTo,
  pieceType,
  promoPieceToChar,
  sqTo64,
  sqToAlgebraic,
} from './board';
import { evaluate } from './eval';
import { lookupBookMove } from './openingBook';
import { applyMove } from './rules';

export interface SearchResult {
  from: Square;
  to: Square;
  promotion?: 'q' | 'r' | 'b' | 'n';
  scoreCp: number;
  depth: number;
}

const INF = 100000;
const MATE_SCORE = 30000;
const MATE_THRESHOLD = 29000;
const MAX_PLY = 64;

// MVV-LVA piece values [P, N, B, R, Q, K]
const MVV_VALUES = [100, 320, 330, 500, 900, 10000];

// Transposition Table (65,536 entries, flat typed arrays -> zero GC)
const TT_SIZE = 1 << 16;
const TT_MASK = TT_SIZE - 1;
const TT_EXACT = 1;
const TT_LOWER = 2;
const TT_UPPER = 3;

const ttKeyLo = new Uint32Array(TT_SIZE);
const ttKeyHi = new Uint32Array(TT_SIZE);
const ttDepth = new Int8Array(TT_SIZE);
const ttFlag = new Uint8Array(TT_SIZE);
const ttScore = new Int32Array(TT_SIZE);
const ttMove = new Int32Array(TT_SIZE);
const ttGen = new Uint8Array(TT_SIZE);
let currentTtGen = 1;

// Per-ply preallocated move & score buffers (zero GC during search)
const moveBufs: Int32Array[] = Array.from({ length: MAX_PLY + 16 }, () => new Int32Array(256));
const scoreBufs: Int32Array[] = Array.from({ length: MAX_PLY + 16 }, () => new Int32Array(256));

// Killer moves (2 slots per ply) & history heuristic [piece * 64 + sq64]
const killer1 = new Int32Array(MAX_PLY + 16);
const killer2 = new Int32Array(MAX_PLY + 16);
const historyTable = new Int32Array(13 * 64);

interface TierProfile {
  maxDepth: number;
  timeBudgetMs: number;
  useQuiescence: boolean;
  maxQDepth: number;
  useLmr: boolean;
  bookChance: number;
  maxBookPly: number;
  noiseCp: number;
  randomToleranceCp: number;
  topNCandidates: number;
}

const TIER_PROFILES: Record<DifficultyTier, TierProfile> = {
  novice: {
    maxDepth: 1,
    timeBudgetMs: 120,
    useQuiescence: false,
    maxQDepth: 0,
    useLmr: false,
    bookChance: 0,
    maxBookPly: 0,
    noiseCp: 260,
    randomToleranceCp: 280,
    topNCandidates: 5,
  },
  casual: {
    maxDepth: 2,
    timeBudgetMs: 180,
    useQuiescence: true,
    maxQDepth: 2,
    useLmr: false,
    bookChance: 0.45,
    maxBookPly: 4,
    noiseCp: 90,
    randomToleranceCp: 100,
    topNCandidates: 3,
  },
  intermediate: {
    maxDepth: 3,
    timeBudgetMs: 280,
    useQuiescence: true,
    maxQDepth: 6,
    useLmr: false,
    bookChance: 0.85,
    maxBookPly: 8,
    noiseCp: 0,
    randomToleranceCp: 20,
    topNCandidates: 3,
  },
  advanced: {
    maxDepth: 5,
    timeBudgetMs: 550,
    useQuiescence: true,
    maxQDepth: 8,
    useLmr: true,
    bookChance: 0.95,
    maxBookPly: 12,
    noiseCp: 0,
    randomToleranceCp: 8,
    topNCandidates: 2,
  },
  club: {
    maxDepth: 10,
    timeBudgetMs: 850,
    useQuiescence: true,
    maxQDepth: 10,
    useLmr: true,
    bookChance: 1.0,
    maxBookPly: 16,
    noiseCp: 0,
    randomToleranceCp: 0,
    topNCandidates: 1,
  },
};

const HINT_PROFILE: TierProfile = {
  maxDepth: 7,
  timeBudgetMs: 400,
  useQuiescence: true,
  maxQDepth: 8,
  useLmr: true,
  bookChance: 0.9,
  maxBookPly: 10,
  noiseCp: 0,
  randomToleranceCp: 0,
  topNCandidates: 1,
};

class SearchContext {
  board: Board;
  profile: TierProfile;
  deadline: number;
  nodes = 0;
  aborted = false;

  constructor(board: Board, profile: TierProfile, deadline: number) {
    this.board = board;
    this.profile = profile;
    this.deadline = deadline;
  }

  checkTime(): boolean {
    if ((this.nodes & 2047) === 0 && performance.now() >= this.deadline) {
      this.aborted = true;
    }
    return this.aborted;
  }

  scoreMoves(
    moves: Int32Array,
    scores: Int32Array,
    count: number,
    hashMove: number,
    ply: number
  ): void {
    const k1 = killer1[ply];
    const k2 = killer2[ply];

    for (let i = 0; i < count; i++) {
      const m = moves[i];
      if (m === hashMove) {
        scores[i] = 2_000_000;
        continue;
      }
      const cap = moveCaptured(m);
      const promo = movePromo(m);
      if (promo !== 0) {
        scores[i] = 1_500_000 + MVV_VALUES[pieceType(promo)];
      } else if (cap !== EMPTY) {
        const victim = MVV_VALUES[pieceType(cap)];
        const attacker = MVV_VALUES[pieceType(movePiece(m))];
        scores[i] = 1_000_000 + victim * 16 - attacker;
      } else if (m === k1) {
        scores[i] = 900_000;
      } else if (m === k2) {
        scores[i] = 850_000;
      } else {
        const histIdx = movePiece(m) * 64 + sqTo64(moveTo(m));
        scores[i] = historyTable[histIdx];
      }
    }
  }

  pickNextMove(moves: Int32Array, scores: Int32Array, start: number, count: number): number {
    let bestIdx = start;
    let bestScore = scores[start];
    for (let i = start + 1; i < count; i++) {
      if (scores[i] > bestScore) {
        bestScore = scores[i];
        bestIdx = i;
      }
    }
    if (bestIdx !== start) {
      const tmpM = moves[start];
      moves[start] = moves[bestIdx];
      moves[bestIdx] = tmpM;
      const tmpS = scores[start];
      scores[start] = scores[bestIdx];
      scores[bestIdx] = tmpS;
    }
    return moves[start];
  }

  qsearch(alpha: number, beta: number, ply: number, qDepth: number): number {
    this.nodes++;
    if (this.checkTime()) return 0;

    const standPat = evaluate(this.board);
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;

    if (qDepth >= this.profile.maxQDepth || ply >= MAX_PLY + 12) {
      return standPat;
    }

    // Delta pruning: if even winning a queen + margin cannot reach alpha
    if (standPat + 1250 < alpha) {
      return alpha;
    }

    const moves = moveBufs[ply];
    const scores = scoreBufs[ply];
    const count = this.board.generatePseudoLegalMoves(moves, true);

    for (let i = 0; i < count; i++) {
      const m = moves[i];
      const cap = moveCaptured(m);
      const promo = movePromo(m);
      let s = 0;
      if (promo !== 0) s += 10000;
      if (cap !== EMPTY) {
        s += MVV_VALUES[pieceType(cap)] * 16 - MVV_VALUES[pieceType(movePiece(m))];
      }
      scores[i] = s;
    }

    for (let i = 0; i < count; i++) {
      const move = this.pickNextMove(moves, scores, i, count);
      if (!this.board.makeMove(move)) continue;
      const score = -this.qsearch(-beta, -alpha, ply + 1, qDepth + 1);
      this.board.unmakeMove();

      if (this.aborted) return 0;

      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }

    return alpha;
  }

  negamax(depth: number, alpha: number, beta: number, ply: number): number {
    this.nodes++;
    if (this.checkTime()) return 0;

    // Draw checks inside search tree
    if (ply > 0) {
      if (
        this.board.halfmoveClock >= 100 ||
        this.board.isRepetition() ||
        this.board.isInsufficientMaterial()
      ) {
        return 0;
      }
    }

    if (ply >= MAX_PLY) {
      return evaluate(this.board);
    }

    const inCheck = this.board.isInCheck();
    let effDepth = depth;
    if (inCheck && ply < 24) {
      effDepth++;
    }

    if (effDepth <= 0) {
      return this.profile.useQuiescence
        ? this.qsearch(alpha, beta, ply, 0)
        : evaluate(this.board);
    }

    const origAlpha = alpha;
    const isPv = beta - alpha > 1;

    // Probe transposition table
    const ttIdx = this.board.hashLo & TT_MASK;
    let hashMove = 0;
    if (
      ttFlag[ttIdx] !== 0 &&
      ttKeyLo[ttIdx] === this.board.hashLo &&
      ttKeyHi[ttIdx] === this.board.hashHi
    ) {
      hashMove = ttMove[ttIdx];
      if (!isPv && ttDepth[ttIdx] >= effDepth) {
        let s = ttScore[ttIdx];
        if (s > MATE_THRESHOLD) s -= ply;
        else if (s < -MATE_THRESHOLD) s += ply;

        const flag = ttFlag[ttIdx];
        if (flag === TT_EXACT) return s;
        if (flag === TT_LOWER && s >= beta) return s;
        if (flag === TT_UPPER && s <= alpha) return s;
      }
    }

    const moves = moveBufs[ply];
    const scores = scoreBufs[ply];
    const count = this.board.generatePseudoLegalMoves(moves, false);
    this.scoreMoves(moves, scores, count, hashMove, ply);

    let bestScore = -INF;
    let bestMove = 0;
    let legalMoves = 0;

    for (let i = 0; i < count; i++) {
      const move = this.pickNextMove(moves, scores, i, count);
      if (!this.board.makeMove(move)) continue;
      legalMoves++;

      const isTactical = moveCaptured(move) !== EMPTY || movePromo(move) !== 0;
      let score: number;

      if (legalMoves === 1) {
        score = -this.negamax(effDepth - 1, -beta, -alpha, ply + 1);
      } else {
        // Late Move Reductions (conservative)
        let reduction = 0;
        if (
          this.profile.useLmr &&
          effDepth >= 3 &&
          legalMoves >= 4 &&
          !inCheck &&
          !isTactical &&
          !this.board.isInCheck()
        ) {
          reduction = legalMoves >= 10 && effDepth >= 5 ? 2 : 1;
        }

        // Principal Variation Search null-window probe
        score = -this.negamax(effDepth - 1 - reduction, -alpha - 1, -alpha, ply + 1);
        if (!this.aborted && reduction > 0 && score > alpha) {
          score = -this.negamax(effDepth - 1, -alpha - 1, -alpha, ply + 1);
        }
        if (!this.aborted && score > alpha && score < beta) {
          score = -this.negamax(effDepth - 1, -beta, -alpha, ply + 1);
        }
      }

      this.board.unmakeMove();
      if (this.aborted) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
        if (score > alpha) {
          alpha = score;
          if (alpha >= beta) {
            // Update killer & history heuristics for quiet cutoffs
            if (!isTactical) {
              if (killer1[ply] !== move) {
                killer2[ply] = killer1[ply];
                killer1[ply] = move;
              }
              const histIdx = movePiece(move) * 64 + sqTo64(moveTo(move));
              historyTable[histIdx] = Math.min(
                750_000,
                historyTable[histIdx] + effDepth * effDepth
              );
            }
            break;
          }
        }
      }
    }

    if (legalMoves === 0) {
      return inCheck ? -(MATE_SCORE - ply) : 0;
    }

    // Store in transposition table (replace if empty, stale generation, or deeper/equal)
    if (
      ttFlag[ttIdx] === 0 ||
      ttGen[ttIdx] !== currentTtGen ||
      effDepth >= ttDepth[ttIdx]
    ) {
      let storeScore = bestScore;
      if (storeScore > MATE_THRESHOLD) storeScore += ply;
      else if (storeScore < -MATE_THRESHOLD) storeScore -= ply;

      ttKeyLo[ttIdx] = this.board.hashLo;
      ttKeyHi[ttIdx] = this.board.hashHi;
      ttDepth[ttIdx] = effDepth;
      ttScore[ttIdx] = storeScore;
      ttMove[ttIdx] = bestMove;
      ttGen[ttIdx] = currentTtGen;
      if (bestScore <= origAlpha) {
        ttFlag[ttIdx] = TT_UPPER;
      } else if (bestScore >= beta) {
        ttFlag[ttIdx] = TT_LOWER;
      } else {
        ttFlag[ttIdx] = TT_EXACT;
      }
    }

    return bestScore;
  }
}

function moveToSearchResult(
  move: number,
  scoreCp: number,
  depth: number
): SearchResult {
  const promo = promoPieceToChar(movePromo(move));
  return {
    from: sqToAlgebraic(moveFrom(move)),
    to: sqToAlgebraic(moveTo(move)),
    ...(promo ? { promotion: promo } : {}),
    scoreCp,
    depth,
  };
}

function runProfiledSearch(
  fen: string,
  profile: TierProfile,
  rng: () => number = Math.random
): SearchResult {
  const board = Board.fromFen(fen);
  const legalMoves = board.generateLegalMoves(false);

  if (legalMoves.length === 0) {
    throw new Error('No legal moves available in position');
  }

  // Only one legal move — return immediately
  if (legalMoves.length === 1) {
    return moveToSearchResult(legalMoves[0], evaluate(board), 1);
  }

  // Opening book lookup based on ply and tier profile
  const currentPly = (board.fullmoveNumber - 1) * 2 + board.side;
  if (
    profile.bookChance > 0 &&
    currentPly < profile.maxBookPly &&
    rng() < profile.bookChance
  ) {
    const bookMove = lookupBookMove(fen, rng);
    if (bookMove && applyMove(fen, bookMove.from, bookMove.to, bookMove.promotion).valid) {
      return {
        from: bookMove.from,
        to: bookMove.to,
        ...(bookMove.promotion ? { promotion: bookMove.promotion } : {}),
        scoreCp: 15,
        depth: 0,
      };
    }
  }

  // Age history & increment TT generation
  currentTtGen = (currentTtGen + 1) & 0xff;
  if (currentTtGen === 0) currentTtGen = 1;
  killer1.fill(0);
  killer2.fill(0);
  for (let i = 0; i < historyTable.length; i++) {
    historyTable[i] >>= 2;
  }

  const startTime = performance.now();
  const deadline = startTime + profile.timeBudgetMs;
  const ctx = new SearchContext(board, profile, deadline);

  // Order root moves initially with MVV-LVA / TT
  const ttIdx = board.hashLo & TT_MASK;
  const ttRootMove =
    ttFlag[ttIdx] !== 0 &&
    ttKeyLo[ttIdx] === board.hashLo &&
    ttKeyHi[ttIdx] === board.hashHi
      ? ttMove[ttIdx]
      : 0;

  let orderedMoves = legalMoves.slice();
  orderedMoves.sort((a, b) => {
    if (a === ttRootMove) return -1;
    if (b === ttRootMove) return 1;
    const sa =
      (movePromo(a) !== 0 ? 10000 : 0) +
      (moveCaptured(a) !== EMPTY ? MVV_VALUES[pieceType(moveCaptured(a))] : 0);
    const sb =
      (movePromo(b) !== 0 ? 10000 : 0) +
      (moveCaptured(b) !== EMPTY ? MVV_VALUES[pieceType(moveCaptured(b))] : 0);
    return sb - sa;
  });

  let bestMove = orderedMoves[0];
  let bestScore = -INF;
  let completedDepth = 0;
  let scoredCandidates: Array<{ move: number; score: number }> = [];

  const needAllRootScores = profile.topNCandidates > 1 && profile.randomToleranceCp > 0;

  // Iterative deepening loop
  for (let depth = 1; depth <= profile.maxDepth; depth++) {
    let alpha = -INF;
    const beta = INF;
    let iterBestMove = orderedMoves[0];
    let iterBestScore = -INF;
    const iterScores: Array<{ move: number; score: number }> = [];

    for (let i = 0; i < orderedMoves.length; i++) {
      const move = orderedMoves[i];
      if (!board.makeMove(move)) continue;

      let score: number;
      if (i === 0 || needAllRootScores) {
        // Full window for first move (or all root moves when calibrating lower tiers)
        const searchAlpha = needAllRootScores ? -INF : -beta;
        const searchBeta = needAllRootScores ? INF : -alpha;
        score = -ctx.negamax(depth - 1, searchAlpha, searchBeta, 1);
      } else {
        score = -ctx.negamax(depth - 1, -alpha - 1, -alpha, 1);
        if (!ctx.aborted && score > alpha && score < beta) {
          score = -ctx.negamax(depth - 1, -beta, -alpha, 1);
        }
      }

      board.unmakeMove();

      if (ctx.aborted) break;

      iterScores.push({ move, score });

      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestMove = move;
        if (!needAllRootScores && score > alpha) {
          alpha = score;
        }
      }
    }

    if (ctx.aborted) {
      // If depth 1 was aborted before finishing (unlikely), keep partial best if any
      if (completedDepth === 0 && iterScores.length > 0) {
        bestMove = iterBestMove;
        bestScore = iterBestScore;
        completedDepth = 1;
        scoredCandidates = iterScores;
      }
      break;
    }

    bestMove = iterBestMove;
    bestScore = iterBestScore;
    completedDepth = depth;
    scoredCandidates = iterScores;

    // Reorder root moves by score for next iteration
    iterScores.sort((a, b) => b.score - a.score);
    orderedMoves = iterScores.map((c) => c.move);

    // Early exit on forced mate found
    if (Math.abs(bestScore) >= MATE_THRESHOLD) {
      break;
    }

    // Don't start a deeper iteration if we already used >55% of time budget
    if (performance.now() - startTime > profile.timeBudgetMs * 0.55) {
      break;
    }
  }

  // Apply tier-calibrated selection (noise / near-equal variety)
  let chosenMove = bestMove;
  let chosenScore = bestScore;

  if (
    scoredCandidates.length > 1 &&
    profile.topNCandidates > 1 &&
    (profile.noiseCp > 0 || profile.randomToleranceCp > 0)
  ) {
    // Always deliver forced mate for intermediate and above
    const isForcedMate = bestScore >= MATE_THRESHOLD;
    if (!isForcedMate || profile.noiseCp >= 200) {
      const sorted = scoredCandidates.slice().sort((a, b) => b.score - a.score);

      if (profile.noiseCp > 0) {
        // Add calibrated random noise to top candidates (Novice / Casual)
        const pool = sorted.slice(0, Math.min(profile.topNCandidates, sorted.length));
        let topNoisy = -INF;
        let pick = pool[0];
        for (const cand of pool) {
          // Triangular-ish noise in [-noiseCp, +noiseCp]
          const jitter = (rng() - rng()) * profile.noiseCp;
          const noisyScore = cand.score + jitter;
          if (noisyScore > topNoisy) {
            topNoisy = noisyScore;
            pick = cand;
          }
        }
        chosenMove = pick.move;
        chosenScore = pick.score;
      } else {
        // Pick randomly among moves within randomToleranceCp of bestScore (Intermediate / Advanced)
        const nearBest = sorted
          .slice(0, profile.topNCandidates)
          .filter((c) => c.score >= bestScore - profile.randomToleranceCp);
        if (nearBest.length > 1) {
          const pick = nearBest[Math.floor(rng() * nearBest.length)];
          chosenMove = pick.move;
          chosenScore = pick.score;
        }
      }
    }
  }

  // Final authoritative legality verification against chess.js
  const result = moveToSearchResult(chosenMove, chosenScore, Math.max(1, completedDepth));
  if (applyMove(fen, result.from, result.to, result.promotion).valid) {
    return result;
  }

  // Fallback to first strictly legal move if verification ever disagreed
  for (const m of legalMoves) {
    const candidate = moveToSearchResult(m, 0, 1);
    if (applyMove(fen, candidate.from, candidate.to, candidate.promotion).valid) {
      return candidate;
    }
  }

  throw new Error('No legal moves available in position');
}

export function chooseBestMove(
  fen: string,
  difficulty: DifficultyTier
): SearchResult {
  const profile = TIER_PROFILES[difficulty] ?? TIER_PROFILES.intermediate;
  return runProfiledSearch(fen, profile);
}

export function chooseHintMove(fen: string): SearchResult {
  return runProfiledSearch(fen, HINT_PROFILE);
}
