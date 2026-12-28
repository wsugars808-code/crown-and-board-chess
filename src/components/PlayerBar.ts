import type { PieceColor, PieceSetId, PieceType } from '../types/chess';
import { getPieceSvg } from '../assets/pieces';

export interface PlayerBarProps {
  name: string;
  color: PieceColor;
  isAI: boolean;
  elo?: number;
  isActiveTurn: boolean;
  isThinking?: boolean;
  capturedPieces: PieceType[];
  materialAdvantage: number;
  pieceSet: PieceSetId;
  showClock: boolean;
  timeMs: number;
}

export interface PlayerBarHandle {
  element: HTMLElement;
  update(props: PlayerBarProps): void;
  destroy(): void;
}

const ICON_BOT = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg>`;

const ICON_USER = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;

export function formatClockMs(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 20_000) {
    const totalTenths = Math.floor(clamped / 100);
    const seconds = Math.floor(totalTenths / 10);
    const tenths = totalTenths % 10;
    return `0:${String(seconds).padStart(2, '0')}.${tenths}`;
  }
  const totalSeconds = Math.ceil(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function createPlayerBar(initialProps: PlayerBarProps): PlayerBarHandle {
  const root = document.createElement('div');
  root.className = 'player-bar';

  const left = document.createElement('div');
  left.className = 'player-bar__left';

  const avatar = document.createElement('div');
  avatar.className = 'player-avatar';
  avatar.setAttribute('aria-hidden', 'true');

  const avatarIcon = document.createElement('span');
  avatarIcon.style.display = 'inline-flex';
  const turnDot = document.createElement('span');
  turnDot.className = 'player-avatar__turn-dot';
  avatar.append(avatarIcon, turnDot);

  const info = document.createElement('div');
  info.className = 'player-info';

  const nameRow = document.createElement('div');
  nameRow.className = 'player-name-row';

  const nameEl = document.createElement('span');
  nameEl.className = 'player-name';

  const eloEl = document.createElement('span');
  eloEl.className = 'player-elo';

  const thinkingEl = document.createElement('span');
  thinkingEl.className = 'thinking-badge';
  thinkingEl.setAttribute('role', 'status');
  thinkingEl.setAttribute('aria-live', 'polite');
  thinkingEl.innerHTML =
    '<span>Thinking</span><span class="thinking-dots" aria-hidden="true"><span></span><span></span><span></span></span>';

  nameRow.append(nameEl, eloEl, thinkingEl);

  const capturedStrip = document.createElement('div');
  capturedStrip.className = 'captured-strip';

  info.append(nameRow, capturedStrip);
  left.append(avatar, info);

  const clockEl = document.createElement('div');
  clockEl.className = 'player-clock';

  root.append(left, clockEl);

  let lastAvatarRole: boolean | null = null;
  let lastCapturedKey = '';
  let lastClockText = '';

  const update = (props: PlayerBarProps) => {
    root.className = props.isActiveTurn
      ? 'player-bar player-bar--active'
      : 'player-bar';
    root.dataset.playerColor = props.color;
    root.dataset.playerRole = props.isAI ? 'ai' : 'human';

    avatar.className = `player-avatar player-avatar--${props.color}`;
    if (lastAvatarRole !== props.isAI) {
      lastAvatarRole = props.isAI;
      avatarIcon.innerHTML = props.isAI ? ICON_BOT : ICON_USER;
    }
    turnDot.style.display = props.isActiveTurn ? '' : 'none';

    if (nameEl.textContent !== props.name) {
      nameEl.textContent = props.name;
    }

    if (typeof props.elo === 'number') {
      eloEl.style.display = '';
      const eloText = `~${props.elo}`;
      if (eloEl.textContent !== eloText) {
        eloEl.textContent = eloText;
      }
    } else {
      eloEl.style.display = 'none';
    }

    thinkingEl.style.display = props.isThinking ? 'inline-flex' : 'none';

    const capturedColor: PieceColor = props.color === 'w' ? 'b' : 'w';
    const sideLabel = props.color === 'w' ? 'White' : 'Black';
    const capturedKey = `${props.name}|${sideLabel}|${capturedColor}|${props.pieceSet}|${props.capturedPieces.join(',')}|${props.materialAdvantage}`;

    if (capturedKey !== lastCapturedKey) {
      lastCapturedKey = capturedKey;
      capturedStrip.setAttribute('aria-label', `Captured by ${props.name}`);
      if (props.capturedPieces.length > 0) {
        let html = '';
        for (const pieceType of props.capturedPieces) {
          html += `<span class="captured-piece" aria-hidden="true">${getPieceSvg(
            pieceType,
            capturedColor,
            props.pieceSet
          )}</span>`;
        }
        if (props.materialAdvantage > 0) {
          html += `<span class="material-adv">+${props.materialAdvantage}</span>`;
        }
        capturedStrip.innerHTML = html;
      } else {
        capturedStrip.innerHTML = `<span class="player-subtitle">${sideLabel}</span>`;
      }
    }

    if (props.showClock) {
      clockEl.style.display = '';
      const formatted = formatClockMs(props.timeMs);
      if (formatted !== lastClockText) {
        lastClockText = formatted;
        clockEl.textContent = formatted;
        clockEl.setAttribute('aria-label', `${props.name} clock: ${formatted}`);
      }
      const isLow = props.timeMs > 0 && props.timeMs < 15_000;
      clockEl.className =
        isLow && props.isActiveTurn
          ? 'player-clock player-clock--low'
          : props.isActiveTurn
          ? 'player-clock player-clock--active'
          : 'player-clock';
    } else {
      clockEl.style.display = 'none';
    }
  };

  update(initialProps);

  return {
    element: root,
    update,
    destroy() {
      root.remove();
    },
  };
}
