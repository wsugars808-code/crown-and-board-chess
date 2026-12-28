export interface ActionBarProps {
  canUndo: boolean;
  canHint: boolean;
  isHintActive: boolean;
  isHintLoading: boolean;
  canResign: boolean;
}

export interface ActionBarCallbacks {
  onUndo: () => void;
  onHint: () => void;
  onFlip: () => void;
  onNewGame: () => void;
  onResign: () => void;
}

export interface ActionBarHandle {
  element: HTMLElement;
  update(props: ActionBarProps): void;
  destroy(): void;
}

const ICON_UNDO = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>`;
const ICON_HINT = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>`;
const ICON_FLIP = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/></svg>`;
const ICON_PLUS = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M12 5v14"/></svg>`;
const ICON_FLAG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg>`;

export function createActionBar(
  initialProps: ActionBarProps,
  callbacks: ActionBarCallbacks
): ActionBarHandle {
  const wrapper = document.createElement('div');
  wrapper.className = 'actions-wrapper';

  const toolbar = document.createElement('div');
  toolbar.className = 'action-bar';
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', 'Game controls');

  const undoBtn = document.createElement('button');
  undoBtn.id = 'btn-undo';
  undoBtn.type = 'button';
  undoBtn.className = 'action-btn';
  undoBtn.setAttribute('aria-label', 'Undo move');
  undoBtn.title = 'Undo move (Z)';
  undoBtn.innerHTML = `${ICON_UNDO}<span>Undo</span>`;

  const hintBtn = document.createElement('button');
  hintBtn.id = 'btn-hint';
  hintBtn.type = 'button';
  hintBtn.className = 'action-btn';
  hintBtn.setAttribute('aria-label', 'Show hint');
  hintBtn.title = 'Show hint (H)';
  const hintLabel = document.createElement('span');
  hintLabel.textContent = 'Hint';
  hintBtn.innerHTML = ICON_HINT;
  hintBtn.appendChild(hintLabel);

  const flipBtn = document.createElement('button');
  flipBtn.id = 'btn-flip';
  flipBtn.type = 'button';
  flipBtn.className = 'action-btn';
  flipBtn.setAttribute('aria-label', 'Flip board');
  flipBtn.title = 'Flip board (F)';
  flipBtn.innerHTML = `${ICON_FLIP}<span>Flip</span>`;

  const newGameBtn = document.createElement('button');
  newGameBtn.id = 'btn-new-game';
  newGameBtn.type = 'button';
  newGameBtn.className = 'action-btn action-btn--primary';
  newGameBtn.setAttribute('aria-label', 'New game');
  newGameBtn.title = 'New game (N)';
  newGameBtn.innerHTML = `${ICON_PLUS}<span>New</span>`;

  const resignBtn = document.createElement('button');
  resignBtn.id = 'btn-resign';
  resignBtn.type = 'button';
  resignBtn.className = 'action-btn action-btn--danger';
  resignBtn.setAttribute('aria-label', 'Resign game');
  resignBtn.title = 'Resign';
  const resignLabel = document.createElement('span');
  resignLabel.textContent = 'Resign';
  resignBtn.innerHTML = ICON_FLAG;
  resignBtn.appendChild(resignLabel);

  toolbar.append(undoBtn, hintBtn, flipBtn, newGameBtn, resignBtn);

  const legend = document.createElement('div');
  legend.className = 'shortcuts-legend';
  legend.setAttribute('aria-hidden', 'true');
  legend.innerHTML = `
    <span class="shortcut-item"><kbd class="kbd">Z</kbd> Undo</span>
    <span class="shortcut-item"><kbd class="kbd">H</kbd> Hint</span>
    <span class="shortcut-item"><kbd class="kbd">F</kbd> Flip</span>
    <span class="shortcut-item"><kbd class="kbd">N</kbd> New</span>
  `;

  wrapper.append(toolbar, legend);

  let currentProps = initialProps;
  let confirmResign = false;
  let confirmTimer: number | null = null;

  const clearConfirm = () => {
    if (confirmTimer !== null) {
      window.clearTimeout(confirmTimer);
      confirmTimer = null;
    }
    if (confirmResign) {
      confirmResign = false;
      syncResignVisual();
    }
  };

  const syncResignVisual = () => {
    resignBtn.disabled = !currentProps.canResign;
    resignBtn.className = confirmResign
      ? 'action-btn action-btn--confirm'
      : 'action-btn action-btn--danger';
    resignBtn.setAttribute(
      'aria-label',
      confirmResign ? 'Confirm resign game' : 'Resign game'
    );
    resignBtn.title = confirmResign
      ? 'Click again to confirm resignation'
      : 'Resign';
    resignLabel.textContent = confirmResign ? 'Confirm?' : 'Resign';
  };

  undoBtn.addEventListener('click', () => {
    clearConfirm();
    callbacks.onUndo();
  });

  hintBtn.addEventListener('click', () => {
    clearConfirm();
    callbacks.onHint();
  });

  flipBtn.addEventListener('click', () => {
    clearConfirm();
    callbacks.onFlip();
  });

  newGameBtn.addEventListener('click', () => {
    clearConfirm();
    callbacks.onNewGame();
  });

  resignBtn.addEventListener('click', () => {
    if (!currentProps.canResign) return;
    if (!confirmResign) {
      confirmResign = true;
      syncResignVisual();
      confirmTimer = window.setTimeout(() => {
        confirmTimer = null;
        confirmResign = false;
        syncResignVisual();
      }, 3500);
      return;
    }
    clearConfirm();
    callbacks.onResign();
  });

  const update = (props: ActionBarProps) => {
    currentProps = props;
    undoBtn.disabled = !props.canUndo;
    hintBtn.disabled = !props.canHint || props.isHintLoading;
    hintBtn.className = props.isHintActive
      ? 'action-btn action-btn--hint-active'
      : 'action-btn';
    hintLabel.textContent = props.isHintLoading ? '...' : 'Hint';

    if (!props.canResign && confirmResign) {
      clearConfirm();
    } else {
      syncResignVisual();
    }
  };

  update(initialProps);

  return {
    element: wrapper,
    update,
    destroy() {
      clearConfirm();
      wrapper.remove();
    },
  };
}
