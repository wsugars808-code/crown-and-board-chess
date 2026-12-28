import { getPieceSvg } from '../assets/pieces';
import type {
  BoardThemeId,
  PieceColor,
  PieceSetId,
  PieceType,
  Square,
} from '../types/chess';

export interface LegalTarget {
  to: Square;
  isCapture: boolean;
  isPromotion: boolean;
}

export interface ChessBoardProps {
  fen: string;
  orientation: PieceColor; // 'w' = White on bottom, 'b' = Black on bottom
  boardTheme: BoardThemeId;
  pieceSet: PieceSetId;
  showCoordinates: boolean;
  interactive: boolean; // false when AI thinking or game over
  autoQueen: boolean;
  lastMove: { from: Square; to: Square } | null;
  hintMove: { from: Square; to: Square } | null;
  checkSquare: Square | null;
  getLegalTargets: (square: Square) => Array<LegalTarget>;
  onMove: (
    from: Square,
    to: Square,
    promotion?: 'q' | 'r' | 'b' | 'n',
  ) => void;
}

export interface ChessBoardHandle {
  update(props: ChessBoardProps): void;
  destroy(): void;
}

interface PlacedPiece {
  type: PieceType;
  color: PieceColor;
  square: Square;
}

interface PieceEntity extends PlacedPiece {
  id: string;
  skipTransition: boolean;
}

interface PieceNodeRecord {
  el: HTMLDivElement;
  entity: PieceEntity;
  renderedKey: string;
}

interface SquareCellRecord {
  row: number;
  col: number;
  square: Square;
  isLight: boolean;
  el: HTMLDivElement;
  checkEl: HTMLSpanElement;
  legalEl: HTMLSpanElement;
  rankCoordEl: HTMLSpanElement | null;
  fileCoordEl: HTMLSpanElement | null;
}

interface DragState {
  pointerId: number;
  pointerType: string;
  from: Square;
  piece: { type: PieceType; color: PieceColor };
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  isDragging: boolean;
  hoverSquare: Square | null;
  wasAlreadySelected: boolean;
  boardRect: DOMRect;
}

interface PendingPromotion {
  from: Square;
  to: Square;
  color: PieceColor;
  fromDrag: boolean;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const PROMO_PIECES: ReadonlyArray<'q' | 'r' | 'b' | 'n'> = ['q', 'r', 'b', 'n'];
const DRAG_THRESHOLD_PX = 6;

const PIECE_NAMES: Record<PieceType, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

const VALID_FEN_PIECES = new Set(['p', 'n', 'b', 'r', 'q', 'k']);

function parseFen(fen: string): {
  boardMap: Map<Square, PlacedPiece>;
  activeColor: PieceColor;
} {
  const boardMap = new Map<Square, PlacedPiece>();
  const parts = fen.trim().split(/\s+/);
  const placement = parts[0] ?? '';
  const activeColor: PieceColor = parts[1] === 'b' ? 'b' : 'w';

  const ranks = placement.split('/');
  for (let r = 0; r < Math.min(8, ranks.length); r += 1) {
    const rankStr = ranks[r];
    const rankNum = 8 - r;
    let fileIdx = 0;
    for (let i = 0; i < rankStr.length && fileIdx < 8; i += 1) {
      const ch = rankStr[i];
      if (ch >= '1' && ch <= '8') {
        fileIdx += Number(ch);
      } else {
        const lower = ch.toLowerCase();
        if (VALID_FEN_PIECES.has(lower)) {
          const square = `${FILES[fileIdx]}${rankNum}`;
          const color: PieceColor = ch === lower ? 'b' : 'w';
          boardMap.set(square, {
            type: lower as PieceType,
            color,
            square,
          });
          fileIdx += 1;
        }
      }
    }
  }

  return { boardMap, activeColor };
}

function squareToCoords(
  square: Square,
  orientation: PieceColor,
): { col: number; row: number } {
  const fileIdx = square.charCodeAt(0) - 97;
  const rankIdx = Number(square[1]) - 1;
  if (orientation === 'w') {
    return { col: fileIdx, row: 7 - rankIdx };
  }
  return { col: 7 - fileIdx, row: rankIdx };
}

function coordsToSquare(
  col: number,
  row: number,
  orientation: PieceColor,
): Square | null {
  if (col < 0 || col > 7 || row < 0 || row > 7) {
    return null;
  }
  if (orientation === 'w') {
    return `${FILES[col]}${8 - row}`;
  }
  return `${FILES[7 - col]}${row + 1}`;
}

function isLightSquare(square: Square): boolean {
  const fileIdx = square.charCodeAt(0) - 97;
  const rankIdx = Number(square[1]) - 1;
  return (fileIdx + rankIdx) % 2 === 1;
}

function squareDistance(a: Square, b: Square): number {
  const af = a.charCodeAt(0) - 97;
  const ar = Number(a[1]) - 1;
  const bf = b.charCodeAt(0) - 97;
  const br = Number(b[1]) - 1;
  return Math.abs(af - bf) + Math.abs(ar - br);
}

function pointerToSquare(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  orientation: PieceColor,
): Square | null {
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  const relX = clientX - rect.left;
  const relY = clientY - rect.top;
  if (relX < 0 || relY < 0 || relX >= rect.width || relY >= rect.height) {
    return null;
  }
  const col = Math.floor((relX / rect.width) * 8);
  const row = Math.floor((relY / rect.height) * 8);
  return coordsToSquare(col, row, orientation);
}

function buildHintArrowPath(
  from: Square,
  to: Square,
  orientation: PieceColor,
): string | null {
  const fromCoords = squareToCoords(from, orientation);
  const toCoords = squareToCoords(to, orientation);
  const x1 = fromCoords.col * 100 + 50;
  const y1 = fromCoords.row * 100 + 50;
  const x2 = toCoords.col * 100 + 50;
  const y2 = toCoords.row * 100 + 50;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) {
    return null;
  }

  const ux = dx / dist;
  const uy = dy / dist;
  const px = -uy;
  const py = ux;

  const startOffset = 18;
  const tipOffset = 8;
  const headLength = Math.min(36, dist * 0.42);
  const headHalfWidth = 24;
  const shaftHalfWidth = 10;

  const sx = x1 + ux * startOffset;
  const sy = y1 + uy * startOffset;
  const tx = x2 - ux * tipOffset;
  const ty = y2 - uy * tipOffset;
  const nx = tx - ux * headLength;
  const ny = ty - uy * headLength;

  const p1x = sx + px * shaftHalfWidth;
  const p1y = sy + py * shaftHalfWidth;
  const p2x = nx + px * shaftHalfWidth;
  const p2y = ny + py * shaftHalfWidth;
  const p3x = nx + px * headHalfWidth;
  const p3y = ny + py * headHalfWidth;
  const p5x = nx - px * headHalfWidth;
  const p5y = ny - py * headHalfWidth;
  const p6x = nx - px * shaftHalfWidth;
  const p6y = ny - py * shaftHalfWidth;
  const p7x = sx - px * shaftHalfWidth;
  const p7y = sy - py * shaftHalfWidth;

  return `M ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${p2x.toFixed(1)} ${p2y.toFixed(1)} L ${p3x.toFixed(1)} ${p3y.toFixed(1)} L ${tx.toFixed(1)} ${ty.toFixed(1)} L ${p5x.toFixed(1)} ${p5y.toFixed(1)} L ${p6x.toFixed(1)} ${p6y.toFixed(1)} L ${p7x.toFixed(1)} ${p7y.toFixed(1)} Z`;
}

export function createChessBoard(
  container: HTMLElement,
  initialProps: ChessBoardProps,
): ChessBoardHandle {
  let props: ChessBoardProps = { ...initialProps };
  let { boardMap, activeColor } = parseFen(props.fen);
  let nextPieceId = 1;
  let entities: PieceEntity[] = [];
  let suppressAllTransitions = true;
  let selectedSquare: Square | null = null;
  let legalTargetMap = new Map<Square, LegalTarget>();
  let dragState: DragState | null = null;
  let pendingPromotion: PendingPromotion | null = null;
  let lastDraggedMove: { from: Square; to: Square } | null = null;
  let pendingRafId: number | null = null;
  let destroyed = false;

  // Build persistent DOM hierarchy
  const boardEl = document.createElement('div');
  boardEl.id = 'chess-board';
  boardEl.className = 'chess-board';
  boardEl.dataset.boardTheme = props.boardTheme;
  boardEl.setAttribute('role', 'grid');
  boardEl.setAttribute('aria-label', 'Chess board');

  const surfaceEl = document.createElement('div');
  surfaceEl.className = 'chess-board-surface';
  boardEl.appendChild(surfaceEl);

  const squaresGridEl = document.createElement('div');
  squaresGridEl.className = 'chess-squares-grid';
  squaresGridEl.setAttribute('role', 'presentation');
  surfaceEl.appendChild(squaresGridEl);

  const cells: SquareCellRecord[] = [];
  const cellBySquare = new Map<Square, SquareCellRecord>();

  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const sq = coordsToSquare(col, row, props.orientation)!;
      const isLight = isLightSquare(sq);

      const cellEl = document.createElement('div');
      cellEl.className = `chess-square ${isLight ? 'is-light' : 'is-dark'}`;
      cellEl.dataset.square = sq;
      cellEl.dataset.light = isLight ? 'true' : 'false';
      cellEl.setAttribute('role', 'gridcell');

      const checkEl = document.createElement('span');
      checkEl.className = 'chess-check-glow';
      checkEl.setAttribute('aria-hidden', 'true');
      checkEl.hidden = true;
      cellEl.appendChild(checkEl);

      const legalEl = document.createElement('span');
      legalEl.setAttribute('aria-hidden', 'true');
      legalEl.hidden = true;
      cellEl.appendChild(legalEl);

      let rankCoordEl: HTMLSpanElement | null = null;
      if (col === 0) {
        rankCoordEl = document.createElement('span');
        rankCoordEl.className = 'chess-coord chess-coord-rank';
        rankCoordEl.setAttribute('aria-hidden', 'true');
        cellEl.appendChild(rankCoordEl);
      }

      let fileCoordEl: HTMLSpanElement | null = null;
      if (row === 7) {
        fileCoordEl = document.createElement('span');
        fileCoordEl.className = 'chess-coord chess-coord-file';
        fileCoordEl.setAttribute('aria-hidden', 'true');
        cellEl.appendChild(fileCoordEl);
      }

      squaresGridEl.appendChild(cellEl);
      const record: SquareCellRecord = {
        row,
        col,
        square: sq,
        isLight,
        el: cellEl,
        checkEl,
        legalEl,
        rankCoordEl,
        fileCoordEl,
      };
      cells.push(record);
      cellBySquare.set(sq, record);
    }
  }

  const piecesLayerEl = document.createElement('div');
  piecesLayerEl.className = 'chess-pieces-layer';
  piecesLayerEl.setAttribute('aria-hidden', 'true');
  surfaceEl.appendChild(piecesLayerEl);

  const pieceNodes = new Map<string, PieceNodeRecord>();

  const hintSvgEl = document.createElementNS(SVG_NS, 'svg');
  hintSvgEl.setAttribute('class', 'chess-hint-overlay');
  hintSvgEl.setAttribute('viewBox', '0 0 800 800');
  hintSvgEl.setAttribute('aria-hidden', 'true');
  hintSvgEl.setAttribute('focusable', 'false');
  hintSvgEl.style.display = 'none';

  const hintPathEl = document.createElementNS(SVG_NS, 'path');
  hintPathEl.setAttribute('class', 'chess-hint-arrow');
  hintSvgEl.appendChild(hintPathEl);
  surfaceEl.appendChild(hintSvgEl);

  const dragFloatingEl = document.createElement('div');
  dragFloatingEl.className = 'chess-drag-floating';
  dragFloatingEl.setAttribute('aria-hidden', 'true');
  dragFloatingEl.hidden = true;
  boardEl.appendChild(dragFloatingEl);

  const promoBackdropEl = document.createElement('div');
  promoBackdropEl.className = 'chess-promotion-backdrop';
  promoBackdropEl.setAttribute('role', 'dialog');
  promoBackdropEl.setAttribute('aria-modal', 'true');
  promoBackdropEl.setAttribute('aria-label', 'Choose promotion piece');
  promoBackdropEl.hidden = true;

  const promoMenuEl = document.createElement('div');
  promoMenuEl.className = 'chess-promotion-menu';
  promoBackdropEl.appendChild(promoMenuEl);
  boardEl.appendChild(promoBackdropEl);

  container.appendChild(boardEl);

  // Initialize starting piece entities
  for (const piece of boardMap.values()) {
    entities.push({
      ...piece,
      id: `p-${nextPieceId++}`,
      skipTransition: true,
    });
  }

  function recomputeLegalTargets(): void {
    legalTargetMap = new Map<Square, LegalTarget>();
    const source = dragState?.from ?? selectedSquare;
    if (!props.interactive || !source) {
      return;
    }
    const targets = props.getLegalTargets(source);
    for (const target of targets) {
      legalTargetMap.set(target.to, target);
    }
  }

  function reconcileEntities(
    prevEntities: PieceEntity[],
    newBoardMap: Map<Square, PlacedPiece>,
    orientationChanged: boolean,
    fenChanged: boolean,
  ): void {
    if (!fenChanged && orientationChanged) {
      suppressAllTransitions = true;
      entities = prevEntities.map((e) => ({ ...e, skipTransition: false }));
      return;
    }

    const result: PieceEntity[] = [];
    const unmatchedOld = new Map<Square, PieceEntity>();
    const unmatchedNew = new Map<Square, PlacedPiece>();

    for (const oldPiece of prevEntities) {
      const newPiece = newBoardMap.get(oldPiece.square);
      if (
        newPiece &&
        newPiece.color === oldPiece.color &&
        newPiece.type === oldPiece.type
      ) {
        result.push({
          ...newPiece,
          id: oldPiece.id,
          skipTransition: false,
        });
      } else {
        unmatchedOld.set(oldPiece.square, oldPiece);
      }
    }

    for (const [sq, newPiece] of newBoardMap.entries()) {
      const oldPiece = prevEntities.find((e) => e.square === sq);
      if (
        !oldPiece ||
        oldPiece.color !== newPiece.color ||
        oldPiece.type !== newPiece.type
      ) {
        unmatchedNew.set(sq, newPiece);
      }
    }

    // Full board reset (e.g., New Game): snap cleanly without flying across board
    if (unmatchedOld.size > 4 || unmatchedNew.size > 4) {
      const fresh: PieceEntity[] = [];
      for (const piece of newBoardMap.values()) {
        fresh.push({
          ...piece,
          id: `p-${nextPieceId++}`,
          skipTransition: true,
        });
      }
      entities = fresh;
      suppressAllTransitions = true;
      return;
    }

    // Prioritize explicit lastMove (also handles promotion type change)
    if (props.lastMove) {
      const oldMover = unmatchedOld.get(props.lastMove.from);
      const newMover = unmatchedNew.get(props.lastMove.to);
      if (oldMover && newMover && oldMover.color === newMover.color) {
        const wasDragged =
          lastDraggedMove !== null &&
          lastDraggedMove.from === props.lastMove.from &&
          lastDraggedMove.to === props.lastMove.to;
        result.push({
          ...newMover,
          id: oldMover.id,
          skipTransition: wasDragged,
        });
        unmatchedOld.delete(props.lastMove.from);
        unmatchedNew.delete(props.lastMove.to);
      }
    }

    // Also handle explicit draggedMove if lastMove differed or was null
    if (lastDraggedMove) {
      const oldMover = unmatchedOld.get(lastDraggedMove.from);
      const newMover = unmatchedNew.get(lastDraggedMove.to);
      if (oldMover && newMover && oldMover.color === newMover.color) {
        result.push({
          ...newMover,
          id: oldMover.id,
          skipTransition: true,
        });
        unmatchedOld.delete(lastDraggedMove.from);
        unmatchedNew.delete(lastDraggedMove.to);
      }
    }

    // Match remaining pieces of identical color & type by shortest distance
    // (handles castling rook slide, undo moves, etc.)
    const remainingOld = Array.from(unmatchedOld.values());
    const remainingNew = Array.from(unmatchedNew.values());
    const usedOldIds = new Set<string>();
    const matchedNewSquares = new Set<Square>();

    interface PairCandidate {
      oldPiece: PieceEntity;
      newPiece: PlacedPiece;
      dist: number;
    }

    const candidates: PairCandidate[] = [];
    for (const oldPiece of remainingOld) {
      for (const newPiece of remainingNew) {
        if (
          oldPiece.color === newPiece.color &&
          oldPiece.type === newPiece.type
        ) {
          candidates.push({
            oldPiece,
            newPiece,
            dist: squareDistance(oldPiece.square, newPiece.square),
          });
        }
      }
    }
    candidates.sort((a, b) => a.dist - b.dist);

    for (const c of candidates) {
      if (
        usedOldIds.has(c.oldPiece.id) ||
        matchedNewSquares.has(c.newPiece.square)
      ) {
        continue;
      }
      usedOldIds.add(c.oldPiece.id);
      matchedNewSquares.add(c.newPiece.square);
      result.push({
        ...c.newPiece,
        id: c.oldPiece.id,
        skipTransition: false,
      });
    }

    // Fallback for undone promotion
    const leftoverOld = remainingOld.filter((o) => !usedOldIds.has(o.id));
    const leftoverNew = remainingNew.filter(
      (n) => !matchedNewSquares.has(n.square),
    );
    if (
      leftoverOld.length === 1 &&
      leftoverNew.length === 1 &&
      leftoverOld[0].color === leftoverNew[0].color &&
      squareDistance(leftoverOld[0].square, leftoverNew[0].square) <= 2
    ) {
      result.push({
        ...leftoverNew[0],
        id: leftoverOld[0].id,
        skipTransition: false,
      });
      matchedNewSquares.add(leftoverNew[0].square);
    }

    // Any remaining new pieces (e.g., restored captured piece on Undo) appear cleanly
    for (const newPiece of remainingNew) {
      if (!matchedNewSquares.has(newPiece.square)) {
        result.push({
          ...newPiece,
          id: `p-${nextPieceId++}`,
          skipTransition: true,
        });
      }
    }

    entities = result;
    suppressAllTransitions = orientationChanged;
  }

  function scheduleTransitionRestore(): void {
    const needsRestore =
      suppressAllTransitions || entities.some((e) => e.skipTransition);
    if (!needsRestore) {
      return;
    }
    if (pendingRafId !== null) {
      window.cancelAnimationFrame(pendingRafId);
    }
    pendingRafId = window.requestAnimationFrame(() => {
      pendingRafId = null;
      if (destroyed) {
        return;
      }
      suppressAllTransitions = false;
      for (const entity of entities) {
        if (entity.skipTransition) {
          entity.skipTransition = false;
        }
        const rec = pieceNodes.get(entity.id);
        if (rec) {
          const isBeingDragged =
            dragState?.isDragging === true &&
            dragState.from === entity.square;
          rec.el.classList.toggle('no-transition', isBeingDragged);
        }
      }
    });
  }

  function renderBoardAttributes(): void {
    boardEl.dataset.boardTheme = props.boardTheme;
    boardEl.classList.toggle('is-noninteractive', !props.interactive);
    boardEl.classList.toggle('is-dragging', dragState?.isDragging === true);
  }

  function renderSquares(): void {
    cellBySquare.clear();

    for (const cell of cells) {
      const sq = coordsToSquare(cell.col, cell.row, props.orientation)!;
      const isLight = isLightSquare(sq);
      cell.square = sq;
      cell.isLight = isLight;
      cellBySquare.set(sq, cell);

      const piece = boardMap.get(sq);
      const isSelected = selectedSquare === sq || dragState?.from === sq;
      const isLastMove =
        props.lastMove !== null &&
        (props.lastMove.from === sq || props.lastMove.to === sq);
      const isHintSquare =
        props.hintMove !== null &&
        (props.hintMove.from === sq || props.hintMove.to === sq);
      const isCheck = props.checkSquare === sq;
      const legalTarget = legalTargetMap.get(sq);
      const isDragHover =
        dragState?.isDragging === true && dragState.hoverSquare === sq;
      const isLegalDragHover = isDragHover && Boolean(legalTarget);
      const hasMovablePiece =
        props.interactive &&
        Boolean(piece) &&
        piece!.color === activeColor &&
        pendingPromotion === null;

      cell.el.dataset.square = sq;
      cell.el.dataset.light = isLight ? 'true' : 'false';

      cell.el.classList.toggle('is-light', isLight);
      cell.el.classList.toggle('is-dark', !isLight);
      cell.el.classList.toggle('is-last-move', isLastMove);
      cell.el.classList.toggle('is-hint-square', isHintSquare);
      cell.el.classList.toggle('is-selected', isSelected);
      cell.el.classList.toggle('is-check', isCheck);
      cell.el.classList.toggle('is-drag-hover', isDragHover);
      cell.el.classList.toggle('is-legal-hover', isLegalDragHover);
      cell.el.classList.toggle('has-movable-piece', hasMovablePiece);

      cell.checkEl.hidden = !isCheck;

      if (legalTarget) {
        cell.legalEl.hidden = false;
        cell.legalEl.className = legalTarget.isCapture
          ? 'chess-legal-ring'
          : 'chess-legal-dot';
      } else {
        cell.legalEl.hidden = true;
        cell.legalEl.className = '';
      }

      if (cell.rankCoordEl) {
        cell.rankCoordEl.hidden = !props.showCoordinates;
        if (props.showCoordinates) {
          cell.rankCoordEl.textContent = sq[1];
        }
      }

      if (cell.fileCoordEl) {
        cell.fileCoordEl.hidden = !props.showCoordinates;
        if (props.showCoordinates) {
          cell.fileCoordEl.textContent = sq[0];
        }
      }

      const labelParts: string[] = [sq];
      if (piece) {
        labelParts.push(
          `${piece.color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[piece.type]}`,
        );
      } else {
        labelParts.push('empty');
      }
      if (isSelected) labelParts.push('selected');
      if (legalTarget) {
        labelParts.push(
          legalTarget.isCapture ? 'legal capture' : 'legal move',
        );
      }
      if (isCheck) labelParts.push('in check');
      cell.el.setAttribute('aria-label', labelParts.join(', '));
    }
  }

  function renderPieces(): void {
    const activeIds = new Set<string>();

    for (const entity of entities) {
      activeIds.add(entity.id);
      const { col, row } = squareToCoords(entity.square, props.orientation);
      const isBeingDragged =
        dragState?.isDragging === true && dragState.from === entity.square;
      const noTransition =
        suppressAllTransitions || entity.skipTransition || isBeingDragged;
      const renderKey = `${props.pieceSet}:${entity.color}:${entity.type}`;

      let record = pieceNodes.get(entity.id);
      if (!record) {
        const el = document.createElement('div');
        el.className = 'chess-piece-slot';
        el.innerHTML = getPieceSvg(entity.type, entity.color, props.pieceSet);
        piecesLayerEl.appendChild(el);
        record = { el, entity, renderedKey: renderKey };
        pieceNodes.set(entity.id, record);
      } else {
        record.entity = entity;
        if (record.renderedKey !== renderKey) {
          record.el.innerHTML = getPieceSvg(
            entity.type,
            entity.color,
            props.pieceSet,
          );
          record.renderedKey = renderKey;
        }
      }

      record.el.dataset.pieceSquare = entity.square;
      record.el.dataset.piece = `${entity.color}${entity.type.toUpperCase()}`;
      record.el.classList.toggle('no-transition', noTransition);
      record.el.classList.toggle('is-drag-origin', isBeingDragged);
      record.el.style.transform = `translate3d(${col * 100}%, ${row * 100}%, 0)`;
    }

    for (const [id, record] of pieceNodes.entries()) {
      if (!activeIds.has(id)) {
        record.el.remove();
        pieceNodes.delete(id);
      }
    }

    scheduleTransitionRestore();
  }

  function renderHintArrow(): void {
    if (!props.hintMove) {
      hintSvgEl.style.display = 'none';
      return;
    }
    const path = buildHintArrowPath(
      props.hintMove.from,
      props.hintMove.to,
      props.orientation,
    );
    if (!path) {
      hintSvgEl.style.display = 'none';
      return;
    }
    hintPathEl.setAttribute('d', path);
    hintSvgEl.style.display = '';
  }

  function renderFloatingDragPiece(): void {
    if (!dragState?.isDragging || dragState.boardRect.width <= 0) {
      dragFloatingEl.hidden = true;
      return;
    }
    const squareSize = dragState.boardRect.width / 8;
    const visualLiftY =
      dragState.pointerType === 'touch' ? squareSize * 0.42 : 0;
    const x = dragState.currentX - dragState.boardRect.left - squareSize / 2;
    const y =
      dragState.currentY -
      dragState.boardRect.top -
      squareSize / 2 -
      visualLiftY;

    const svgKey = `${props.pieceSet}:${dragState.piece.color}:${dragState.piece.type}`;
    if (dragFloatingEl.dataset.svgKey !== svgKey) {
      dragFloatingEl.innerHTML = getPieceSvg(
        dragState.piece.type,
        dragState.piece.color,
        props.pieceSet,
      );
      dragFloatingEl.dataset.svgKey = svgKey;
    }

    dragFloatingEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(1.14)`;
    dragFloatingEl.hidden = false;
  }

  let renderedPromoKey = '';

  function renderPromotionPicker(): void {
    if (!pendingPromotion) {
      if (renderedPromoKey !== '') {
        renderedPromoKey = '';
        promoBackdropEl.hidden = true;
        promoMenuEl.innerHTML = '';
      }
      return;
    }

    const nextKey = `${pendingPromotion.from}:${pendingPromotion.to}:${pendingPromotion.color}:${props.orientation}:${props.pieceSet}`;
    if (renderedPromoKey === nextKey && !promoBackdropEl.hidden) {
      return;
    }
    renderedPromoKey = nextKey;

    const { col, row } = squareToCoords(pendingPromotion.to, props.orientation);
    const expandDown = row <= 3;
    const choices = expandDown ? PROMO_PIECES : [...PROMO_PIECES].reverse();

    promoMenuEl.className = `chess-promotion-menu ${expandDown ? 'expand-down' : 'expand-up'}`;
    promoMenuEl.style.left = `${col * 12.5}%`;
    promoMenuEl.style.top = expandDown ? `${row * 12.5}%` : '';
    promoMenuEl.style.bottom = expandDown ? '' : `${(7 - row) * 12.5}%`;

    promoMenuEl.innerHTML = '';
    for (const promoType of choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chess-promotion-option';
      btn.setAttribute('aria-label', `Promote to ${PIECE_NAMES[promoType]}`);
      btn.dataset.promotion = promoType;
      btn.innerHTML = getPieceSvg(
        promoType,
        pendingPromotion.color,
        props.pieceSet,
      );
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectPromotion(promoType);
      });
      promoMenuEl.appendChild(btn);
    }

    promoBackdropEl.hidden = false;
  }

  function renderAll(): void {
    recomputeLegalTargets();
    renderBoardAttributes();
    renderSquares();
    renderPieces();
    renderHintArrow();
    renderFloatingDragPiece();
    renderPromotionPicker();
  }

  function selectPromotion(promo: 'q' | 'r' | 'b' | 'n'): void {
    if (!pendingPromotion) {
      return;
    }
    const { from, to, fromDrag } = pendingPromotion;
    pendingPromotion = null;
    selectedSquare = null;
    if (fromDrag) {
      lastDraggedMove = { from, to };
    }
    renderAll();
    props.onMove(from, to, promo);
  }

  function attemptMove(from: Square, to: Square, fromDrag: boolean): boolean {
    const targets = props.getLegalTargets(from);
    const target = targets.find((t) => t.to === to);
    if (!target) {
      return false;
    }
    const movingPiece = boardMap.get(from);
    if (target.isPromotion) {
      if (props.autoQueen) {
        if (fromDrag) {
          lastDraggedMove = { from, to };
        }
        props.onMove(from, to, 'q');
      } else {
        pendingPromotion = {
          from,
          to,
          color: movingPiece?.color ?? activeColor,
          fromDrag,
        };
        renderAll();
      }
    } else {
      if (fromDrag) {
        lastDraggedMove = { from, to };
      }
      props.onMove(from, to);
    }
    return true;
  }

  function resolveSquareFromEvent(
    e: PointerEvent,
    rect: DOMRect,
    touchLiftY = 0,
  ): Square | null {
    const sq = pointerToSquare(
      e.clientX,
      e.clientY - touchLiftY,
      rect,
      props.orientation,
    );
    if (sq) {
      return sq;
    }
    if (rect.width === 0) {
      const target = e.target as HTMLElement | null;
      const el = target?.closest?.('[data-square]');
      return el?.getAttribute('data-square') ?? null;
    }
    return null;
  }

  function updateDragHoverClasses(
    prevHover: Square | null,
    nextHover: Square | null,
  ): void {
    if (prevHover === nextHover) {
      return;
    }
    if (prevHover) {
      const prevCell = cellBySquare.get(prevHover);
      if (prevCell) {
        prevCell.el.classList.remove('is-drag-hover', 'is-legal-hover');
      }
    }
    if (nextHover) {
      const nextCell = cellBySquare.get(nextHover);
      if (nextCell) {
        nextCell.el.classList.add('is-drag-hover');
        nextCell.el.classList.toggle(
          'is-legal-hover',
          legalTargetMap.has(nextHover),
        );
      }
    }
  }

  const handlePointerDown = (e: PointerEvent): void => {
    if (!props.interactive || pendingPromotion !== null) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    if (dragState !== null) {
      return;
    }

    const rect = boardEl.getBoundingClientRect();
    const square = resolveSquareFromEvent(e, rect);
    if (!square) {
      if (selectedSquare !== null) {
        selectedSquare = null;
        renderAll();
      }
      return;
    }

    // 1. Tap-to-move destination when a piece is already selected
    if (selectedSquare && legalTargetMap.has(square)) {
      const source = selectedSquare;
      selectedSquare = null;
      const moved = attemptMove(source, square, false);
      if (moved) {
        if (pendingPromotion === null) {
          renderAll();
        }
        return;
      }
    }

    // 2. Selecting / starting drag on a piece belonging to the side to move
    const piece = boardMap.get(square);
    if (piece && piece.color === activeColor) {
      const wasAlreadySelected = selectedSquare === square;
      selectedSquare = square;
      dragState = {
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        from: square,
        piece: { type: piece.type, color: piece.color },
        startX: e.clientX,
        startY: e.clientY,
        currentX: e.clientX,
        currentY: e.clientY,
        isDragging: false,
        hoverSquare: square,
        wasAlreadySelected,
        boardRect: rect,
      };
      try {
        boardEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore environments without pointer capture
      }
      renderAll();
      return;
    }

    // 3. Tapped empty invalid square or non-capturable opponent piece -> deselect
    if (selectedSquare !== null) {
      selectedSquare = null;
      renderAll();
    }
  };

  const handlePointerMove = (e: PointerEvent): void => {
    if (!dragState || dragState.pointerId !== e.pointerId) {
      return;
    }
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const wasDragging = dragState.isDragging;
    const isDragging =
      wasDragging || Math.hypot(dx, dy) > DRAG_THRESHOLD_PX;

    const squareSize = dragState.boardRect.width / 8;
    const touchLiftY =
      isDragging && dragState.pointerType === 'touch' ? squareSize * 0.3 : 0;
    const nextHover = pointerToSquare(
      e.clientX,
      e.clientY - touchLiftY,
      dragState.boardRect,
      props.orientation,
    );

    const prevHover = dragState.hoverSquare;
    dragState.currentX = e.clientX;
    dragState.currentY = e.clientY;
    dragState.isDragging = isDragging;
    dragState.hoverSquare = nextHover;

    if (!wasDragging && isDragging) {
      // Transitioned from tap-armed to active drag: hide origin piece & show floating drag piece
      renderBoardAttributes();
      for (const rec of pieceNodes.values()) {
        if (rec.entity.square === dragState.from) {
          rec.el.classList.add('no-transition', 'is-drag-origin');
        }
      }
      updateDragHoverClasses(null, nextHover);
      renderFloatingDragPiece();
    } else if (isDragging) {
      updateDragHoverClasses(prevHover, nextHover);
      renderFloatingDragPiece();
    }
  };

  const handlePointerUp = (e: PointerEvent): void => {
    if (!dragState || dragState.pointerId !== e.pointerId) {
      return;
    }
    try {
      if (boardEl.hasPointerCapture(e.pointerId)) {
        boardEl.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    const ds = dragState;
    dragState = null;

    if (ds.isDragging) {
      const squareSize = ds.boardRect.width / 8;
      const touchLiftY = ds.pointerType === 'touch' ? squareSize * 0.3 : 0;
      const dropSquare =
        pointerToSquare(
          e.clientX,
          e.clientY - touchLiftY,
          ds.boardRect,
          props.orientation,
        ) ?? ds.hoverSquare;

      if (dropSquare && dropSquare !== ds.from) {
        const moved = attemptMove(ds.from, dropSquare, true);
        if (moved) {
          selectedSquare = null;
          renderAll();
          return;
        }
        // Dropped on illegal square -> snap back & clear selection
        selectedSquare = null;
        renderAll();
        return;
      }

      // Dropped back onto origin square -> keep selected for tap-to-move
      selectedSquare = ds.from;
      renderAll();
      return;
    }

    // Minimal movement (tap): toggle off if already selected, else keep selected
    if (ds.wasAlreadySelected) {
      selectedSquare = null;
    } else {
      selectedSquare = ds.from;
    }
    renderAll();
  };

  const handlePointerCancel = (e: PointerEvent): void => {
    if (!dragState || dragState.pointerId !== e.pointerId) {
      return;
    }
    try {
      if (boardEl.hasPointerCapture(e.pointerId)) {
        boardEl.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    dragState = null;
    renderAll();
  };

  const handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  const handlePromoBackdropPointerDown = (e: PointerEvent): void => {
    e.stopPropagation();
  };

  const handlePromoBackdropClick = (e: MouseEvent): void => {
    e.stopPropagation();
    if (pendingPromotion !== null) {
      pendingPromotion = null;
      renderAll();
    }
  };

  const handlePromoMenuClick = (e: MouseEvent): void => {
    e.stopPropagation();
  };

  const handleWindowKeyDown = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') {
      return;
    }
    if (pendingPromotion !== null) {
      pendingPromotion = null;
      renderAll();
    } else if (selectedSquare !== null) {
      selectedSquare = null;
      renderAll();
    }
  };

  boardEl.addEventListener('pointerdown', handlePointerDown);
  boardEl.addEventListener('pointermove', handlePointerMove);
  boardEl.addEventListener('pointerup', handlePointerUp);
  boardEl.addEventListener('pointercancel', handlePointerCancel);
  boardEl.addEventListener('contextmenu', handleContextMenu);
  promoBackdropEl.addEventListener('pointerdown', handlePromoBackdropPointerDown);
  promoBackdropEl.addEventListener('click', handlePromoBackdropClick);
  promoMenuEl.addEventListener('click', handlePromoMenuClick);
  window.addEventListener('keydown', handleWindowKeyDown);

  // Initial render
  renderAll();

  return {
    update(nextProps: ChessBoardProps): void {
      if (destroyed) {
        return;
      }
      const fenChanged = nextProps.fen !== props.fen;
      const orientationChanged = nextProps.orientation !== props.orientation;
      const becameNonInteractive = props.interactive && !nextProps.interactive;
      const prevEntities = entities;

      props = { ...nextProps };

      if (fenChanged) {
        const parsed = parseFen(props.fen);
        boardMap = parsed.boardMap;
        activeColor = parsed.activeColor;
        selectedSquare = null;
        dragState = null;
        pendingPromotion = null;
      } else if (becameNonInteractive) {
        selectedSquare = null;
        dragState = null;
        pendingPromotion = null;
      }

      if (fenChanged || orientationChanged) {
        reconcileEntities(
          prevEntities,
          boardMap,
          orientationChanged,
          fenChanged,
        );
        if (fenChanged) {
          lastDraggedMove = null;
        }
      }

      renderAll();
    },

    destroy(): void {
      if (destroyed) {
        return;
      }
      destroyed = true;
      if (pendingRafId !== null) {
        window.cancelAnimationFrame(pendingRafId);
        pendingRafId = null;
      }
      boardEl.removeEventListener('pointerdown', handlePointerDown);
      boardEl.removeEventListener('pointermove', handlePointerMove);
      boardEl.removeEventListener('pointerup', handlePointerUp);
      boardEl.removeEventListener('pointercancel', handlePointerCancel);
      boardEl.removeEventListener('contextmenu', handleContextMenu);
      promoBackdropEl.removeEventListener(
        'pointerdown',
        handlePromoBackdropPointerDown,
      );
      promoBackdropEl.removeEventListener('click', handlePromoBackdropClick);
      promoMenuEl.removeEventListener('click', handlePromoMenuClick);
      window.removeEventListener('keydown', handleWindowKeyDown);
      pieceNodes.clear();
      cellBySquare.clear();
      boardEl.remove();
    },
  };
}
