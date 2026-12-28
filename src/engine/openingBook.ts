import type { Square } from '../types/chess';
import { Board, moveFrom, movePromo, moveTo, promoPieceToChar, sqToAlgebraic } from './board';

export interface BookMove {
  from: Square;
  to: Square;
  promotion?: 'q' | 'r' | 'b' | 'n';
  weight: number;
}

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

interface OpeningLine {
  name: string;
  weight: number;
  moves: string[];
}

// Curated opening repertoire covering major classical & modern systems
const OPENING_LINES: OpeningLine[] = [
  // Italian Game - Giuoco Piano & Giuoco Pianissimo
  {
    name: 'Italian Giuoco Piano',
    weight: 10,
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d3', 'd7d6', 'e1g1', 'e8g8'],
  },
  {
    name: 'Italian Two Knights',
    weight: 8,
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3', 'f8c5', 'e1g1', 'd7d6', 'c2c3', 'a7a6'],
  },
  {
    name: 'Italian Knight Attack',
    weight: 5,
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'f3g5', 'd7d5', 'e4d5', 'c6a5', 'c4b5', 'c7c6'],
  },
  // Ruy Lopez
  {
    name: 'Ruy Lopez Morphy Mainline',
    weight: 10,
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f8e7', 'f1e1', 'b7b5', 'a4b3', 'd7d6'],
  },
  {
    name: 'Ruy Lopez Berlin',
    weight: 6,
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'g8f6', 'e1g1', 'f6e4', 'd2d4', 'e4d6', 'b5c6', 'd7c6'],
  },
  {
    name: 'Ruy Lopez Exchange',
    weight: 4,
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5c6', 'd7c6', 'e1g1', 'f7f6', 'd2d4', 'e5d4'],
  },
  // Scotch Game
  {
    name: 'Scotch Game',
    weight: 5,
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4', 'e5d4', 'f3d4', 'g8f6', 'b1c3', 'f8b4', 'd4c6', 'b7c6'],
  },
  // Sicilian Defense
  {
    name: 'Sicilian Najdorf',
    weight: 10,
    moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6', 'f1e2', 'e7e5', 'd4b3', 'f8e7'],
  },
  {
    name: 'Sicilian Dragon',
    weight: 7,
    moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'g7g6', 'c1e3', 'f8g7', 'f2f3', 'e8g8'],
  },
  {
    name: 'Sicilian Classical',
    weight: 7,
    moves: ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'd7d6', 'f1c4', 'e7e6'],
  },
  {
    name: 'Sicilian Alapin',
    weight: 5,
    moves: ['e2e4', 'c7c5', 'c2c3', 'g8f6', 'e4e5', 'f6d5', 'd2d4', 'c5d4', 'g1f3', 'b8c6', 'c3d4', 'd7d6'],
  },
  {
    name: 'Sicilian Closed',
    weight: 4,
    moves: ['e2e4', 'c7c5', 'b1c3', 'b8c6', 'g2g3', 'g7g6', 'f1g2', 'f8g7', 'd2d3', 'd7d6'],
  },
  // French Defense
  {
    name: 'French Classical',
    weight: 7,
    moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'g8f6', 'e4e5', 'f6d7', 'f2f4', 'c7c5', 'g1f3', 'b8c6'],
  },
  {
    name: 'French Advance',
    weight: 7,
    moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4e5', 'c7c5', 'c2c3', 'b8c6', 'g1f3', 'd8b6', 'a2a3', 'c5c4'],
  },
  {
    name: 'French Tarrasch',
    weight: 5,
    moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1d2', 'g8f6', 'e4e5', 'f6d7', 'f1d3', 'c7c5', 'c2c3', 'b8c6'],
  },
  // Caro-Kann Defense
  {
    name: 'Caro-Kann Classical',
    weight: 7,
    moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4', 'c8f5', 'e4g3', 'f5g6', 'h2h4', 'h7h6', 'g1f3', 'b8d7'],
  },
  {
    name: 'Caro-Kann Advance',
    weight: 7,
    moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4e5', 'c8f5', 'g1f3', 'e7e6', 'f1e2', 'c6c5', 'e1g1', 'b8c6'],
  },
  {
    name: 'Caro-Kann Exchange',
    weight: 4,
    moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4d5', 'c6d5', 'f1d3', 'b8c6', 'c2c3', 'g8f6', 'c1f4', 'c8g4'],
  },
  // Scandinavian Defense
  {
    name: 'Scandinavian Mainline',
    weight: 5,
    moves: ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a5', 'd2d4', 'g8f6', 'g1f3', 'c7c6', 'f1c4', 'c8f5'],
  },
  {
    name: 'Scandinavian Modern',
    weight: 4,
    moves: ['e2e4', 'd7d5', 'e4d5', 'g8f6', 'd2d4', 'f6d5', 'g1f3', 'c8g4', 'f1e2', 'e7e6', 'e1g1', 'f8e7'],
  },
  // Queen's Gambit
  {
    name: "Queen's Gambit Declined",
    weight: 10,
    moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'c1g5', 'f8e7', 'e2e3', 'e8g8', 'g1f3', 'h7h6', 'g5h4', 'b7b6'],
  },
  {
    name: "Queen's Gambit Slav",
    weight: 8,
    moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6', 'g1f3', 'g8f6', 'b1c3', 'd5c4', 'a2a4', 'c8f5', 'e2e3', 'e7e6', 'f1c4', 'f8b4'],
  },
  {
    name: "Queen's Gambit Accepted",
    weight: 5,
    moves: ['d2d4', 'd7d5', 'c2c4', 'd5c4', 'g1f3', 'g8f6', 'e2e3', 'e7e6', 'f1c4', 'c7c5', 'e1g1', 'a7a6'],
  },
  // London System
  {
    name: 'London System vs d5',
    weight: 8,
    moves: ['d2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3', 'c7c5', 'c2c3', 'b8c6', 'b1d2', 'e7e6', 'g1f3', 'f8d6', 'f4g3', 'e8g8'],
  },
  {
    name: 'London System vs Nf6',
    weight: 7,
    moves: ['d2d4', 'g8f6', 'c1f4', 'd7d5', 'e2e3', 'e7e6', 'g1f3', 'f8d6', 'f4g3', 'e8g8', 'b1d2', 'c7c5', 'c2c3', 'b8c6'],
  },
  // King's Indian Defense
  {
    name: "King's Indian Classical",
    weight: 8,
    moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6', 'g1f3', 'e8g8', 'f1e2', 'e7e5', 'e1g1', 'b8c6'],
  },
  {
    name: "King's Indian Saemisch",
    weight: 5,
    moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6', 'f2f3', 'e8g8', 'c1e3', 'e7e5', 'd4d5', 'c7c6'],
  },
  // Nimzo-Indian Defense
  {
    name: 'Nimzo-Indian Classical',
    weight: 6,
    moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4', 'e2e3', 'e8g8', 'f1d3', 'd7d5', 'g1f3', 'c7c5', 'e1g1', 'b8c6'],
  },
  // English Opening
  {
    name: 'English Symmetrical',
    weight: 5,
    moves: ['c2c4', 'c7c5', 'b1c3', 'b8c6', 'g2g3', 'g7g6', 'f1g2', 'f8g7', 'g1f3', 'g8f6', 'e1g1', 'e8g8'],
  },
  {
    name: 'English Reversed Sicilian',
    weight: 5,
    moves: ['c2c4', 'e7e5', 'b1c3', 'g8f6', 'g1f3', 'b8c6', 'g2g3', 'f8b4', 'f1g2', 'e8g8', 'e1g1', 'e5e4'],
  },
  // Reti Opening
  {
    name: 'Reti Opening',
    weight: 4,
    moves: ['g1f3', 'd7d5', 'g2g3', 'g8f6', 'f1g2', 'c7c6', 'e1g1', 'c8f5', 'd2d3', 'e7e6'],
  },
];

let bookMap: Map<string, Map<string, BookMove>> | null = null;

function ensureBookBuilt(): Map<string, Map<string, BookMove>> {
  if (bookMap) return bookMap;
  const map = new Map<string, Map<string, BookMove>>();

  for (const line of OPENING_LINES) {
    const board = Board.fromFen(START_FEN);
    for (const uci of line.moves) {
      const key = board.toFen4();
      const move = board.findLegalMoveByUci(uci);
      if (move === 0) break;

      let entryMap = map.get(key);
      if (!entryMap) {
        entryMap = new Map<string, BookMove>();
        map.set(key, entryMap);
      }

      const existing = entryMap.get(uci);
      if (existing) {
        existing.weight += line.weight;
      } else {
        const promo = promoPieceToChar(movePromo(move));
        entryMap.set(uci, {
          from: sqToAlgebraic(moveFrom(move)),
          to: sqToAlgebraic(moveTo(move)),
          ...(promo ? { promotion: promo } : {}),
          weight: line.weight,
        });
      }

      if (!board.makeMove(move)) break;
    }
  }

  bookMap = map;
  return map;
}

/**
 * Returns all weighted book candidate moves for a given FEN position.
 */
export function getBookMoves(fen: string): BookMove[] {
  const map = ensureBookBuilt();
  const key = Board.fromFen(fen).toFen4();
  const entries = map.get(key);
  if (!entries) return [];
  return Array.from(entries.values());
}

/**
 * Selects a weighted random book move for a position, or null if out of book.
 */
export function lookupBookMove(fen: string, rng: () => number = Math.random): BookMove | null {
  const moves = getBookMoves(fen);
  if (moves.length === 0) return null;

  let totalWeight = 0;
  for (let i = 0; i < moves.length; i++) {
    totalWeight += moves[i].weight;
  }

  let pick = rng() * totalWeight;
  for (let i = 0; i < moves.length; i++) {
    pick -= moves[i].weight;
    if (pick <= 0) {
      return moves[i];
    }
  }
  return moves[moves.length - 1];
}

export function getOpeningBookSize(): number {
  return ensureBookBuilt().size;
}
