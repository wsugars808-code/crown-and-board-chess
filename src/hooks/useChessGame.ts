import type {
  DifficultyTier,
  GameResult,
  MoveRecord,
  PieceColor,
  PieceType,
  SavedGameState,
  SideChoice,
  Square,
  StatsByTier,
  TimeControl,
  UserSettings,
} from '../types/chess';
import { TIME_CONTROL_PRESETS } from '../types/chess';
import {
  loadSavedGame,
  loadSettings,
  loadStats,
  recordGameStat,
  resetStats as resetStoredStats,
  saveGame,
  saveSettings,
} from '../utils/storage';
import { playSound, triggerHaptic } from '../utils/sound';
import {
  INITIAL_FEN,
  applyMove,
  evaluateGameResult,
  getCapturedAndMaterial,
  getKingInCheckSquare,
  getLegalMovesForSquare,
  getTurn,
} from '../engine/rules';
import { chessAI } from '../engine/aiClient';

export interface NewGameOptions {
  side: SideChoice;
  difficulty: DifficultyTier;
  timeControl: TimeControl;
}

export interface CapturedAndMaterial {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  whiteAdvantage: number;
  blackAdvantage: number;
}

export interface ChessGameState {
  fen: string;
  history: MoveRecord[];
  playerColor: PieceColor;
  aiColor: PieceColor;
  turn: PieceColor;
  boardOrientation: PieceColor;
  difficulty: DifficultyTier;
  timeControl: TimeControl;
  whiteTimeMs: number;
  blackTimeMs: number;
  result: GameResult | null;
  startedAt: number;
  isTimed: boolean;
  isPlayerTurn: boolean;
  isAIThinking: boolean;
  checkSquare: Square | null;
  lastMove: { from: Square; to: Square } | null;
  hintMove: { from: Square; to: Square } | null;
  isHintLoading: boolean;
  capturedAndMaterial: CapturedAndMaterial;
  canUndo: boolean;
  gameOverDismissed: boolean;
  settings: UserSettings;
  stats: StatsByTier;
}

export type ChessGameListener = (state: ChessGameState) => void;

export interface ChessGameController {
  getState(): ChessGameState;
  subscribe(listener: ChessGameListener): () => void;
  getLegalTargets(
    square: Square
  ): Array<{ to: Square; isCapture: boolean; isPromotion: boolean }>;
  makeMove(
    from: Square,
    to: Square,
    promotion?: 'q' | 'r' | 'b' | 'n'
  ): boolean;
  undo(): void;
  requestHint(): void;
  startNewGame(options: NewGameOptions): void;
  rematch(): void;
  swapAndRematch(): void;
  resign(): void;
  flipBoard(): void;
  updateSettings(patch: Partial<UserSettings>): void;
  resetAllStats(): void;
  dismissGameOver(dismissed: boolean): void;
  setClockPaused(paused: boolean): void;
  destroy(): void;
}

interface InternalCoreState {
  fen: string;
  history: MoveRecord[];
  playerColor: PieceColor;
  boardOrientation: PieceColor;
  difficulty: DifficultyTier;
  timeControl: TimeControl;
  whiteTimeMs: number;
  blackTimeMs: number;
  result: GameResult | null;
  startedAt: number;
  isAIThinking: boolean;
  hintMove: { from: Square; to: Square } | null;
  isHintLoading: boolean;
  gameOverDismissed: boolean;
  settings: UserSettings;
  stats: StatsByTier;
}

function applyThemeAttribute(appTheme: UserSettings['appTheme']): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (appTheme === 'light') {
    root.setAttribute('data-theme', 'light');
  } else if (appTheme === 'dark') {
    root.setAttribute('data-theme', 'dark');
  } else {
    root.removeAttribute('data-theme');
  }
}

function computeSnapshot(core: InternalCoreState): ChessGameState {
  const turn = getTurn(core.fen);
  const aiColor: PieceColor = core.playerColor === 'w' ? 'b' : 'w';
  const lastRecord =
    core.history.length > 0 ? core.history[core.history.length - 1] : null;

  return {
    fen: core.fen,
    history: core.history,
    playerColor: core.playerColor,
    aiColor,
    turn,
    boardOrientation: core.boardOrientation,
    difficulty: core.difficulty,
    timeControl: core.timeControl,
    whiteTimeMs: core.whiteTimeMs,
    blackTimeMs: core.blackTimeMs,
    result: core.result,
    startedAt: core.startedAt,
    isTimed: core.timeControl.initialMs > 0,
    isPlayerTurn: core.result === null && turn === core.playerColor,
    isAIThinking: core.isAIThinking,
    checkSquare: getKingInCheckSquare(core.fen),
    lastMove: lastRecord ? { from: lastRecord.from, to: lastRecord.to } : null,
    hintMove: core.hintMove,
    isHintLoading: core.isHintLoading,
    capturedAndMaterial: getCapturedAndMaterial(core.fen),
    canUndo:
      core.result === null &&
      core.history.some((m) => m.color === core.playerColor),
    gameOverDismissed: core.gameOverDismissed,
    settings: core.settings,
    stats: core.stats,
  };
}

function toSavedGame(core: InternalCoreState): SavedGameState {
  return {
    fen: core.fen,
    history: core.history,
    playerColor: core.playerColor,
    difficulty: core.difficulty,
    timeControl: core.timeControl,
    whiteTimeMs: Math.round(core.whiteTimeMs),
    blackTimeMs: Math.round(core.blackTimeMs),
    result: core.result,
    startedAt: core.startedAt,
    updatedAt: Date.now(),
  };
}

export function createChessGameController(): ChessGameController {
  const settings = loadSettings();
  const stats = loadStats();
  applyThemeAttribute(settings.appTheme);

  const saved = loadSavedGame();
  const restored = Boolean(
    saved &&
      typeof saved.fen === 'string' &&
      saved.fen.trim().length > 0 &&
      Array.isArray(saved.history)
  );

  const defaultTc = TIME_CONTROL_PRESETS[0];
  let core: InternalCoreState =
    restored && saved
      ? {
          fen: saved.fen,
          history: saved.history,
          playerColor: saved.playerColor === 'b' ? 'b' : 'w',
          boardOrientation: saved.playerColor === 'b' ? 'b' : 'w',
          difficulty: saved.difficulty || 'casual',
          timeControl: saved.timeControl || defaultTc,
          whiteTimeMs:
            typeof saved.whiteTimeMs === 'number'
              ? Math.max(0, saved.whiteTimeMs)
              : saved.timeControl?.initialMs ?? 0,
          blackTimeMs:
            typeof saved.blackTimeMs === 'number'
              ? Math.max(0, saved.blackTimeMs)
              : saved.timeControl?.initialMs ?? 0,
          result: saved.result ?? null,
          startedAt: saved.startedAt || Date.now(),
          isAIThinking: false,
          hintMove: null,
          isHintLoading: false,
          gameOverDismissed: false,
          settings,
          stats,
        }
      : {
          fen: INITIAL_FEN,
          history: [],
          playerColor: 'w',
          boardOrientation: 'w',
          difficulty: 'casual',
          timeControl: defaultTc,
          whiteTimeMs: defaultTc.initialMs,
          blackTimeMs: defaultTc.initialMs,
          result: null,
          startedAt: Date.now(),
          isAIThinking: false,
          hintMove: null,
          isHintLoading: false,
          gameOverDismissed: false,
          settings,
          stats,
        };

  let snapshot = computeSnapshot(core);
  const listeners = new Set<ChessGameListener>();

  let destroyed = false;
  let clockPaused = false;
  let aiSession = 0;
  let hintSession = 0;
  let hintPending = false;
  let activeAiKey: string | null = null;
  let resultRecorded = restored && core.result !== null;

  let clockTimerId: ReturnType<typeof setInterval> | null = null;
  let lastTickPerf: number | null = null;
  let lastClockSaveWall = Date.now();

  const notify = () => {
    snapshot = computeSnapshot(core);
    for (const listener of listeners) {
      listener(snapshot);
    }
  };

  const persistNow = () => {
    saveGame(toSavedGame(core));
    lastClockSaveWall = Date.now();
  };

  const recordOutcomeOnce = (result: GameResult) => {
    if (resultRecorded) return;
    resultRecorded = true;
    const outcome =
      result.winner === 'draw'
        ? 'draw'
        : result.winner === core.playerColor
        ? 'win'
        : 'loss';
    core.stats = recordGameStat(core.difficulty, outcome);
  };

  const shouldClockRun = (): boolean => {
    if (destroyed || clockPaused) return false;
    if (core.timeControl.initialMs <= 0) return false;
    if (core.result !== null) return false;
    return core.history.length > 0 || core.playerColor === 'b';
  };

  const stopClockTimer = () => {
    if (clockTimerId !== null) {
      globalThis.clearInterval(clockTimerId);
      clockTimerId = null;
    }
    lastTickPerf = null;
  };

  const syncClockTimer = () => {
    if (!shouldClockRun()) {
      stopClockTimer();
      return;
    }
    if (clockTimerId !== null) return;

    lastTickPerf = performance.now();
    clockTimerId = globalThis.setInterval(() => {
      if (!shouldClockRun()) {
        stopClockTimer();
        return;
      }

      const now = performance.now();
      const prev = lastTickPerf ?? now;
      const delta = Math.max(0, now - prev);
      lastTickPerf = now;

      const activeTurn = getTurn(core.fen);
      if (activeTurn === 'w') {
        core.whiteTimeMs = Math.max(0, core.whiteTimeMs - delta);
      } else {
        core.blackTimeMs = Math.max(0, core.blackTimeMs - delta);
      }

      const timedOut =
        (activeTurn === 'w' && core.whiteTimeMs <= 0) ||
        (activeTurn === 'b' && core.blackTimeMs <= 0);

      if (timedOut) {
        stopClockTimer();
        aiSession += 1;
        hintSession += 1;
        hintPending = false;
        activeAiKey = null;
        chessAI.cancelPending();

        const timeoutResult: GameResult = {
          winner: activeTurn === 'w' ? 'b' : 'w',
          reason: 'timeout',
        };
        core.isAIThinking = false;
        core.hintMove = null;
        core.isHintLoading = false;
        core.result = timeoutResult;
        core.gameOverDismissed = false;

        recordOutcomeOnce(timeoutResult);
        playSound(
          timeoutResult.winner === core.playerColor ? 'game_win' : 'game_loss',
          core.settings.soundEnabled
        );
        triggerHaptic('heavy', core.settings.hapticsEnabled);
        persistNow();
        notify();
        return;
      }

      const wallNow = Date.now();
      if (wallNow - lastClockSaveWall >= 1000) {
        persistNow();
      }
      notify();
    }, 100);
  };

  const scheduleAITurnIfNeeded = () => {
    if (destroyed || core.result !== null) {
      core.isAIThinking = false;
      activeAiKey = null;
      return;
    }

    const currentTurn = getTurn(core.fen);
    const aiColor: PieceColor = core.playerColor === 'w' ? 'b' : 'w';
    if (currentTurn !== aiColor) {
      core.isAIThinking = false;
      activeAiKey = null;
      return;
    }

    const key = `${aiSession}:${core.fen}:${core.difficulty}`;
    if (activeAiKey === key) return;

    const sessionId = ++aiSession;
    const reqKey = `${sessionId}:${core.fen}:${core.difficulty}`;
    activeAiKey = reqKey;
    const fenAtRequest = core.fen;
    core.isAIThinking = true;
    notify();

    chessAI
      .requestBestMove(fenAtRequest, core.difficulty, 400)
      .then((response) => {
        if (
          destroyed ||
          sessionId !== aiSession ||
          core.fen !== fenAtRequest ||
          core.result !== null
        ) {
          return;
        }
        activeAiKey = null;
        core.isAIThinking = false;
        executeMove(response.from, response.to, response.promotion, aiColor);
      })
      .catch(() => {
        if (destroyed || sessionId !== aiSession) return;
        activeAiKey = null;
        core.isAIThinking = false;
        notify();
      });
  };

  const executeMove = (
    from: Square,
    to: Square,
    promotion: 'q' | 'r' | 'b' | 'n' | undefined,
    expectedColor: PieceColor
  ): boolean => {
    if (destroyed || core.result !== null) return false;
    if (getTurn(core.fen) !== expectedColor) return false;

    const applied = applyMove(core.fen, from, to, promotion);
    if (!applied.valid || !applied.record || !applied.nextFen) {
      if (expectedColor === core.playerColor) {
        playSound('illegal', core.settings.soundEnabled);
      }
      return false;
    }

    // Cancel any in-flight hint search immediately
    if (hintPending) {
      hintPending = false;
      hintSession += 1;
      chessAI.cancelPending();
    }

    // Flush active clock delta and apply increment
    const now = performance.now();
    const timed = core.timeControl.initialMs > 0;
    const wasClockActive =
      timed &&
      !clockPaused &&
      (core.history.length > 0 || core.playerColor === 'b');

    if (timed) {
      if (wasClockActive && lastTickPerf !== null) {
        const delta = Math.max(0, now - lastTickPerf);
        if (expectedColor === 'w') {
          core.whiteTimeMs = Math.max(0, core.whiteTimeMs - delta);
        } else {
          core.blackTimeMs = Math.max(0, core.blackTimeMs - delta);
        }
      }
      if (expectedColor === 'w') {
        core.whiteTimeMs += core.timeControl.incrementMs;
      } else {
        core.blackTimeMs += core.timeControl.incrementMs;
      }
      lastTickPerf = now;
    }

    const nextHistory = [...core.history, applied.record];
    const historyFens = nextHistory.map((m) => m.fenBefore);
    const nextResult = evaluateGameResult(applied.nextFen, historyFens);
    const inCheck = getKingInCheckSquare(applied.nextFen) !== null;

    core.fen = applied.nextFen;
    core.history = nextHistory;
    core.result = nextResult;
    core.hintMove = null;
    core.isHintLoading = false;
    hintSession += 1;

    if (nextResult) {
      core.gameOverDismissed = false;
      core.isAIThinking = false;
      activeAiKey = null;
      stopClockTimer();
      recordOutcomeOnce(nextResult);
    }

    // Audio & haptic feedback
    const { soundEnabled, hapticsEnabled } = core.settings;
    if (nextResult) {
      if (nextResult.winner === 'draw') {
        playSound('game_draw', soundEnabled);
        triggerHaptic('medium', hapticsEnabled);
      } else if (nextResult.winner === core.playerColor) {
        playSound('game_win', soundEnabled);
        triggerHaptic('heavy', hapticsEnabled);
      } else {
        playSound('game_loss', soundEnabled);
        triggerHaptic('heavy', hapticsEnabled);
      }
    } else if (inCheck) {
      playSound('check', soundEnabled);
      triggerHaptic('medium', hapticsEnabled);
    } else if (
      applied.record.promotion ||
      applied.record.flags.includes('p')
    ) {
      playSound('promote', soundEnabled);
      triggerHaptic('medium', hapticsEnabled);
    } else if (
      applied.record.flags.includes('k') ||
      applied.record.flags.includes('q')
    ) {
      playSound('castle', soundEnabled);
      triggerHaptic('light', hapticsEnabled);
    } else if (
      applied.record.captured ||
      applied.record.flags.includes('c') ||
      applied.record.flags.includes('e')
    ) {
      playSound('capture', soundEnabled);
      triggerHaptic('medium', hapticsEnabled);
    } else {
      playSound('move', soundEnabled);
      triggerHaptic('light', hapticsEnabled);
    }

    persistNow();
    notify();
    syncClockTimer();
    scheduleAITurnIfNeeded();
    return true;
  };

  // Persist clocks on page hide / unload
  const handleBeforeUnload = () => {
    persistNow();
  };
  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      persistNow();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  // Persist initial state and kick off clock / AI if needed (e.g. restored AI turn)
  persistNow();
  syncClockTimer();
  // Defer initial AI turn slightly so initial mount renders cleanly before async AI work
  queueMicrotask(() => {
    if (!destroyed) {
      scheduleAITurnIfNeeded();
    }
  });

  const controller: ChessGameController = {
    getState() {
      return snapshot;
    },

    subscribe(listener: ChessGameListener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    getLegalTargets(square: Square) {
      if (core.result !== null) return [];
      if (getTurn(core.fen) !== core.playerColor) return [];
      return getLegalMovesForSquare(core.fen, square);
    },

    makeMove(from, to, promotion) {
      return executeMove(from, to, promotion, core.playerColor);
    },

    undo() {
      if (core.result !== null) return;
      if (!core.history.some((m) => m.color === core.playerColor)) return;

      aiSession += 1;
      hintSession += 1;
      hintPending = false;
      activeAiKey = null;
      chessAI.cancelPending();

      const lastRecord = core.history[core.history.length - 1];
      const pliesToPop = lastRecord.color === core.playerColor ? 1 : 2;
      const nextHistory = core.history.slice(
        0,
        Math.max(0, core.history.length - pliesToPop)
      );
      const nextFen =
        nextHistory.length === 0
          ? INITIAL_FEN
          : nextHistory[nextHistory.length - 1].fenAfter;

      core.fen = nextFen;
      core.history = nextHistory;
      core.isAIThinking = false;
      core.hintMove = null;
      core.isHintLoading = false;
      lastTickPerf = performance.now();

      triggerHaptic('light', core.settings.hapticsEnabled);
      persistNow();
      notify();
      syncClockTimer();
    },

    requestHint() {
      if (core.result !== null) return;
      if (getTurn(core.fen) !== core.playerColor) return;
      if (hintPending) return;

      const reqSession = ++hintSession;
      const fenAtRequest = core.fen;
      hintPending = true;
      core.isHintLoading = true;
      notify();

      chessAI
        .requestHint(fenAtRequest)
        .then((response) => {
          if (reqSession === hintSession) {
            hintPending = false;
          }
          if (
            destroyed ||
            reqSession !== hintSession ||
            core.fen !== fenAtRequest ||
            core.result !== null
          ) {
            return;
          }
          core.hintMove = { from: response.from, to: response.to };
          core.isHintLoading = false;
          triggerHaptic('light', core.settings.hapticsEnabled);
          notify();
        })
        .catch(() => {
          if (destroyed || reqSession !== hintSession) return;
          hintPending = false;
          core.isHintLoading = false;
          notify();
        });
    },

    startNewGame(options: NewGameOptions) {
      aiSession += 1;
      hintSession += 1;
      hintPending = false;
      activeAiKey = null;
      chessAI.cancelPending();
      stopClockTimer();
      resultRecorded = false;

      const resolvedColor: PieceColor =
        options.side === 'random'
          ? Math.random() < 0.5
            ? 'w'
            : 'b'
          : options.side;

      core = {
        ...core,
        fen: INITIAL_FEN,
        history: [],
        playerColor: resolvedColor,
        boardOrientation: resolvedColor,
        difficulty: options.difficulty,
        timeControl: options.timeControl,
        whiteTimeMs: options.timeControl.initialMs,
        blackTimeMs: options.timeControl.initialMs,
        result: null,
        startedAt: Date.now(),
        isAIThinking: false,
        hintMove: null,
        isHintLoading: false,
        gameOverDismissed: false,
      };

      triggerHaptic('light', core.settings.hapticsEnabled);
      persistNow();
      notify();
      syncClockTimer();
      scheduleAITurnIfNeeded();
    },

    rematch() {
      controller.startNewGame({
        side: core.playerColor,
        difficulty: core.difficulty,
        timeControl: core.timeControl,
      });
    },

    swapAndRematch() {
      controller.startNewGame({
        side: core.playerColor === 'w' ? 'b' : 'w',
        difficulty: core.difficulty,
        timeControl: core.timeControl,
      });
    },

    resign() {
      if (core.result !== null) return;

      aiSession += 1;
      hintSession += 1;
      hintPending = false;
      activeAiKey = null;
      chessAI.cancelPending();
      stopClockTimer();

      const opponentColor: PieceColor = core.playerColor === 'w' ? 'b' : 'w';
      const resignResult: GameResult = {
        winner: opponentColor,
        reason: 'resignation',
      };

      core.isAIThinking = false;
      core.hintMove = null;
      core.isHintLoading = false;
      core.result = resignResult;
      core.gameOverDismissed = false;

      recordOutcomeOnce(resignResult);
      playSound('game_loss', core.settings.soundEnabled);
      triggerHaptic('heavy', core.settings.hapticsEnabled);
      persistNow();
      notify();
    },

    flipBoard() {
      core.boardOrientation = core.boardOrientation === 'w' ? 'b' : 'w';
      triggerHaptic('light', core.settings.hapticsEnabled);
      notify();
    },

    updateSettings(patch: Partial<UserSettings>) {
      core.settings = { ...core.settings, ...patch };
      applyThemeAttribute(core.settings.appTheme);
      saveSettings(core.settings);
      notify();
    },

    resetAllStats() {
      core.stats = resetStoredStats();
      notify();
    },

    dismissGameOver(dismissed: boolean) {
      if (core.gameOverDismissed === dismissed) return;
      core.gameOverDismissed = dismissed;
      notify();
    },

    setClockPaused(paused: boolean) {
      if (clockPaused === paused) return;
      if (paused && lastTickPerf !== null && shouldClockRun()) {
        // Flush elapsed time right before pausing
        const delta = Math.max(0, performance.now() - lastTickPerf);
        const activeTurn = getTurn(core.fen);
        if (activeTurn === 'w') {
          core.whiteTimeMs = Math.max(0, core.whiteTimeMs - delta);
        } else {
          core.blackTimeMs = Math.max(0, core.blackTimeMs - delta);
        }
      }
      clockPaused = paused;
      syncClockTimer();
    },

    destroy() {
      destroyed = true;
      stopClockTimer();
      aiSession += 1;
      hintSession += 1;
      hintPending = false;
      activeAiKey = null;
      chessAI.cancelPending();
      listeners.clear();
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', handleBeforeUnload);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    },
  };

  return controller;
}
