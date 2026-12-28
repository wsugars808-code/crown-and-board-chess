import type {
  DifficultyTier,
  PieceColor,
  SideChoice,
  TimeControl,
  TimeControlPresetId,
} from '../types/chess';
import { DIFFICULTY_CONFIGS, TIME_CONTROL_PRESETS } from '../types/chess';
import type { NewGameOptions } from '../hooks/useChessGame';

export interface NewGameModalProps {
  currentSide: PieceColor;
  currentDifficulty: DifficultyTier;
  currentTimeControl: TimeControl;
  onStart: (options: NewGameOptions) => void;
  onClose: () => void;
}

export interface ModalHandle {
  element: HTMLElement;
  destroy(): void;
}

const ICON_CLOSE = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
const ICON_SHUFFLE = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/></svg>`;
const ICON_PLAY = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>`;

const TIME_CHIP_META: Record<
  Exclude<TimeControlPresetId, 'custom'>,
  { primary: string; sub: string }
> = {
  untimed: { primary: '∞', sub: 'Untimed' },
  bullet_1_0: { primary: '1+0', sub: 'Bullet' },
  bullet_2_1: { primary: '2+1', sub: 'Bullet' },
  blitz_3_2: { primary: '3+2', sub: 'Blitz' },
  blitz_5_0: { primary: '5+0', sub: 'Blitz' },
  rapid_10_0: { primary: '10+0', sub: 'Rapid' },
  rapid_15_10: { primary: '15+10', sub: 'Rapid' },
};

export function createNewGameModal(props: NewGameModalProps): ModalHandle {
  let selectedSide: SideChoice = props.currentSide;
  let selectedDifficulty: DifficultyTier = props.currentDifficulty;
  let selectedPresetId: TimeControlPresetId = props.currentTimeControl.presetId;
  let customMinutes =
    props.currentTimeControl.presetId === 'custom'
      ? Math.max(1, Math.round(props.currentTimeControl.initialMs / 60_000))
      : 10;
  let customIncrement =
    props.currentTimeControl.presetId === 'custom'
      ? Math.max(0, Math.round(props.currentTimeControl.incrementMs / 1000))
      : 5;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'new-game-title');

  const form = document.createElement('form');
  form.className = 'modal-dialog';

  // Header
  const header = document.createElement('div');
  header.className = 'modal-header';
  const title = document.createElement('h2');
  title.id = 'new-game-title';
  title.className = 'modal-title';
  title.textContent = 'New Game';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'icon-btn';
  closeBtn.setAttribute('aria-label', 'Close new game modal');
  closeBtn.innerHTML = ICON_CLOSE;
  closeBtn.addEventListener('click', props.onClose);

  header.append(title, closeBtn);

  // Body
  const body = document.createElement('div');
  body.className = 'modal-body';

  // 1. Side Picker
  const sideGroup = document.createElement('div');
  sideGroup.className = 'field-group';
  const sideLabel = document.createElement('span');
  sideLabel.className = 'field-label';
  sideLabel.textContent = 'Play As';

  const sideControl = document.createElement('div');
  sideControl.className = 'segmented-control';
  sideControl.setAttribute('role', 'radiogroup');
  sideControl.setAttribute('aria-label', 'Choose side');

  const sideOptions: Array<{
    id: string;
    value: SideChoice;
    html: string;
  }> = [
    {
      id: 'side-white',
      value: 'w',
      html: '<span aria-hidden="true">♔</span><span>White</span>',
    },
    {
      id: 'side-random',
      value: 'random',
      html: `${ICON_SHUFFLE}<span>Random</span>`,
    },
    {
      id: 'side-black',
      value: 'b',
      html: '<span aria-hidden="true">♚</span><span>Black</span>',
    },
  ];

  const sideButtons = new Map<SideChoice, HTMLButtonElement>();
  for (const opt of sideOptions) {
    const btn = document.createElement('button');
    btn.id = opt.id;
    btn.type = 'button';
    btn.setAttribute('role', 'radio');
    btn.innerHTML = opt.html;
    btn.addEventListener('click', () => {
      selectedSide = opt.value;
      syncSelections();
    });
    sideButtons.set(opt.value, btn);
    sideControl.appendChild(btn);
  }
  sideGroup.append(sideLabel, sideControl);

  // 2. AI Strength Tiers
  const tierGroup = document.createElement('div');
  tierGroup.className = 'field-group';
  const tierLabel = document.createElement('span');
  tierLabel.className = 'field-label';
  tierLabel.textContent = 'AI Strength';

  const tierList = document.createElement('div');
  tierList.className = 'tier-list';
  tierList.setAttribute('role', 'radiogroup');
  tierList.setAttribute('aria-label', 'AI difficulty');

  const tierButtons = new Map<DifficultyTier, HTMLButtonElement>();
  for (const tier of DIFFICULTY_CONFIGS) {
    const btn = document.createElement('button');
    btn.id = `tier-${tier.id}`;
    btn.type = 'button';
    btn.setAttribute('role', 'radio');

    const main = document.createElement('span');
    main.className = 'tier-option__main';
    const titleSpan = document.createElement('span');
    titleSpan.className = 'tier-option__title';
    titleSpan.textContent = tier.label;
    const descSpan = document.createElement('span');
    descSpan.className = 'tier-option__desc';
    descSpan.textContent = tier.description;
    main.append(titleSpan, descSpan);

    const eloSpan = document.createElement('span');
    eloSpan.className = 'tier-elo-pill';
    eloSpan.textContent = `~${tier.elo}`;

    btn.append(main, eloSpan);
    btn.addEventListener('click', () => {
      selectedDifficulty = tier.id;
      syncSelections();
    });
    tierButtons.set(tier.id, btn);
    tierList.appendChild(btn);
  }
  tierGroup.append(tierLabel, tierList);

  // 3. Time Control Grid
  const tcGroup = document.createElement('div');
  tcGroup.className = 'field-group';
  const tcLabel = document.createElement('span');
  tcLabel.className = 'field-label';
  tcLabel.textContent = 'Time Control';

  const tcGrid = document.createElement('div');
  tcGrid.className = 'time-grid';
  tcGrid.setAttribute('role', 'radiogroup');
  tcGrid.setAttribute('aria-label', 'Time control');

  const tcButtons = new Map<TimeControlPresetId, HTMLButtonElement>();
  for (const preset of TIME_CONTROL_PRESETS) {
    const meta =
      TIME_CHIP_META[
        preset.presetId as Exclude<TimeControlPresetId, 'custom'>
      ];
    const btn = document.createElement('button');
    btn.id = `tc-${preset.presetId}`;
    btn.type = 'button';
    btn.setAttribute('role', 'radio');
    btn.innerHTML = `<span class="time-chip__primary">${meta.primary}</span><span class="time-chip__sub">${meta.sub}</span>`;
    btn.addEventListener('click', () => {
      selectedPresetId = preset.presetId;
      syncSelections();
    });
    tcButtons.set(preset.presetId, btn);
    tcGrid.appendChild(btn);
  }

  const customTcBtn = document.createElement('button');
  customTcBtn.id = 'tc-custom';
  customTcBtn.type = 'button';
  customTcBtn.setAttribute('role', 'radio');
  customTcBtn.innerHTML = `<span class="time-chip__primary">Custom</span><span class="time-chip__sub">Min + Inc</span>`;
  customTcBtn.addEventListener('click', () => {
    selectedPresetId = 'custom';
    syncSelections();
  });
  tcButtons.set('custom', customTcBtn);
  tcGrid.appendChild(customTcBtn);

  // Custom time inputs
  const customRow = document.createElement('div');
  customRow.className = 'custom-time-row';

  const minField = document.createElement('div');
  minField.className = 'number-field';
  const minLabel = document.createElement('label');
  minLabel.htmlFor = 'custom-minutes';
  minLabel.textContent = 'Minutes per side';
  const minInput = document.createElement('input');
  minInput.id = 'custom-minutes';
  minInput.type = 'number';
  minInput.min = '1';
  minInput.max = '180';
  minInput.value = String(customMinutes);
  minInput.addEventListener('input', () => {
    customMinutes = Number(minInput.value);
  });
  minField.append(minLabel, minInput);

  const incField = document.createElement('div');
  incField.className = 'number-field';
  const incLabel = document.createElement('label');
  incLabel.htmlFor = 'custom-increment';
  incLabel.textContent = 'Increment (sec)';
  const incInput = document.createElement('input');
  incInput.id = 'custom-increment';
  incInput.type = 'number';
  incInput.min = '0';
  incInput.max = '60';
  incInput.value = String(customIncrement);
  incInput.addEventListener('input', () => {
    customIncrement = Number(incInput.value);
  });
  incField.append(incLabel, incInput);

  customRow.append(minField, incField);
  tcGroup.append(tcLabel, tcGrid, customRow);

  body.append(sideGroup, tierGroup, tcGroup);

  // Footer
  const footer = document.createElement('div');
  footer.className = 'modal-footer';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn btn--secondary';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.addEventListener('click', props.onClose);

  const startBtn = document.createElement('button');
  startBtn.id = 'btn-start-game';
  startBtn.type = 'submit';
  startBtn.className = 'btn btn--primary';
  startBtn.innerHTML = `${ICON_PLAY}<span>Start Game</span>`;

  footer.append(cancelBtn, startBtn);
  form.append(header, body, footer);
  backdrop.appendChild(form);

  const syncSelections = () => {
    for (const [val, btn] of sideButtons) {
      const active = selectedSide === val;
      btn.setAttribute('aria-checked', String(active));
      btn.className = active
        ? 'segment-btn segment-btn--active'
        : 'segment-btn';
    }
    for (const [val, btn] of tierButtons) {
      const active = selectedDifficulty === val;
      btn.setAttribute('aria-checked', String(active));
      btn.className = active
        ? 'tier-option tier-option--active'
        : 'tier-option';
    }
    for (const [val, btn] of tcButtons) {
      const active = selectedPresetId === val;
      btn.setAttribute('aria-checked', String(active));
      btn.className = active ? 'time-chip time-chip--active' : 'time-chip';
    }
    customRow.style.display = selectedPresetId === 'custom' ? 'grid' : 'none';
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) props.onClose();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let timeControl: TimeControl;
    if (selectedPresetId === 'custom') {
      const clampedMin = Math.min(180, Math.max(1, Number(customMinutes) || 1));
      const clampedInc = Math.min(
        60,
        Math.max(0, Number(customIncrement) || 0)
      );
      timeControl = {
        presetId: 'custom',
        label: `${clampedMin} + ${clampedInc} Custom`,
        initialMs: clampedMin * 60_000,
        incrementMs: clampedInc * 1000,
      };
    } else {
      timeControl =
        TIME_CONTROL_PRESETS.find((t) => t.presetId === selectedPresetId) ??
        TIME_CONTROL_PRESETS[0];
    }

    props.onStart({
      side: selectedSide,
      difficulty: selectedDifficulty,
      timeControl,
    });
    props.onClose();
  });

  syncSelections();

  return {
    element: backdrop,
    destroy() {
      backdrop.remove();
    },
  };
}
