import type {
  AppThemeMode,
  BoardThemeId,
  PieceSetId,
  UserSettings,
} from '../types/chess';
import { getPieceSvg } from '../assets/pieces';

export interface SettingsModalProps {
  settings: UserSettings;
  canInstall: boolean;
  onUpdate: (patch: Partial<UserSettings>) => void;
  onInstallApp: () => void;
  onClose: () => void;
}

export interface SettingsModalHandle {
  element: HTMLElement;
  update(settings: UserSettings, canInstall: boolean): void;
  destroy(): void;
}

const ICON_CLOSE = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
const ICON_DOWNLOAD = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>`;
const ICON_MONITOR = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>`;
const ICON_SUN = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
const ICON_MOON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;

const BOARD_THEME_SWATCHES: Array<{
  id: BoardThemeId;
  label: string;
  light: string;
  dark: string;
}> = [
  { id: 'green', label: 'Green', light: '#eeeed2', dark: '#769656' },
  { id: 'wood', label: 'Wood', light: '#f0d9b5', dark: '#b58863' },
  { id: 'slate', label: 'Slate', light: '#dee3e6', dark: '#6f8ba4' },
  { id: 'charcoal', label: 'Charcoal', light: '#d4d0c8', dark: '#5c6168' },
];

const PIECE_SETS: Array<{ id: PieceSetId; label: string }> = [
  { id: 'staunton', label: 'Classic Staunton' },
  { id: 'minimalist', label: 'Minimalist' },
];

export function createSettingsModal(
  props: SettingsModalProps
): SettingsModalHandle {
  let currentSettings = props.settings;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'settings-title');

  const dialog = document.createElement('div');
  dialog.className = 'modal-dialog';

  // Header
  const header = document.createElement('div');
  header.className = 'modal-header';
  const title = document.createElement('h2');
  title.id = 'settings-title';
  title.className = 'modal-title';
  title.textContent = 'Appearance & Settings';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'icon-btn';
  closeBtn.setAttribute('aria-label', 'Close settings');
  closeBtn.innerHTML = ICON_CLOSE;
  closeBtn.addEventListener('click', props.onClose);
  header.append(title, closeBtn);

  // Body
  const body = document.createElement('div');
  body.className = 'modal-body';

  // Install Banner
  const installCard = document.createElement('div');
  installCard.className = 'install-card';
  installCard.innerHTML = `
    <div class="install-card__text">
      <span class="install-card__title">Install Crown &amp; Board</span>
      <span class="install-card__sub">Play offline anytime from your home screen or desktop.</span>
    </div>
  `;
  const installBtn = document.createElement('button');
  installBtn.id = 'btn-install-app';
  installBtn.type = 'button';
  installBtn.className = 'btn btn--primary';
  installBtn.innerHTML = `${ICON_DOWNLOAD}<span>Install</span>`;
  installBtn.addEventListener('click', props.onInstallApp);
  installCard.appendChild(installBtn);

  // 1. App Theme
  const themeGroup = document.createElement('div');
  themeGroup.className = 'field-group';
  const themeLabel = document.createElement('span');
  themeLabel.className = 'field-label';
  themeLabel.textContent = 'App Theme';

  const themeSeg = document.createElement('div');
  themeSeg.className = 'segmented-control';
  themeSeg.setAttribute('role', 'radiogroup');
  themeSeg.setAttribute('aria-label', 'App theme');

  const themeButtons = new Map<AppThemeMode, HTMLButtonElement>();
  const themeOpts: Array<{ id: string; mode: AppThemeMode; html: string }> = [
    { id: 'theme-system', mode: 'system', html: `${ICON_MONITOR}<span>System</span>` },
    { id: 'theme-light', mode: 'light', html: `${ICON_SUN}<span>Light</span>` },
    { id: 'theme-dark', mode: 'dark', html: `${ICON_MOON}<span>Dark</span>` },
  ];
  for (const opt of themeOpts) {
    const btn = document.createElement('button');
    btn.id = opt.id;
    btn.type = 'button';
    btn.setAttribute('role', 'radio');
    btn.innerHTML = opt.html;
    btn.addEventListener('click', () => props.onUpdate({ appTheme: opt.mode }));
    themeButtons.set(opt.mode, btn);
    themeSeg.appendChild(btn);
  }
  themeGroup.append(themeLabel, themeSeg);

  // 2. Board Theme Swatches
  const boardGroup = document.createElement('div');
  boardGroup.className = 'field-group';
  const boardLabel = document.createElement('span');
  boardLabel.className = 'field-label';
  boardLabel.textContent = 'Board Theme';

  const swatchGrid = document.createElement('div');
  swatchGrid.className = 'swatch-grid';
  swatchGrid.setAttribute('role', 'radiogroup');
  swatchGrid.setAttribute('aria-label', 'Board theme');

  const swatchButtons = new Map<BoardThemeId, HTMLButtonElement>();
  for (const swatch of BOARD_THEME_SWATCHES) {
    const btn = document.createElement('button');
    btn.id = `board-theme-${swatch.id}`;
    btn.type = 'button';
    btn.setAttribute('role', 'radio');
    btn.innerHTML = `
      <span class="swatch-mini-board" aria-hidden="true">
        <span style="background-color:${swatch.light}"></span>
        <span style="background-color:${swatch.dark}"></span>
        <span style="background-color:${swatch.dark}"></span>
        <span style="background-color:${swatch.light}"></span>
      </span>
      <span class="swatch-label">${swatch.label}</span>
    `;
    btn.addEventListener('click', () =>
      props.onUpdate({ boardTheme: swatch.id })
    );
    swatchButtons.set(swatch.id, btn);
    swatchGrid.appendChild(btn);
  }
  boardGroup.append(boardLabel, swatchGrid);

  // 3. Piece Style Previews
  const pieceGroup = document.createElement('div');
  pieceGroup.className = 'field-group';
  const pieceLabel = document.createElement('span');
  pieceLabel.className = 'field-label';
  pieceLabel.textContent = 'Piece Style';

  const pieceGrid = document.createElement('div');
  pieceGrid.className = 'piece-set-grid';
  pieceGrid.setAttribute('role', 'radiogroup');
  pieceGrid.setAttribute('aria-label', 'Piece style');

  const pieceButtons = new Map<PieceSetId, HTMLButtonElement>();
  for (const ps of PIECE_SETS) {
    const btn = document.createElement('button');
    btn.id = `piece-set-${ps.id}`;
    btn.type = 'button';
    btn.setAttribute('role', 'radio');
    btn.innerHTML = `
      <span class="piece-set-preview" aria-hidden="true">
        <span class="piece-set-preview-item">${getPieceSvg('n', 'w', ps.id)}</span>
        <span class="piece-set-preview-item">${getPieceSvg('q', 'b', ps.id)}</span>
        <span class="piece-set-preview-item">${getPieceSvg('k', 'w', ps.id)}</span>
      </span>
      <span class="piece-set-title">${ps.label}</span>
    `;
    btn.addEventListener('click', () => props.onUpdate({ pieceSet: ps.id }));
    pieceButtons.set(ps.id, btn);
    pieceGrid.appendChild(btn);
  }
  pieceGroup.append(pieceLabel, pieceGrid);

  // 4. Toggles
  const toggleGroup = document.createElement('div');
  toggleGroup.className = 'field-group';
  const toggleLabel = document.createElement('span');
  toggleLabel.className = 'field-label';
  toggleLabel.textContent = 'Board & Feedback';

  const toggleList = document.createElement('div');
  toggleList.className = 'toggle-list';

  type BoolSettingKey =
    | 'showCoordinates'
    | 'soundEnabled'
    | 'hapticsEnabled'
    | 'autoQueen';

  const toggleSpecs: Array<{
    id: string;
    key: BoolSettingKey;
    title: string;
    desc: string;
    ariaLabel: string;
  }> = [
    {
      id: 'toggle-coordinates',
      key: 'showCoordinates',
      title: 'Board Coordinates',
      desc: 'Show rank and file labels (a–h, 1–8)',
      ariaLabel: 'Toggle board coordinates',
    },
    {
      id: 'toggle-sound',
      key: 'soundEnabled',
      title: 'Sound Effects',
      desc: 'Tactile wooden moves, captures, and checks',
      ariaLabel: 'Toggle sound effects',
    },
    {
      id: 'toggle-haptics',
      key: 'hapticsEnabled',
      title: 'Mobile Haptics',
      desc: 'Subtle vibration feedback on supported devices',
      ariaLabel: 'Toggle mobile haptics',
    },
    {
      id: 'toggle-auto-queen',
      key: 'autoQueen',
      title: 'Auto-Queen Promotion',
      desc: 'Promote pawns directly to a Queen without prompting',
      ariaLabel: 'Toggle auto-queen promotion',
    },
  ];

  const switchButtons = new Map<BoolSettingKey, HTMLButtonElement>();
  for (const spec of toggleSpecs) {
    const row = document.createElement('div');
    row.className = 'toggle-row';

    const textCol = document.createElement('div');
    textCol.className = 'toggle-row__text';
    textCol.innerHTML = `
      <span class="toggle-row__title">${spec.title}</span>
      <span class="toggle-row__desc">${spec.desc}</span>
    `;

    const sw = document.createElement('button');
    sw.id = spec.id;
    sw.type = 'button';
    sw.className = 'switch-btn';
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-label', spec.ariaLabel);
    sw.innerHTML = '<span class="switch-btn__thumb"></span>';
    sw.addEventListener('click', () => {
      props.onUpdate({ [spec.key]: !currentSettings[spec.key] });
    });

    switchButtons.set(spec.key, sw);
    row.append(textCol, sw);
    toggleList.appendChild(row);
  }
  toggleGroup.append(toggleLabel, toggleList);

  body.append(installCard, themeGroup, boardGroup, pieceGroup, toggleGroup);

  // Footer
  const footer = document.createElement('div');
  footer.className = 'modal-footer';
  const doneBtn = document.createElement('button');
  doneBtn.type = 'button';
  doneBtn.className = 'btn btn--primary';
  doneBtn.textContent = 'Done';
  doneBtn.addEventListener('click', props.onClose);
  footer.appendChild(doneBtn);

  dialog.append(header, body, footer);
  backdrop.appendChild(dialog);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) props.onClose();
  });

  const update = (settings: UserSettings, canInstall: boolean) => {
    currentSettings = settings;
    installCard.style.display = canInstall ? 'flex' : 'none';

    for (const [mode, btn] of themeButtons) {
      const active = settings.appTheme === mode;
      btn.setAttribute('aria-checked', String(active));
      btn.className = active
        ? 'segment-btn segment-btn--active'
        : 'segment-btn';
    }
    for (const [id, btn] of swatchButtons) {
      const active = settings.boardTheme === id;
      btn.setAttribute('aria-checked', String(active));
      btn.className = active
        ? 'swatch-card swatch-card--active'
        : 'swatch-card';
    }
    for (const [id, btn] of pieceButtons) {
      const active = settings.pieceSet === id;
      btn.setAttribute('aria-checked', String(active));
      btn.className = active
        ? 'piece-set-card piece-set-card--active'
        : 'piece-set-card';
    }
    for (const [key, btn] of switchButtons) {
      btn.setAttribute('aria-checked', String(settings[key]));
    }
  };

  update(props.settings, props.canInstall);

  return {
    element: backdrop,
    update,
    destroy() {
      backdrop.remove();
    },
  };
}
