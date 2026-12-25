import { BoardTheme, PieceColorPalette, PieceStyle, SquareColorOption } from './types';

export const boardThemes: BoardTheme[] = [
  {
    id: 'green',
    name: 'Classic Green',
    light: '#eeeed2',
    dark: '#769656',
    highlight: '#f6f669',
    lastMove: 'rgba(246, 246, 105, 0.55)',
    selected: 'rgba(255, 196, 0, 0.65)',
    border: '#3d4a33',
  },
  {
    id: 'wood',
    name: 'Walnut Wood',
    light: '#f0d9b5',
    dark: '#b58863',
    highlight: '#f7d36b',
    lastMove: 'rgba(247, 211, 107, 0.62)',
    selected: 'rgba(255, 144, 48, 0.6)',
    border: '#5c3d24',
  },
  {
    id: 'ocean',
    name: 'Ocean Blue',
    light: '#dee3e6',
    dark: '#8ca2ad',
    highlight: '#ffe066',
    lastMove: 'rgba(255, 224, 102, 0.62)',
    selected: 'rgba(64, 158, 255, 0.55)',
    border: '#3a4a54',
  },
  {
    id: 'tournament',
    name: 'Tournament Blue',
    light: '#eeeed2',
    dark: '#4b7399',
    highlight: '#f6f669',
    lastMove: 'rgba(246, 246, 105, 0.6)',
    selected: 'rgba(255, 145, 0, 0.65)',
    border: '#2c4057',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    light: '#c9ccd4',
    dark: '#5b6170',
    highlight: '#ffd166',
    lastMove: 'rgba(255, 209, 102, 0.6)',
    selected: 'rgba(64, 224, 208, 0.55)',
    border: '#262a33',
  },
  {
    id: 'coral',
    name: 'Coral Reef',
    light: '#fbe9d0',
    dark: '#c96f5b',
    highlight: '#ffe066',
    lastMove: 'rgba(255, 224, 102, 0.62)',
    selected: 'rgba(255, 255, 255, 0.5)',
    border: '#6a342a',
  },
];

const solidWhite = {
  k: '\u265A',
  q: '\u265B',
  r: '\u265C',
  b: '\u265D',
  n: '\u265E',
  p: '\u265F',
};

const outlineWhite = {
  k: '\u2654',
  q: '\u2655',
  r: '\u2656',
  b: '\u2657',
  n: '\u2658',
  p: '\u2659',
};

const solidBlack = {
  k: '\u265A',
  q: '\u265B',
  r: '\u265C',
  b: '\u265D',
  n: '\u265E',
  p: '\u265F',
};

const letterPieces = {
  k: 'K',
  q: 'Q',
  r: 'R',
  b: 'B',
  n: 'N',
  p: 'P',
};

export const pieceStyles: PieceStyle[] = [
  {
    id: 'classic',
    name: 'Chess.com',
    glyphs: { w: solidWhite, b: solidBlack },
    imageBase: 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150',
    whiteColor: '#fbfaf4',
    blackColor: '#181818',
    whiteShadow: 'rgba(0, 0, 0, 0.55)',
    blackShadow: 'rgba(255, 255, 255, 0.22)',
    fontScale: 1,
  },
  {
    id: 'outline',
    name: 'Outline',
    glyphs: { w: outlineWhite, b: solidBlack },
    whiteColor: '#ffffff',
    blackColor: '#101010',
    whiteShadow: 'rgba(0, 0, 0, 0.65)',
    blackShadow: 'rgba(255, 255, 255, 0.25)',
    fontScale: 1.02,
  },
  {
    id: 'letters',
    name: 'Letters',
    glyphs: { w: letterPieces, b: letterPieces },
    whiteColor: '#ffffff',
    blackColor: '#111111',
    whiteShadow: 'rgba(0, 0, 0, 0.75)',
    blackShadow: 'rgba(255, 255, 255, 0.3)',
    fontScale: 0.72,
  },
  {
    id: 'neo',
    name: 'Neo Bold',
    glyphs: { w: solidWhite, b: solidBlack },
    whiteColor: '#e8f4ff',
    blackColor: '#0d1b2a',
    whiteShadow: 'rgba(20, 60, 110, 0.8)',
    blackShadow: 'rgba(140, 200, 255, 0.5)',
    fontScale: 1.04,
  },
];

export const lightSquareOptions: SquareColorOption[] = [
  { id: 'ivory', name: 'Ivory', color: '#eeeed2' },
  { id: 'cream', name: 'Cream', color: '#f0d9b5' },
  { id: 'paper', name: 'Paper', color: '#f7f7f2' },
  { id: 'ice', name: 'Ice', color: '#dee3e6' },
  { id: 'sand', name: 'Sand', color: '#fbe9d0' },
  { id: 'mist', name: 'Mist', color: '#c9ccd4' },
  { id: 'mint', name: 'Mint', color: '#e4efd8' },
  { id: 'rose', name: 'Rose', color: '#f6dfe0' },
];

export const darkSquareOptions: SquareColorOption[] = [
  { id: 'forest', name: 'Forest', color: '#769656' },
  { id: 'walnut', name: 'Walnut', color: '#b58863' },
  { id: 'ocean', name: 'Ocean', color: '#4b7399' },
  { id: 'slate', name: 'Slate', color: '#5b6170' },
  { id: 'coral', name: 'Coral', color: '#c96f5b' },
  { id: 'plum', name: 'Plum', color: '#7b5a84' },
  { id: 'teal', name: 'Teal', color: '#3f7c78' },
  { id: 'charcoal', name: 'Charcoal', color: '#4a4f59' },
];

export const pieceColorPalettes: PieceColorPalette[] = [
  {
    id: 'classic',
    name: 'Classic',
    whiteColor: '#fbfaf4',
    blackColor: '#181818',
    whiteShadow: 'rgba(0, 0, 0, 0.55)',
    blackShadow: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'ocean',
    name: 'Ocean',
    whiteColor: '#eaf6ff',
    blackColor: '#0f2a44',
    whiteShadow: 'rgba(10, 40, 80, 0.65)',
    blackShadow: 'rgba(120, 200, 255, 0.38)',
  },
  {
    id: 'forest',
    name: 'Forest',
    whiteColor: '#f5f7e8',
    blackColor: '#17351f',
    whiteShadow: 'rgba(20, 50, 20, 0.6)',
    blackShadow: 'rgba(160, 220, 150, 0.34)',
  },
  {
    id: 'sunset',
    name: 'Sunset',
    whiteColor: '#fff4e6',
    blackColor: '#4a1e12',
    whiteShadow: 'rgba(80, 25, 10, 0.55)',
    blackShadow: 'rgba(255, 180, 120, 0.42)',
  },
  {
    id: 'royal',
    name: 'Royal',
    whiteColor: '#f4efff',
    blackColor: '#2a174f',
    whiteShadow: 'rgba(40, 10, 80, 0.6)',
    blackShadow: 'rgba(200, 160, 255, 0.4)',
  },
  {
    id: 'ice',
    name: 'Ice',
    whiteColor: '#f7fdff',
    blackColor: '#102b33',
    whiteShadow: 'rgba(0, 50, 65, 0.55)',
    blackShadow: 'rgba(140, 230, 240, 0.38)',
  },
];

export const classColors: Record<string, string> = {
  Brilliant: '#1baca6',
  Great: '#5c8bb0',
  Best: '#81b64c',
  Excellent: '#96bc4b',
  Good: '#96af8b',
  Book: '#a88865',
  Inaccuracy: '#f7c631',
  Mistake: '#ffa459',
  Blunder: '#fa412d',
  Miss: '#ff7769',
};

export const classGlyphs: Record<string, string> = {
  Brilliant: '!!',
  Great: '!',
  Best: '\u2605',
  Excellent: '\u2713',
  Good: '\u2713',
  Book: '\u265F',
  Inaccuracy: '?!',
  Mistake: '?',
  Blunder: '??',
  Miss: 'X',
};

export const classRank: Record<string, number> = {
  Brilliant: 10,
  Great: 9,
  Best: 8,
  Excellent: 7,
  Good: 6,
  Book: 5,
  Inaccuracy: 4,
  Mistake: 3,
  Blunder: 2,
  Miss: 1,
};

export const evalToText = (cp: number, mate: number | null = null): string => {
  if (mate != null) {
    return mate > 0 ? `M${mate}` : `M-${Math.abs(mate)}`;
  }
  const v = cp / 100;
  if (Math.abs(v) < 0.05) return '0.0';
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
};
