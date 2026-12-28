import type { DifficultyTier, StatsByTier } from '../types/chess';
import { DIFFICULTY_CONFIGS } from '../types/chess';

export interface StatsModalProps {
  stats: StatsByTier;
  onReset: () => void;
  onClose: () => void;
}

export interface StatsModalHandle {
  element: HTMLElement;
  update(stats: StatsByTier): void;
  destroy(): void;
}

const ICON_CLOSE = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
const ICON_RESET = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`;

export function createStatsModal(props: StatsModalProps): StatsModalHandle {
  let confirmReset = false;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'stats-title');

  const dialog = document.createElement('div');
  dialog.className = 'modal-dialog';

  // Header
  const header = document.createElement('div');
  header.className = 'modal-header';
  const title = document.createElement('h2');
  title.id = 'stats-title';
  title.className = 'modal-title';
  title.textContent = 'Your Record';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'icon-btn';
  closeBtn.setAttribute('aria-label', 'Close statistics');
  closeBtn.innerHTML = ICON_CLOSE;
  closeBtn.addEventListener('click', props.onClose);
  header.append(title, closeBtn);

  // Body
  const body = document.createElement('div');
  body.className = 'modal-body';

  // Summary cards
  const summaryGrid = document.createElement('div');
  summaryGrid.className = 'stats-summary-grid';

  const winsVal = document.createElement('span');
  winsVal.className = 'stat-card__value stat-card__value--win';
  const drawsVal = document.createElement('span');
  drawsVal.className = 'stat-card__value';
  const lossesVal = document.createElement('span');
  lossesVal.className = 'stat-card__value stat-card__value--loss';

  const makeCard = (valEl: HTMLElement, label: string) => {
    const card = document.createElement('div');
    card.className = 'stat-card';
    const lbl = document.createElement('span');
    lbl.className = 'stat-card__label';
    lbl.textContent = label;
    card.append(valEl, lbl);
    return card;
  };

  summaryGrid.append(
    makeCard(winsVal, 'Wins'),
    makeCard(drawsVal, 'Draws'),
    makeCard(lossesVal, 'Losses')
  );

  // Per-tier table
  const tableGroup = document.createElement('div');
  tableGroup.className = 'field-group';
  const tableLabel = document.createElement('span');
  tableLabel.className = 'field-label';
  tableLabel.textContent = 'By AI Strength';

  const table = document.createElement('div');
  table.className = 'stats-table';
  table.setAttribute('role', 'table');
  table.setAttribute('aria-label', 'Stats by AI tier');

  const headRow = document.createElement('div');
  headRow.className = 'stats-row stats-row--head';
  headRow.setAttribute('role', 'row');
  headRow.innerHTML = `
    <span role="columnheader">Opponent</span>
    <span class="stats-num" role="columnheader">W</span>
    <span class="stats-num" role="columnheader">D</span>
    <span class="stats-num" role="columnheader">L</span>
  `;
  table.appendChild(headRow);

  const rowCells = new Map<
    DifficultyTier,
    { w: HTMLSpanElement; d: HTMLSpanElement; l: HTMLSpanElement }
  >();

  for (const tier of DIFFICULTY_CONFIGS) {
    const row = document.createElement('div');
    row.className = 'stats-row';
    row.setAttribute('role', 'row');

    const nameCell = document.createElement('span');
    nameCell.setAttribute('role', 'cell');
    nameCell.innerHTML = `<strong>${tier.label}</strong> <span class="player-subtitle">~${tier.elo}</span>`;

    const w = document.createElement('span');
    w.className = 'stats-num';
    w.setAttribute('role', 'cell');

    const d = document.createElement('span');
    d.className = 'stats-num';
    d.setAttribute('role', 'cell');

    const l = document.createElement('span');
    l.className = 'stats-num';
    l.setAttribute('role', 'cell');

    row.append(nameCell, w, d, l);
    table.appendChild(row);
    rowCells.set(tier.id, { w, d, l });
  }

  tableGroup.append(tableLabel, table);
  body.append(summaryGrid, tableGroup);

  // Footer
  const footer = document.createElement('div');
  footer.className = 'modal-footer';

  const resetBtn = document.createElement('button');
  resetBtn.id = 'btn-reset-stats';
  resetBtn.type = 'button';
  resetBtn.className = 'btn btn--danger';
  const resetLabel = document.createElement('span');
  resetLabel.textContent = 'Reset Stats';
  resetBtn.innerHTML = ICON_RESET;
  resetBtn.appendChild(resetLabel);
  resetBtn.addEventListener('click', () => {
    if (!confirmReset) {
      confirmReset = true;
      resetLabel.textContent = 'Confirm Reset?';
      return;
    }
    confirmReset = false;
    resetLabel.textContent = 'Reset Stats';
    props.onReset();
  });

  const doneBtn = document.createElement('button');
  doneBtn.type = 'button';
  doneBtn.className = 'btn btn--primary';
  doneBtn.textContent = 'Done';
  doneBtn.addEventListener('click', props.onClose);

  footer.append(resetBtn, doneBtn);
  dialog.append(header, body, footer);
  backdrop.appendChild(dialog);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) props.onClose();
  });

  const update = (stats: StatsByTier) => {
    let totalW = 0;
    let totalD = 0;
    let totalL = 0;

    for (const tier of DIFFICULTY_CONFIGS) {
      const entry = stats[tier.id] ?? { wins: 0, draws: 0, losses: 0 };
      totalW += entry.wins;
      totalD += entry.draws;
      totalL += entry.losses;
      const cells = rowCells.get(tier.id);
      if (cells) {
        cells.w.textContent = String(entry.wins);
        cells.d.textContent = String(entry.draws);
        cells.l.textContent = String(entry.losses);
      }
    }

    winsVal.textContent = String(totalW);
    drawsVal.textContent = String(totalD);
    lossesVal.textContent = String(totalL);

    const hasGames = totalW + totalD + totalL > 0;
    resetBtn.style.display = hasGames ? 'inline-flex' : 'none';
    if (!hasGames) {
      confirmReset = false;
      resetLabel.textContent = 'Reset Stats';
    }
  };

  update(props.stats);

  return {
    element: backdrop,
    update,
    destroy() {
      backdrop.remove();
    },
  };
}
