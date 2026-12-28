import type { PieceColor, PieceSetId, PieceType } from '../types/chess';

interface Palette {
  fill: string;
  stroke: string;
  detail: string;
  accent: string;
}

const STAUNTON_WHITE: Palette = {
  fill: '#fcfbf7',
  stroke: '#1b1a17',
  detail: '#1b1a17',
  accent: '#1b1a17',
};

const STAUNTON_BLACK: Palette = {
  fill: '#232220',
  stroke: '#0f0e0d',
  detail: '#e8e4da',
  accent: '#f2efe8',
};

const MINIMALIST_WHITE: Palette = {
  fill: '#ffffff',
  stroke: '#1e242d',
  detail: '#1e242d',
  accent: '#1e242d',
};

const MINIMALIST_BLACK: Palette = {
  fill: '#1e232a',
  stroke: '#0d1014',
  detail: '#e9eef4',
  accent: '#f5f8fb',
};

function renderStauntonInner(type: PieceType, color: PieceColor): string {
  const p = color === 'w' ? STAUNTON_WHITE : STAUNTON_BLACK;
  const isWhite = color === 'w';

  switch (type) {
    case 'p':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M 11.5 39.5 C 11.5 36.2 14.5 34.4 22.5 34.4 C 30.5 34.4 33.5 36.2 33.5 39.5 Z"/>
  <path d="M 14.8 34.6 C 17.4 31.2 18.6 26.8 18.8 22.2 L 26.2 22.2 C 26.4 26.8 27.6 31.2 30.2 34.6 Z"/>
  <path d="M 16.5 22.2 C 16.5 20.1 19 19 22.5 19 C 26 19 28.5 20.1 28.5 22.2 Z"/>
  <circle cx="22.5" cy="14" r="4.8"/>
  <path d="M 14.5 37.2 Q 22.5 35.8 30.5 37.2" fill="none" stroke="${p.detail}" stroke-width="${isWhite ? '1.1' : '1.15'}" opacity="${isWhite ? '0.65' : '0.85'}"/>${
        isWhite
          ? ''
          : `
  <path d="M 18.2 21.1 Q 22.5 20.2 26.8 21.1" fill="none" stroke="${p.detail}" stroke-width="1.05" opacity="0.85"/>
  <path d="M 20.1 11.9 A 3.1 3.1 0 0 1 24.4 11.5" fill="none" stroke="${p.accent}" stroke-width="1.05" opacity="0.7"/>`
      }
</g>`;

    case 'r':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M 9 39.5 L 36 39.5 L 36 36.2 L 9 36.2 Z"/>
  <path d="M 11.5 36.2 L 11.5 32.5 L 33.5 32.5 L 33.5 36.2 Z"/>
  <path d="M 12.2 32.5 L 14.8 29.4 L 30.2 29.4 L 32.8 32.5 Z"/>
  <path d="M 14.8 29.4 L 14.8 17.4 L 30.2 17.4 L 30.2 29.4 Z"/>
  <path d="M 14.8 17.4 L 11.5 14.4 L 33.5 14.4 L 30.2 17.4 Z"/>
  <path d="M 11.5 14.4 L 11.5 9.2 L 15.8 9.2 L 15.8 11.8 L 20.2 11.8 L 20.2 9.2 L 24.8 9.2 L 24.8 11.8 L 29.2 11.8 L 29.2 9.2 L 33.5 9.2 L 33.5 14.4 Z"/>
  <line x1="12.5" y1="14.4" x2="32.5" y2="14.4" stroke="${p.detail}" stroke-width="${isWhite ? '1.1' : '1.15'}"/>
  <line x1="15.4" y1="17.4" x2="29.6" y2="17.4" stroke="${p.detail}" stroke-width="${isWhite ? '1.1' : '1.15'}"/>
  <line x1="15.4" y1="29.4" x2="29.6" y2="29.4" stroke="${p.detail}" stroke-width="${isWhite ? '1.1' : '1.15'}"/>
  <line x1="12.5" y1="32.5" x2="32.5" y2="32.5" stroke="${p.detail}" stroke-width="${isWhite ? '1.1' : '1.15'}"/>
  <line x1="10.5" y1="36.2" x2="34.5" y2="36.2" stroke="${p.detail}" stroke-width="${isWhite ? '1.1' : '1.15'}"/>
</g>`;

    case 'n':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M 9.8 39.5 L 35.2 39.5 L 35.2 36.2 C 31.5 34.8 13.5 34.8 9.8 36.2 Z"/>
  <path d="M 13.8 35.4 C 14.2 30.2 16.2 26.8 20.6 24.4 C 18.8 24.6 15.8 25.4 13.4 25.5 C 11.4 25.6 10.1 24.4 9.9 22.8 C 9.7 21.5 10.6 20.1 12.1 18.7 C 14.2 16.8 15.6 14.4 17.6 12.2 L 18.4 8.2 C 20.4 9.1 21.8 10.2 22.6 11.3 C 24 10.2 25.6 9.3 26.8 9 C 26.8 10.7 26.5 12 26.2 12.7 C 31.4 14.6 35.3 20.8 34.4 35.4 Z"/>
  <path d="M 20.6 24.4 C 22.5 23.1 23.8 21.4 24.1 19.6" fill="none" stroke="${p.detail}" stroke-width="1.25"/>
  <circle cx="17.6" cy="15.8" r="1.15" fill="${p.detail}" stroke="none"/>
  <circle cx="12.1" cy="21.9" r="0.85" fill="${p.detail}" stroke="none"/>
  <path d="M 25.8 14.4 C 29.8 16.7 32.1 22.1 31.5 33.4" fill="none" stroke="${p.detail}" stroke-width="${isWhite ? '1.15' : '1.25'}" opacity="${isWhite ? '0.6' : '0.9'}"/>
  <path d="M 11.5 37.3 Q 22.5 36.1 33.5 37.3" fill="none" stroke="${p.detail}" stroke-width="1.1" opacity="${isWhite ? '0.65' : '0.85'}"/>
</g>`;

    case 'b':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M 9 37.2 C 12.6 36.1 18.8 37.6 22.5 35.4 C 26.2 37.6 32.4 36.1 36 37.2 C 36 37.2 37.5 38 38.4 39.2 C 37.6 40.1 36.5 40.2 35.1 39.7 C 31.8 38.7 26.2 40.1 22.5 38.4 C 18.8 40.1 13.2 38.7 9.9 39.7 C 8.5 40.2 7.4 40.1 6.6 39.2 C 7.5 38 9 37.2 9 37.2 Z"/>
  <path d="M 15 32.8 C 17.5 35.2 27.5 35.2 30 32.8 C 30.5 31.2 30 30.1 30 30.1 L 15 30.1 C 15 30.1 14.5 31.2 15 32.8 Z"/>
  <path d="M 15 30.1 C 12.2 27.3 12.5 22.4 15.4 18.4 C 17.5 15.4 20.1 12.8 22.5 11.2 C 24.9 12.8 27.5 15.4 29.6 18.4 C 32.5 22.4 32.8 27.3 30 30.1 Z"/>
  <circle cx="22.5" cy="8.4" r="2.5"/>
  <path d="M 17.5 27.2 Q 22.5 25.8 27.5 27.2" fill="none" stroke="${p.detail}" stroke-width="1.2"/>
  <path d="M 15.8 30.2 Q 22.5 28.9 29.2 30.2" fill="none" stroke="${p.detail}" stroke-width="1.15"/>
  <path d="M 22.5 16.2 L 22.5 21.8 M 19.7 19 L 25.3 19" fill="none" stroke="${p.detail}" stroke-width="1.45"/>
  <path d="M 26.8 14.6 L 23.4 18.2" fill="none" stroke="${p.detail}" stroke-width="1.35"/>
</g>`;

    case 'q':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="6.5" cy="12.2" r="2.1"/>
  <circle cx="14" cy="9.2" r="2.1"/>
  <circle cx="22.5" cy="7.8" r="2.2"/>
  <circle cx="31" cy="9.2" r="2.1"/>
  <circle cx="38.5" cy="12.2" r="2.1"/>
  <path d="M 9.2 28.5 C 17.7 26.8 27.3 26.8 35.8 28.5 L 38 14.4 L 31.1 24.4 L 30.8 11.5 L 25.6 23.6 L 22.5 10.2 L 19.4 23.6 L 14.2 11.5 L 13.9 24.4 L 7 14.4 Z"/>
  <path d="M 9.2 28.5 C 9.2 30.5 10.7 30.8 11.7 32.8 C 12.7 34.2 12.7 35 12.2 36.2 C 10.7 37.2 10.7 38.6 10.7 38.6 C 17.5 40.2 27.5 40.2 34.3 38.6 C 34.3 38.6 34.3 37.2 32.8 36.2 C 32.3 35 32.3 34.2 33.3 32.8 C 34.3 30.8 35.8 30.5 35.8 28.5 C 27.3 26.8 17.7 26.8 9.2 28.5 Z"/>
  <path d="M 11.5 30.3 C 18.2 28.8 26.8 28.8 33.5 30.3" fill="none" stroke="${p.detail}" stroke-width="1.2"/>
  <path d="M 12.6 33.4 C 18.6 32.1 26.4 32.1 32.4 33.4" fill="none" stroke="${p.detail}" stroke-width="1.15"/>
  <path d="M 12.1 36.6 C 18.5 35.3 26.5 35.3 32.9 36.6" fill="none" stroke="${p.detail}" stroke-width="1.15"/>
</g>`;

    case 'k':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M 22.5 11.8 L 22.5 5.4 M 19.6 7.8 L 25.4 7.8" fill="none" stroke-width="2.1"/>${
        isWhite
          ? ''
          : `
  <path d="M 22.5 11.2 L 22.5 5.9 M 20.1 7.8 L 24.9 7.8" fill="none" stroke="${p.detail}" stroke-width="0.85" opacity="0.85"/>`
      }
  <path d="M 22.5 25.5 C 22.5 25.5 26.8 18.2 25.4 14.9 C 24.8 13.6 23.6 12.5 22.5 12.5 C 21.4 12.5 20.2 13.6 19.6 14.9 C 18.2 18.2 22.5 25.5 22.5 25.5 Z"/>
  <path d="M 11.8 30.2 C 6.4 26.8 6.4 19.2 11.4 15.8 C 15.2 13.3 20.5 15.6 22.5 21.2 C 24.5 15.6 29.8 13.3 33.6 15.8 C 38.6 19.2 38.6 26.8 33.2 30.2 Z"/>
  <path d="M 22.5 21.2 L 22.5 29.8" fill="none" stroke="${p.detail}" stroke-width="1.25"/>${
        isWhite
          ? ''
          : `
  <path d="M 12.6 27.6 C 9.4 24.9 9.5 19.8 12.9 17.7 C 15.6 16 19.4 17.5 21.2 21.8 M 32.4 27.6 C 35.6 24.9 35.5 19.8 32.1 17.7 C 29.4 16 25.6 17.5 23.8 21.8" fill="none" stroke="${p.detail}" stroke-width="1.15" opacity="0.88"/>`
      }
  <path d="M 11.5 37.5 C 17 40.3 28 40.3 33.5 37.5 L 33.5 30.2 C 28 28.4 17 28.4 11.5 30.2 Z"/>
  <path d="M 11.8 30.6 C 17.2 28.8 27.8 28.8 33.2 30.6" fill="none" stroke="${p.detail}" stroke-width="1.2"/>
  <path d="M 11.8 33.8 C 17.2 32.1 27.8 32.1 33.2 33.8" fill="none" stroke="${p.detail}" stroke-width="1.2"/>
  <path d="M 11.8 36.8 C 17.2 35.2 27.8 35.2 33.2 36.8" fill="none" stroke="${p.detail}" stroke-width="1.2"/>
</g>`;
  }
}

function renderMinimalistInner(type: PieceType, color: PieceColor): string {
  const p = color === 'w' ? MINIMALIST_WHITE : MINIMALIST_BLACK;
  const isWhite = color === 'w';
  const strokeW = isWhite ? '1.6' : '1.4';

  switch (type) {
    case 'p':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round">
  <rect x="11" y="34.8" width="23" height="4.8" rx="2.2"/>
  <path d="M 14.5 34.8 L 19 20.5 L 26 20.5 L 30.5 34.8 Z"/>
  <circle cx="22.5" cy="14.5" r="5.1"/>
  <line x1="17.8" y1="20.5" x2="27.2" y2="20.5" stroke="${p.detail}" stroke-width="1.5"/>${
        isWhite
          ? ''
          : `
  <line x1="14" y1="37.2" x2="31" y2="37.2" stroke="${p.detail}" stroke-width="1.15" opacity="0.85"/>`
      }
</g>`;

    case 'r':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round">
  <rect x="10" y="34.6" width="25" height="5" rx="1.8"/>
  <path d="M 13.5 34.6 L 15 16.5 L 30 16.5 L 31.5 34.6 Z"/>
  <path d="M 11.5 16.5 L 11.5 9.2 L 16.5 9.2 L 16.5 12.6 L 20 12.6 L 20 9.2 L 25 9.2 L 25 12.6 L 28.5 12.6 L 28.5 9.2 L 33.5 9.2 L 33.5 16.5 Z"/>
  <line x1="14.5" y1="16.5" x2="30.5" y2="16.5" stroke="${p.detail}" stroke-width="1.35"/>${
        isWhite
          ? ''
          : `
  <line x1="13" y1="37.1" x2="32" y2="37.1" stroke="${p.detail}" stroke-width="1.15" opacity="0.85"/>`
      }
</g>`;

    case 'n':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round">
  <rect x="10" y="34.6" width="25" height="5" rx="1.8"/>
  <path d="M 13 34.6 L 16.5 24.5 L 19.8 22.2 L 12.4 23.4 L 10 19.6 L 18.2 12 L 19.5 7.8 L 24 10.6 C 30.2 12.4 33.8 18.2 32.5 34.6 Z"/>
  <circle cx="18.8" cy="15.8" r="1.35" fill="${p.detail}" stroke="none"/>
  <path d="M 24.2 13.8 C 28.2 15.8 30.2 20.6 29.6 31.8" fill="none" stroke="${p.detail}" stroke-width="1.3" opacity="${isWhite ? '0.55' : '0.88'}"/>${
        isWhite
          ? ''
          : `
  <line x1="13" y1="37.1" x2="32" y2="37.1" stroke="${p.detail}" stroke-width="1.15" opacity="0.85"/>`
      }
</g>`;

    case 'b':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round">
  <rect x="10" y="34.6" width="25" height="5" rx="1.8"/>
  <path d="M 13.5 34.6 C 12.5 25.5 14.5 16.5 22.5 10.8 C 30.5 16.5 32.5 25.5 31.5 34.6 Z"/>
  <circle cx="22.5" cy="7.8" r="2.5"/>
  <line x1="25.6" y1="15.6" x2="19.6" y2="23.4" stroke="${p.detail}" stroke-width="2"/>
  <line x1="15.2" y1="30.4" x2="29.8" y2="30.4" stroke="${p.detail}" stroke-width="1.3"/>${
        isWhite
          ? ''
          : `
  <line x1="13" y1="37.1" x2="32" y2="37.1" stroke="${p.detail}" stroke-width="1.15" opacity="0.85"/>`
      }
</g>`;

    case 'q':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round">
  <rect x="9.5" y="34.6" width="26" height="5" rx="1.8"/>
  <path d="M 12.5 34.6 L 8.5 14.4 L 15.8 22.8 L 22.5 11.4 L 29.2 22.8 L 36.5 14.4 L 32.5 34.6 Z"/>
  <circle cx="8.5" cy="12" r="2.2"/>
  <circle cx="22.5" cy="8.5" r="2.5"/>
  <circle cx="36.5" cy="12" r="2.2"/>
  <line x1="13.5" y1="30.2" x2="31.5" y2="30.2" stroke="${p.detail}" stroke-width="1.35"/>${
        isWhite
          ? ''
          : `
  <line x1="12.5" y1="37.1" x2="32.5" y2="37.1" stroke="${p.detail}" stroke-width="1.15" opacity="0.85"/>`
      }
</g>`;

    case 'k':
      return `<g fill="${p.fill}" stroke="${p.stroke}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round">
  <path d="M 22.5 12.5 L 22.5 5.2 M 18.8 8.2 L 26.2 8.2" fill="none" stroke="${p.stroke}" stroke-width="2.4"/>${
        isWhite
          ? ''
          : `
  <path d="M 22.5 11.8 L 22.5 5.8 M 19.5 8.2 L 25.5 8.2" fill="none" stroke="${p.detail}" stroke-width="0.95" opacity="0.85"/>`
      }
  <rect x="9.5" y="34.6" width="26" height="5" rx="1.8"/>
  <path d="M 12.8 34.6 L 9.5 19.2 C 9.5 14.6 13.6 12.4 17.5 13.5 L 22.5 15.8 L 27.5 13.5 C 31.4 12.4 35.5 14.6 35.5 19.2 L 32.2 34.6 Z"/>
  <line x1="22.5" y1="16.2" x2="22.5" y2="30" stroke="${p.detail}" stroke-width="1.35"/>
  <line x1="13.5" y1="30.2" x2="31.5" y2="30.2" stroke="${p.detail}" stroke-width="1.35"/>${
        isWhite
          ? ''
          : `
  <line x1="12.5" y1="37.1" x2="32.5" y2="37.1" stroke="${p.detail}" stroke-width="1.15" opacity="0.85"/>`
      }
</g>`;
  }
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

export function getPieceSvg(
  type: PieceType,
  color: PieceColor,
  set: PieceSetId,
  className?: string,
): string {
  const cls = className
    ? `chess-piece-svg ${escapeAttr(className.trim())}`
    : 'chess-piece-svg';
  const inner =
    set === 'minimalist'
      ? renderMinimalistInner(type, color)
      : renderStauntonInner(type, color);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="${cls}" data-piece-set="${set}" data-piece-color="${color}" data-piece-type="${type}" draggable="false" aria-hidden="true" focusable="false" style="pointer-events:none;user-select:none">${inner}</svg>`;
}
