export type PieceColor = 'w' | 'b';

export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export type Square = string;

export type DifficultyTier =
  | 'novice'
  | 'casual'
  | 'intermediate'
  | 'advanced'
  | 'club';

export interface DifficultyConfig {
  id: DifficultyTier;
  label: string;
  elo: number;
  description: string;
}

export const DIFFICULTY_CONFIGS: DifficultyConfig[] = [
  {
    id: 'novice',
    label: 'Novice',
    elo: 600,
    description: 'Relaxed opponent that overlooks tactics and welcomes beginners.',
  },
  {
    id: 'casual',
    label: 'Casual',
    elo: 950,
    description: 'Plays sensible opening moves with occasional tactical slips.',
  },
  {
    id: 'intermediate',
    label: 'Intermediate',
    elo: 1250,
    description: 'Spots straightforward forks, pins, and hanging pieces.',
  },
  {
    id: 'advanced',
    label: 'Advanced',
    elo: 1550,
    description: 'Solid positional play with sharp multi-move tactical vision.',
  },
  {
    id: 'club',
    label: 'Club Master',
    elo: 1800,
    description: 'Relentless deep search with strong endgame and tactical precision.',
  },
];

export type TimeControlPresetId =
  | 'untimed'
  | 'bullet_1_0'
  | 'bullet_2_1'
  | 'blitz_3_2'
  | 'blitz_5_0'
  | 'rapid_10_0'
  | 'rapid_15_10'
  | 'custom';

export interface TimeControl {
  presetId: TimeControlPresetId;
  label: string;
  initialMs: number;
  incrementMs: number;
}

export const TIME_CONTROL_PRESETS: TimeControl[] = [
  {
    presetId: 'untimed',
    label: 'Untimed',
    initialMs: 0,
    incrementMs: 0,
  },
  {
    presetId: 'bullet_1_0',
    label: '1 + 0 Bullet',
    initialMs: 60_000,
    incrementMs: 0,
  },
  {
    presetId: 'bullet_2_1',
    label: '2 + 1 Bullet',
    initialMs: 120_000,
    incrementMs: 1_000,
  },
  {
    presetId: 'blitz_3_2',
    label: '3 + 2 Blitz',
    initialMs: 180_000,
    incrementMs: 2_000,
  },
  {
    presetId: 'blitz_5_0',
    label: '5 + 0 Blitz',
    initialMs: 300_000,
    incrementMs: 0,
  },
  {
    presetId: 'rapid_10_0',
    label: '10 + 0 Rapid',
    initialMs: 600_000,
    incrementMs: 0,
  },
  {
    presetId: 'rapid_15_10',
    label: '15 + 10 Rapid',
    initialMs: 900_000,
    incrementMs: 10_000,
  },
];

export type BoardThemeId = 'green' | 'wood' | 'slate' | 'charcoal';

export type PieceSetId = 'staunton' | 'minimalist';

export type AppThemeMode = 'system' | 'light' | 'dark';

export type SideChoice = 'w' | 'b' | 'random';

export interface UserSettings {
  appTheme: AppThemeMode;
  boardTheme: BoardThemeId;
  pieceSet: PieceSetId;
  showCoordinates: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  autoQueen: boolean;
}

export interface MoveRecord {
  from: Square;
  to: Square;
  promotion?: 'q' | 'r' | 'b' | 'n';
  san: string;
  fenBefore: string;
  fenAfter: string;
  captured?: PieceType;
  color: PieceColor;
  flags: string;
}

export type GameEndReason =
  | 'checkmate'
  | 'stalemate'
  | 'threefold_repetition'
  | 'fifty_move_rule'
  | 'insufficient_material'
  | 'timeout'
  | 'resignation';

export interface GameResult {
  winner: PieceColor | 'draw';
  reason: GameEndReason;
}

export interface TierStats {
  wins: number;
  losses: number;
  draws: number;
}

export type StatsByTier = Record<DifficultyTier, TierStats>;

export interface SavedGameState {
  fen: string;
  history: MoveRecord[];
  playerColor: PieceColor;
  difficulty: DifficultyTier;
  timeControl: TimeControl;
  whiteTimeMs: number;
  blackTimeMs: number;
  result: GameResult | null;
  startedAt: number;
  updatedAt: number;
}

export interface EngineMoveRequest {
  id: string;
  type: 'bestmove' | 'hint';
  fen: string;
  difficulty: DifficultyTier;
  moveHistoryUci?: string[];
}

export interface EngineMoveResponse {
  id: string;
  type: 'bestmove' | 'hint';
  from: Square;
  to: Square;
  promotion?: 'q' | 'r' | 'b' | 'n';
  scoreCp?: number;
  depth?: number;
  elapsedMs: number;
}
