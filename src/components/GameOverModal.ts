import type {
  DifficultyTier,
  GameEndReason,
  GameResult,
  PieceColor,
  TierStats,
} from '../types/chess';
import { DIFFICULTY_CONFIGS } from '../types/chess';

export interface GameOverModalProps {
  result: GameResult;
  playerColor: PieceColor;
  difficulty: DifficultyTier;
  tierStats: TierStats;
  onRematch: () => void;
  onSwapSides: () => void;
  onNewGame: () => void;
  onViewBoard: () => void;
}

export interface GameOverModalHandle {
  element: HTMLElement;
  destroy(): void;
}

const ICON_TROPHY = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`;
const ICON_HANDSHAKE = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/></svg>`;
const ICON_SHIELD = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>`;
const ICON_REMATCH = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`;
const ICON_SWAP = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/></svg>`;
const ICON_PLUS = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M12 5v14"/></svg>`;
const ICON_EYE = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>`;

function formatReason(reason: GameEndReason): string {
  switch (reason) {
    case 'checkmate':
      return 'by checkmate';
    case 'stalemate':
      return 'by stalemate';
    case 'threefold_repetition':
      return 'by threefold repetition';
    case 'fifty_move_rule':
      return 'by 50-move rule';
    case 'insufficient_material':
      return 'by insufficient material';
    case 'timeout':
      return 'on time';
    case 'resignation':
      return 'by resignation';
  }
}

export function createGameOverModal(
  props: GameOverModalProps
): GameOverModalHandle {
  const isDraw = props.result.winner === 'draw';
  const playerWon = !isDraw && props.result.winner === props.playerColor;
  const tierConfig =
    DIFFICULTY_CONFIGS.find((t) => t.id === props.difficulty) ??
    DIFFICULTY_CONFIGS[1];

  const headline = isDraw ? 'Draw' : playerWon ? 'Victory' : 'Defeat';
  const subtitle = isDraw
    ? `Game drawn ${formatReason(props.result.reason)}.`
    : playerWon
    ? `You defeated ${tierConfig.label} AI ${formatReason(props.result.reason)}.`
    : `${tierConfig.label} AI won ${formatReason(props.result.reason)}.`;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'gameover-title');

  const dialog = document.createElement('div');
  dialog.className = 'modal-dialog modal-dialog--compact';

  const body = document.createElement('div');
  body.className = 'modal-body';

  const hero = document.createElement('div');
  hero.className = 'gameover-hero';

  const badge = document.createElement('div');
  badge.className = `gameover-badge ${
    isDraw
      ? 'gameover-badge--draw'
      : playerWon
      ? 'gameover-badge--win'
      : 'gameover-badge--loss'
  }`;
  badge.setAttribute('aria-hidden', 'true');
  badge.innerHTML = isDraw
    ? ICON_HANDSHAKE
    : playerWon
    ? ICON_TROPHY
    : ICON_SHIELD;

  const title = document.createElement('h2');
  title.id = 'gameover-title';
  title.className = 'gameover-title';
  title.textContent = headline;

  const reason = document.createElement('p');
  reason.className = 'gameover-reason';
  reason.textContent = subtitle;

  const record = document.createElement('div');
  record.className = 'gameover-record';
  record.innerHTML = `<span>vs ${tierConfig.label}</span><strong>${props.tierStats.wins}W · ${props.tierStats.draws}D · ${props.tierStats.losses}L</strong>`;

  hero.append(badge, title, reason, record);

  const actions = document.createElement('div');
  actions.className = 'gameover-actions';

  const rematchBtn = document.createElement('button');
  rematchBtn.id = 'btn-rematch';
  rematchBtn.type = 'button';
  rematchBtn.className = 'btn btn--primary gameover-actions__full';
  rematchBtn.innerHTML = `${ICON_REMATCH}<span>Rematch</span>`;
  rematchBtn.addEventListener('click', props.onRematch);

  const swapBtn = document.createElement('button');
  swapBtn.id = 'btn-swap-sides';
  swapBtn.type = 'button';
  swapBtn.className = 'btn btn--secondary';
  swapBtn.innerHTML = `${ICON_SWAP}<span>Swap Sides</span>`;
  swapBtn.addEventListener('click', props.onSwapSides);

  const newBtn = document.createElement('button');
  newBtn.id = 'btn-gameover-new';
  newBtn.type = 'button';
  newBtn.className = 'btn btn--secondary';
  newBtn.innerHTML = `${ICON_PLUS}<span>New Game</span>`;
  newBtn.addEventListener('click', props.onNewGame);

  const viewBtn = document.createElement('button');
  viewBtn.id = 'btn-view-board';
  viewBtn.type = 'button';
  viewBtn.className = 'btn btn--secondary gameover-actions__full';
  viewBtn.innerHTML = `${ICON_EYE}<span>View Board</span>`;
  viewBtn.addEventListener('click', props.onViewBoard);

  actions.append(rematchBtn, swapBtn, newBtn, viewBtn);
  body.append(hero, actions);
  dialog.appendChild(body);
  backdrop.appendChild(dialog);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) props.onViewBoard();
  });

  return {
    element: backdrop,
    destroy() {
      backdrop.remove();
    },
  };
}
