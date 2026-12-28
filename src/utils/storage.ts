import type {
  AppThemeMode,
  BoardThemeId,
  DifficultyTier,
  PieceSetId,
  SavedGameState,
  StatsByTier,
  TierStats,
  UserSettings,
} from '../types/chess';

const SETTINGS_KEY = 'crown_board_settings_v1';
const STATS_KEY = 'crown_board_stats_v1';
const SAVED_GAME_KEY = 'crown_board_saved_game_v1';

const VALID_APP_THEMES: ReadonlySet<AppThemeMode> = new Set([
  'system',
  'light',
  'dark',
]);
const VALID_BOARD_THEMES: ReadonlySet<BoardThemeId> = new Set([
  'green',
  'wood',
  'slate',
  'charcoal',
]);
const VALID_PIECE_SETS: ReadonlySet<PieceSetId> = new Set([
  'staunton',
  'minimalist',
]);
const DIFFICULTY_TIERS: readonly DifficultyTier[] = [
  'novice',
  'casual',
  'intermediate',
  'advanced',
  'club',
];
const VALID_DIFFICULTY_TIERS: ReadonlySet<DifficultyTier> = new Set(
  DIFFICULTY_TIERS
);

export const DEFAULT_SETTINGS: UserSettings = {
  appTheme: 'system',
  boardTheme: 'green',
  pieceSet: 'staunton',
  showCoordinates: true,
  soundEnabled: true,
  hapticsEnabled: true,
  autoQueen: false,
};

export const DEFAULT_STATS: StatsByTier = {
  novice: { wins: 0, losses: 0, draws: 0 },
  casual: { wins: 0, losses: 0, draws: 0 },
  intermediate: { wins: 0, losses: 0, draws: 0 },
  advanced: { wins: 0, losses: 0, draws: 0 },
  club: { wins: 0, losses: 0, draws: 0 },
};

function cloneDefaultStats(): StatsByTier {
  return {
    novice: { wins: 0, losses: 0, draws: 0 },
    casual: { wins: 0, losses: 0, draws: 0 },
    intermediate: { wins: 0, losses: 0, draws: 0 },
    advanced: { wins: 0, losses: 0, draws: 0 },
    club: { wins: 0, losses: 0, draws: 0 },
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function safeReadJson(key: string): unknown {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

function safeRemove(key: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore private browsing or storage access errors.
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNonNegativeInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

export function loadSettings(): UserSettings {
  const parsed = safeReadJson(SETTINGS_KEY);
  if (!isRecord(parsed)) {
    return { ...DEFAULT_SETTINGS };
  }

  return {
    appTheme:
      typeof parsed.appTheme === 'string' &&
      VALID_APP_THEMES.has(parsed.appTheme as AppThemeMode)
        ? (parsed.appTheme as AppThemeMode)
        : DEFAULT_SETTINGS.appTheme,
    boardTheme:
      typeof parsed.boardTheme === 'string' &&
      VALID_BOARD_THEMES.has(parsed.boardTheme as BoardThemeId)
        ? (parsed.boardTheme as BoardThemeId)
        : DEFAULT_SETTINGS.boardTheme,
    pieceSet:
      typeof parsed.pieceSet === 'string' &&
      VALID_PIECE_SETS.has(parsed.pieceSet as PieceSetId)
        ? (parsed.pieceSet as PieceSetId)
        : DEFAULT_SETTINGS.pieceSet,
    showCoordinates:
      typeof parsed.showCoordinates === 'boolean'
        ? parsed.showCoordinates
        : DEFAULT_SETTINGS.showCoordinates,
    soundEnabled:
      typeof parsed.soundEnabled === 'boolean'
        ? parsed.soundEnabled
        : DEFAULT_SETTINGS.soundEnabled,
    hapticsEnabled:
      typeof parsed.hapticsEnabled === 'boolean'
        ? parsed.hapticsEnabled
        : DEFAULT_SETTINGS.hapticsEnabled,
    autoQueen:
      typeof parsed.autoQueen === 'boolean'
        ? parsed.autoQueen
        : DEFAULT_SETTINGS.autoQueen,
  };
}

export function saveSettings(settings: UserSettings): void {
  safeWriteJson(SETTINGS_KEY, settings);
}

export function loadStats(): StatsByTier {
  const fresh = cloneDefaultStats();
  const parsed = safeReadJson(STATS_KEY);
  if (!isRecord(parsed)) {
    return fresh;
  }

  for (const tier of DIFFICULTY_TIERS) {
    const entry = parsed[tier];
    if (isRecord(entry)) {
      const sanitized: TierStats = {
        wins: toNonNegativeInt(entry.wins),
        losses: toNonNegativeInt(entry.losses),
        draws: toNonNegativeInt(entry.draws),
      };
      fresh[tier] = sanitized;
    }
  }

  return fresh;
}

export function saveStats(stats: StatsByTier): void {
  safeWriteJson(STATS_KEY, stats);
}

export function recordGameStat(
  tier: DifficultyTier,
  outcome: 'win' | 'loss' | 'draw'
): StatsByTier {
  const stats = loadStats();
  const current = stats[tier] ?? { wins: 0, losses: 0, draws: 0 };

  if (outcome === 'win') {
    current.wins += 1;
  } else if (outcome === 'loss') {
    current.losses += 1;
  } else {
    current.draws += 1;
  }

  stats[tier] = current;
  saveStats(stats);
  return stats;
}

export function resetStats(): StatsByTier {
  const fresh = cloneDefaultStats();
  saveStats(fresh);
  return fresh;
}

export function loadSavedGame(): SavedGameState | null {
  const parsed = safeReadJson(SAVED_GAME_KEY);
  if (!isRecord(parsed)) {
    return null;
  }

  if (
    typeof parsed.fen !== 'string' ||
    !parsed.fen.trim() ||
    !Array.isArray(parsed.history) ||
    (parsed.playerColor !== 'w' && parsed.playerColor !== 'b') ||
    typeof parsed.difficulty !== 'string' ||
    !VALID_DIFFICULTY_TIERS.has(parsed.difficulty as DifficultyTier) ||
    !isRecord(parsed.timeControl) ||
    typeof parsed.timeControl.presetId !== 'string' ||
    typeof parsed.timeControl.label !== 'string' ||
    typeof parsed.timeControl.initialMs !== 'number' ||
    typeof parsed.timeControl.incrementMs !== 'number' ||
    typeof parsed.whiteTimeMs !== 'number' ||
    typeof parsed.blackTimeMs !== 'number' ||
    typeof parsed.startedAt !== 'number' ||
    typeof parsed.updatedAt !== 'number'
  ) {
    return null;
  }

  return parsed as unknown as SavedGameState;
}

export function saveGame(state: SavedGameState): void {
  safeWriteJson(SAVED_GAME_KEY, state);
}

export function clearSavedGame(): void {
  safeRemove(SAVED_GAME_KEY);
}
