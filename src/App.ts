import type { PieceColor } from './types/chess';
import { DIFFICULTY_CONFIGS } from './types/chess';
import {
  createChessGameController,
  type ChessGameState,
} from './hooks/useChessGame';
import { createChessBoard, type ChessBoardProps } from './components/ChessBoard';
import { createPlayerBar, type PlayerBarProps } from './components/PlayerBar';
import { createActionBar } from './components/ActionBar';
import { createNewGameModal, type ModalHandle } from './components/NewGameModal';
import {
  createSettingsModal,
  type SettingsModalHandle,
} from './components/SettingsModal';
import {
  createStatsModal,
  type StatsModalHandle,
} from './components/StatsModal';
import {
  createGameOverModal,
  type GameOverModalHandle,
} from './components/GameOverModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type ActiveModal = 'none' | 'newGame' | 'settings' | 'stats';

const ICON_CROWN = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/></svg>`;
const ICON_DOWNLOAD = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>`;
const ICON_VOL_ON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg>`;
const ICON_VOL_OFF = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>`;
const ICON_STATS = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>`;
const ICON_SETTINGS = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>`;
const ICON_TROPHY_SM = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`;

function getPlayerProps(
  state: ChessGameState,
  color: PieceColor
): PlayerBarProps {
  const diffConfig =
    DIFFICULTY_CONFIGS.find((t) => t.id === state.difficulty) ??
    DIFFICULTY_CONFIGS[1];
  const isHuman = color === state.playerColor;
  const isWhite = color === 'w';

  return {
    name: isHuman ? 'You' : `${diffConfig.label} AI`,
    color,
    isAI: !isHuman,
    elo: isHuman ? undefined : diffConfig.elo,
    isActiveTurn: state.result === null && state.turn === color,
    isThinking: !isHuman && state.isAIThinking,
    capturedPieces: isWhite
      ? state.capturedAndMaterial.capturedByWhite
      : state.capturedAndMaterial.capturedByBlack,
    materialAdvantage: isWhite
      ? state.capturedAndMaterial.whiteAdvantage
      : state.capturedAndMaterial.blackAdvantage,
    pieceSet: state.settings.pieceSet,
    showClock: state.isTimed,
    timeMs: isWhite ? state.whiteTimeMs : state.blackTimeMs,
  };
}

function getStatusCopy(state: ChessGameState) {
  const diffConfig =
    DIFFICULTY_CONFIGS.find((t) => t.id === state.difficulty) ??
    DIFFICULTY_CONFIGS[1];

  if (state.result) {
    if (state.result.winner === 'draw') {
      return {
        tag: 'Game Over',
        dotClass: 'status-pill__dot--over',
        headline: 'Draw',
        sub: 'Position concluded in a draw.',
      };
    }
    const won = state.result.winner === state.playerColor;
    return {
      tag: 'Game Over',
      dotClass: 'status-pill__dot--over',
      headline: won ? 'You Win' : `${diffConfig.label} AI Wins`,
      sub: won
        ? 'Well played! Start a rematch or inspect the final position.'
        : 'Inspect the board or jump straight into a rematch.',
    };
  }

  if (state.isAIThinking) {
    return {
      tag: `${diffConfig.label} AI`,
      dotClass: '',
      headline: 'Thinking…',
      sub: `Playing as ${state.aiColor === 'w' ? 'White' : 'Black'} (~${
        diffConfig.elo
      } Elo).`,
    };
  }

  if (state.checkSquare) {
    return {
      tag: 'Check',
      dotClass: 'status-pill__dot--check',
      headline: 'Your King is in Check',
      sub: 'Respond to the threat to continue.',
    };
  }

  return {
    tag: 'In Play',
    dotClass: '',
    headline: state.isPlayerTurn ? 'Your Turn' : 'Opponent’s Turn',
    sub:
      state.history.length === 0 && state.playerColor === 'w'
        ? 'Tap or drag any White piece to make the opening move.'
        : `Playing ${state.playerColor === 'w' ? 'White' : 'Black'} vs ${
            diffConfig.label
          } AI.`,
  };
}

export function mountApp(root: HTMLElement): () => void {
  root.innerHTML = '';

  const controller = createChessGameController();
  const initial = controller.getState();

  let activeModal: ActiveModal = 'none';
  let installPrompt: BeforeInstallPromptEvent | null = null;
  let modalHandle:
    | ModalHandle
    | SettingsModalHandle
    | StatsModalHandle
    | null = null;
  let gameOverHandle: GameOverModalHandle | null = null;
  let lastGameOverKey = '';

  // Shell DOM
  const shell = document.createElement('div');
  shell.className = 'app-shell';

  const main = document.createElement('main');
  main.className = 'app-layout';

  // Header
  const header = document.createElement('header');
  header.className = 'app-header';

  const brand = document.createElement('div');
  brand.className = 'brand-lockup';
  brand.innerHTML = `<span class="brand-emblem" aria-hidden="true">${ICON_CROWN}</span><h1 class="brand-title">Crown &amp; Board</h1>`;

  const headerActions = document.createElement('div');
  headerActions.className = 'header-actions';

  const headerInstallBtn = document.createElement('button');
  headerInstallBtn.id = 'btn-header-install';
  headerInstallBtn.type = 'button';
  headerInstallBtn.className = 'icon-btn icon-btn--accent';
  headerInstallBtn.setAttribute('aria-label', 'Install app');
  headerInstallBtn.title = 'Install Crown & Board';
  headerInstallBtn.innerHTML = ICON_DOWNLOAD;
  headerInstallBtn.style.display = 'none';

  const muteBtn = document.createElement('button');
  muteBtn.id = 'btn-mute';
  muteBtn.type = 'button';
  muteBtn.className = 'icon-btn';

  const statsBtn = document.createElement('button');
  statsBtn.id = 'btn-stats';
  statsBtn.type = 'button';
  statsBtn.className = 'icon-btn';
  statsBtn.setAttribute('aria-label', 'View statistics');
  statsBtn.title = 'Statistics';
  statsBtn.innerHTML = ICON_STATS;

  const settingsBtn = document.createElement('button');
  settingsBtn.id = 'btn-settings';
  settingsBtn.type = 'button';
  settingsBtn.className = 'icon-btn';
  settingsBtn.setAttribute('aria-label', 'Open settings');
  settingsBtn.title = 'Settings';
  settingsBtn.innerHTML = ICON_SETTINGS;

  headerActions.append(headerInstallBtn, muteBtn, statsBtn, settingsBtn);
  header.append(brand, headerActions);

  // Top Player Bar
  const topPlayerArea = document.createElement('section');
  topPlayerArea.className = 'top-player-area';
  topPlayerArea.setAttribute('aria-label', 'Top player');
  const topColorInit: PieceColor = initial.boardOrientation === 'w' ? 'b' : 'w';
  const topPlayerBar = createPlayerBar(getPlayerProps(initial, topColorInit));
  topPlayerArea.appendChild(topPlayerBar.element);

  // Chessboard Stage
  const boardArea = document.createElement('section');
  boardArea.className = 'board-area';
  boardArea.setAttribute('aria-label', 'Chessboard');

  const boardFrame = document.createElement('div');
  boardFrame.className = 'board-frame';

  const makeBoardProps = (state: ChessGameState): ChessBoardProps => ({
    fen: state.fen,
    orientation: state.boardOrientation,
    boardTheme: state.settings.boardTheme,
    pieceSet: state.settings.pieceSet,
    showCoordinates: state.settings.showCoordinates,
    interactive: state.isPlayerTurn,
    autoQueen: state.settings.autoQueen,
    lastMove: state.lastMove,
    hintMove: state.hintMove,
    checkSquare: state.checkSquare,
    getLegalTargets: (sq) => controller.getLegalTargets(sq),
    onMove: (from, to, promo) => {
      controller.makeMove(from, to, promo);
    },
  });

  const boardHandle = createChessBoard(boardFrame, makeBoardProps(initial));

  const mobileGameOverPill = document.createElement('button');
  mobileGameOverPill.type = 'button';
  mobileGameOverPill.className = 'mobile-gameover-pill';
  mobileGameOverPill.innerHTML = `${ICON_TROPHY_SM}<span>View Result</span>`;
  mobileGameOverPill.style.display = 'none';
  mobileGameOverPill.addEventListener('click', () =>
    controller.dismissGameOver(false)
  );

  boardArea.append(boardFrame, mobileGameOverPill);

  // Desktop Calm Status Card
  const statusArea = document.createElement('section');
  statusArea.className = 'status-area';
  statusArea.setAttribute('aria-label', 'Game status');

  const statusCard = document.createElement('div');
  statusCard.className = 'status-card';

  const statusTop = document.createElement('div');
  statusTop.className = 'status-card__top';

  const statusPill = document.createElement('span');
  statusPill.className = 'status-pill';
  const statusDot = document.createElement('span');
  statusDot.className = 'status-pill__dot';
  statusDot.setAttribute('aria-hidden', 'true');
  const statusTag = document.createElement('span');
  statusPill.append(statusDot, statusTag);

  const statusTimeBadge = document.createElement('span');
  statusTimeBadge.className = 'status-time-badge';
  statusTop.append(statusPill, statusTimeBadge);

  const statusHeadline = document.createElement('h2');
  statusHeadline.className = 'status-card__headline';

  const statusSub = document.createElement('p');
  statusSub.className = 'status-card__sub';

  const statusCta = document.createElement('button');
  statusCta.type = 'button';
  statusCta.className = 'status-card__cta';
  statusCta.textContent = 'View Result & Rematch';
  statusCta.style.display = 'none';
  statusCta.addEventListener('click', () => controller.dismissGameOver(false));

  statusCard.append(statusTop, statusHeadline, statusSub, statusCta);
  statusArea.appendChild(statusCard);

  // Bottom Player Bar
  const bottomPlayerArea = document.createElement('section');
  bottomPlayerArea.className = 'bottom-player-area';
  bottomPlayerArea.setAttribute('aria-label', 'Bottom player');
  const bottomPlayerBar = createPlayerBar(
    getPlayerProps(initial, initial.boardOrientation)
  );
  bottomPlayerArea.appendChild(bottomPlayerBar.element);

  // Action Bar
  const actionsArea = document.createElement('section');
  actionsArea.className = 'actions-area';
  actionsArea.setAttribute('aria-label', 'Actions');
  const actionBar = createActionBar(
    {
      canUndo: initial.canUndo,
      canHint: initial.isPlayerTurn,
      isHintActive: initial.hintMove !== null,
      isHintLoading: initial.isHintLoading,
      canResign: initial.result === null,
    },
    {
      onUndo: () => controller.undo(),
      onHint: () => controller.requestHint(),
      onFlip: () => controller.flipBoard(),
      onNewGame: () => openModal('newGame'),
      onResign: () => controller.resign(),
    }
  );
  actionsArea.appendChild(actionBar.element);

  // Modal portal
  const modalLayer = document.createElement('div');

  main.append(
    header,
    topPlayerArea,
    boardArea,
    statusArea,
    bottomPlayerArea,
    actionsArea
  );
  shell.append(main, modalLayer);
  root.appendChild(shell);

  // PWA Install handler
  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      installPrompt = null;
      syncInstallVisibility();
    }
  };

  const syncInstallVisibility = () => {
    const canInstall = installPrompt !== null;
    headerInstallBtn.style.display = canInstall ? 'inline-flex' : 'none';
    if (activeModal === 'settings' && modalHandle && 'update' in modalHandle) {
      (modalHandle as SettingsModalHandle).update(
        controller.getState().settings,
        canInstall
      );
    }
  };

  headerInstallBtn.addEventListener('click', handleInstallApp);

  const onBeforeInstall = (e: Event) => {
    e.preventDefault();
    installPrompt = e as BeforeInstallPromptEvent;
    syncInstallVisibility();
  };
  const onAppInstalled = () => {
    installPrompt = null;
    syncInstallVisibility();
  };
  window.addEventListener('beforeinstallprompt', onBeforeInstall);
  window.addEventListener('appinstalled', onAppInstalled);

  // Modal management
  const closeModal = () => {
    if (modalHandle) {
      modalHandle.destroy();
      modalHandle = null;
    }
    activeModal = 'none';
    controller.setClockPaused(false);
  };

  const openModal = (which: Exclude<ActiveModal, 'none'>) => {
    closeModal();
    activeModal = which;
    const state = controller.getState();

    if (which === 'newGame') {
      controller.setClockPaused(true);
      modalHandle = createNewGameModal({
        currentSide: state.playerColor,
        currentDifficulty: state.difficulty,
        currentTimeControl: state.timeControl,
        onStart: (opts) => controller.startNewGame(opts),
        onClose: closeModal,
      });
    } else if (which === 'settings') {
      modalHandle = createSettingsModal({
        settings: state.settings,
        canInstall: installPrompt !== null,
        onUpdate: (patch) => controller.updateSettings(patch),
        onInstallApp: handleInstallApp,
        onClose: closeModal,
      });
    } else if (which === 'stats') {
      modalHandle = createStatsModal({
        stats: state.stats,
        onReset: () => controller.resetAllStats(),
        onClose: closeModal,
      });
    }

    if (modalHandle) {
      modalLayer.appendChild(modalHandle.element);
    }
  };

  muteBtn.addEventListener('click', () => {
    const current = controller.getState();
    controller.updateSettings({ soundEnabled: !current.settings.soundEnabled });
  });
  statsBtn.addEventListener('click', () => openModal('stats'));
  settingsBtn.addEventListener('click', () => openModal('settings'));

  // Memoize board update signature so 100ms clock ticks never churn ChessBoard
  let lastBoardKey = '';
  let lastSoundEnabled: boolean | null = null;

  const renderState = (state: ChessGameState) => {
    // Sound icon
    if (lastSoundEnabled !== state.settings.soundEnabled) {
      lastSoundEnabled = state.settings.soundEnabled;
      muteBtn.innerHTML = state.settings.soundEnabled
        ? ICON_VOL_ON
        : ICON_VOL_OFF;
      const lbl = state.settings.soundEnabled ? 'Mute sound' : 'Unmute sound';
      muteBtn.setAttribute('aria-label', lbl);
      muteBtn.title = lbl;
    }

    // Player bars
    const topColor: PieceColor = state.boardOrientation === 'w' ? 'b' : 'w';
    const bottomColor: PieceColor = state.boardOrientation;
    topPlayerBar.update(getPlayerProps(state, topColor));
    bottomPlayerBar.update(getPlayerProps(state, bottomColor));

    // ChessBoard (only when non-clock board props change)
    const boardKey = [
      state.fen,
      state.boardOrientation,
      state.settings.boardTheme,
      state.settings.pieceSet,
      state.settings.showCoordinates ? '1' : '0',
      state.isPlayerTurn ? '1' : '0',
      state.settings.autoQueen ? '1' : '0',
      state.lastMove ? `${state.lastMove.from}-${state.lastMove.to}` : '',
      state.hintMove ? `${state.hintMove.from}-${state.hintMove.to}` : '',
      state.checkSquare ?? '',
    ].join('|');

    if (boardKey !== lastBoardKey) {
      lastBoardKey = boardKey;
      boardHandle.update(makeBoardProps(state));
    }

    // ActionBar
    actionBar.update({
      canUndo: state.canUndo,
      canHint: state.isPlayerTurn,
      isHintActive: state.hintMove !== null,
      isHintLoading: state.isHintLoading,
      canResign: state.result === null,
    });

    // Status Card
    const copy = getStatusCopy(state);
    statusDot.className = copy.dotClass
      ? `status-pill__dot ${copy.dotClass}`
      : 'status-pill__dot';
    statusTag.textContent = copy.tag;
    statusTimeBadge.textContent = state.timeControl.label;
    statusHeadline.textContent = copy.headline;
    statusSub.textContent = copy.sub;

    const showDismissedCta = state.result !== null && state.gameOverDismissed;
    statusCta.style.display = showDismissedCta ? 'inline-flex' : 'none';
    mobileGameOverPill.style.display = showDismissedCta
      ? 'inline-flex'
      : 'none';

    // Sync open Settings or Stats modal live
    if (activeModal === 'settings' && modalHandle) {
      (modalHandle as SettingsModalHandle).update(
        state.settings,
        installPrompt !== null
      );
    } else if (activeModal === 'stats' && modalHandle) {
      (modalHandle as StatsModalHandle).update(state.stats);
    }

    // GameOverModal lifecycle
    const shouldShowGameOver =
      state.result !== null && !state.gameOverDismissed;
    const gameOverKey =
      shouldShowGameOver && state.result
        ? `${state.startedAt}:${state.result.winner}:${state.result.reason}:${state.difficulty}:${state.playerColor}`
        : '';

    if (gameOverKey !== lastGameOverKey) {
      lastGameOverKey = gameOverKey;
      if (gameOverHandle) {
        gameOverHandle.destroy();
        gameOverHandle = null;
      }
      if (shouldShowGameOver && state.result) {
        const tierStats = state.stats[state.difficulty] ?? {
          wins: 0,
          draws: 0,
          losses: 0,
        };
        gameOverHandle = createGameOverModal({
          result: state.result,
          playerColor: state.playerColor,
          difficulty: state.difficulty,
          tierStats,
          onRematch: () => controller.rematch(),
          onSwapSides: () => controller.swapAndRematch(),
          onNewGame: () => {
            controller.dismissGameOver(true);
            openModal('newGame');
          },
          onViewBoard: () => controller.dismissGameOver(true),
        });
        modalLayer.appendChild(gameOverHandle.element);
      }
    }
  };

  renderState(initial);
  const unsubscribe = controller.subscribe(renderState);

  // Desktop keyboard shortcuts
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    const state = controller.getState();
    const isGameOverOpen = state.result !== null && !state.gameOverDismissed;

    if (e.key === 'Escape') {
      if (activeModal !== 'none') {
        e.preventDefault();
        closeModal();
      } else if (isGameOverOpen) {
        e.preventDefault();
        controller.dismissGameOver(true);
      }
      return;
    }

    if (activeModal !== 'none' || isGameOverOpen) return;

    const key = e.key.toLowerCase();
    if (key === 'z') {
      e.preventDefault();
      controller.undo();
    } else if (key === 'h') {
      e.preventDefault();
      controller.requestHint();
    } else if (key === 'f') {
      e.preventDefault();
      controller.flipBoard();
    } else if (key === 'n') {
      e.preventDefault();
      openModal('newGame');
    }
  };

  window.addEventListener('keydown', handleKeyDown);

  return () => {
    unsubscribe();
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    window.removeEventListener('appinstalled', onAppInstalled);
    closeModal();
    if (gameOverHandle) {
      gameOverHandle.destroy();
      gameOverHandle = null;
    }
    boardHandle.destroy();
    topPlayerBar.destroy();
    bottomPlayerBar.destroy();
    actionBar.destroy();
    controller.destroy();
    shell.remove();
  };
}
