export type PieceColor = 'w' | 'b';

export type TabId = 'games' | 'done' | 'favourites' | 'players';

export type PlayerTimeframe = 'week' | 'month3' | 'year' | 'all';

export type SquareColorOption = {
  id: string;
  name: string;
  color: string;
};

export type PieceColorPalette = {
  id: string;
  name: string;
  whiteColor: string;
  blackColor: string;
  whiteShadow: string;
  blackShadow: string;
};

export type MoveClass =
  | 'Brilliant'
  | 'Great'
  | 'Best'
  | 'Excellent'
  | 'Good'
  | 'Book'
  | 'Inaccuracy'
  | 'Mistake'
  | 'Blunder'
  | 'Miss';

export type EvalScore = {
  raw: string;
  cp: number;
  mate: number | null;
  display: string;
};

export type GameMove = {
  ply: number;
  moveNumber: number;
  color: PieceColor;
  san: string;
  from: string;
  to: string;
  piece: string;
  captured?: string;
  promotion?: string;
  flags: string;
  gaveCheck: boolean;
  checkmate: boolean;
  fenAfter: string;
  evalBefore: EvalScore | null;
  evalAfter: EvalScore | null;
  evalSource: 'pgn' | 'local' | 'none';
  classification: MoveClass;
  why: string;
  verdict: string;
  coach: string;
  pgnComment?: string;
  pgnNag?: string;
  bestHint?: string;
};

export type GameSummary = {
  whiteAccuracy: number;
  blackAccuracy: number;
  counts: Record<MoveClass, number>;
  whiteCounts: Record<MoveClass, number>;
  blackCounts: Record<MoveClass, number>;
  keyMoments: {
    ply: number;
    classification: MoveClass;
    san: string;
    moveNumber: number;
    color: PieceColor;
  }[];
};

export type Game = {
  id: string;
  event: string;
  site: string;
  location: string;
  date: string;
  round: string;
  white: string;
  black: string;
  whiteElo: string;
  blackElo: string;
  result: string;
  eco: string;
  opening: string;
  timeControl: string;
  broadcastName: string;
  broadcastUrl: string;
  gameUrl: string;
  initialFen: string;
  finalFen: string;
  lastMove?: { from: string; to: string; san: string };
  lastEval?: EvalScore | null;
  moves: GameMove[];
  analyzed: boolean;
  summary?: GameSummary;
};

export type BoardTheme = {
  id: string;
  name: string;
  light: string;
  dark: string;
  highlight: string;
  lastMove: string;
  selected: string;
  border: string;
};

export type PieceStyle = {
  id: string;
  name: string;
  glyphs: Record<PieceColor, Record<string, string>>;
  imageBase?: string;
  whiteColor: string;
  blackColor: string;
  whiteShadow: string;
  blackShadow: string;
  fontScale: number;
};

export type BroadcastRound = {
  id: string;
  name: string;
  slug?: string;
  url?: string;
  startsAt?: number;
  finished?: boolean;
  finishedAt?: number;
};

export type BroadcastTour = {
  id: string;
  name: string;
  slug?: string;
  url?: string;
  tier?: number;
  group?: string;
  dates?: number[];
  info?: {
    location?: string;
    tc?: string;
    format?: string;
    website?: string;
  };
  rounds?: BroadcastRound[];
  defaultRoundId?: string;
};

export type BroadcastEntry = {
  tour: BroadcastTour;
  rounds?: BroadcastRound[];
  defaultRoundId?: string;
  group?: string;
};

export type TournamentOption = {
  id: string;
  name: string;
  location: string;
  group?: string;
  roundCount: number;
  live: boolean;
  tour: BroadcastTour;
  needsRoundDetails?: boolean;
};

export type PlayerTournamentCheck = {
  id: string;
  name: string;
  status: 'waiting' | 'checking' | 'checked';
  matches: number;
};
