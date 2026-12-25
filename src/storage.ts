import AsyncStorage from '@react-native-async-storage/async-storage';
import { Game, PlayerTimeframe, TabId } from './types';

export type PersistedSettings = {
  boardThemeId: string;
  pieceStyleId: string;
  pieceColorId: string;
  lightSquareId: string | null;
  darkSquareId: string | null;
  showCoords: boolean;
};

export type PersistedState = {
  settings: PersistedSettings;
  activeTab: TabId;
  selectedTournamentId: string | null;
  search: string;
  playerSearch: string;
  playerTimeframe: PlayerTimeframe;
  favourites: Record<string, Game>;
  done: Record<string, Game>;
  lastGame: Game | null;
  lastPly: number | null;
  lastFlipped: boolean;
};

export const DEFAULT_SETTINGS: PersistedSettings = {
  boardThemeId: 'green',
  pieceStyleId: 'classic',
  pieceColorId: 'classic',
  lightSquareId: null,
  darkSquareId: null,
  showCoords: true,
};

export const createDefaultPersistedState = (): PersistedState => ({
  settings: { ...DEFAULT_SETTINGS },
  activeTab: 'games',
  selectedTournamentId: null,
  search: '',
  playerSearch: '',
  playerTimeframe: 'month3',
  favourites: {},
  done: {},
  lastGame: null,
  lastPly: null,
  lastFlipped: false,
});

const STORAGE_KEY = '@bandauchess/state/v1';

const compactGame = (game: Game): Game => ({
  ...game,
  analyzed: false,
  moves: game.moves.map((move) => ({
    ...move,
    why: '',
    verdict: '',
    coach: '',
  })),
});

const compactRecord = (games: Record<string, Game>): Record<string, Game> => {
  const next: Record<string, Game> = {};
  Object.keys(games).forEach((id) => {
    next[id] = compactGame(games[id]);
  });
  return next;
};

const isGame = (value: unknown): value is Game => {
  if (!value || typeof value !== 'object') return false;
  const game = value as Partial<Game>;
  return (
    typeof game.id === 'string' &&
    typeof game.white === 'string' &&
    typeof game.black === 'string' &&
    Array.isArray(game.moves)
  );
};

const normalizeGameRecord = (value: unknown): Record<string, Game> => {
  const next: Record<string, Game> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return next;
  Object.keys(value as Record<string, unknown>).forEach((key) => {
    const game = (value as Record<string, unknown>)[key];
    if (isGame(game)) next[key] = compactGame(game);
  });
  return next;
};

const normalizeSettings = (value: unknown): PersistedSettings => {
  if (!value || typeof value !== 'object') return { ...DEFAULT_SETTINGS };
  const raw = value as Partial<PersistedSettings>;
  return {
    boardThemeId:
      typeof raw.boardThemeId === 'string'
        ? raw.boardThemeId
        : DEFAULT_SETTINGS.boardThemeId,
    pieceStyleId:
      typeof raw.pieceStyleId === 'string'
        ? raw.pieceStyleId
        : DEFAULT_SETTINGS.pieceStyleId,
    pieceColorId:
      typeof raw.pieceColorId === 'string'
        ? raw.pieceColorId
        : DEFAULT_SETTINGS.pieceColorId,
    lightSquareId:
      typeof raw.lightSquareId === 'string' ? raw.lightSquareId : null,
    darkSquareId:
      typeof raw.darkSquareId === 'string' ? raw.darkSquareId : null,
    showCoords:
      typeof raw.showCoords === 'boolean'
        ? raw.showCoords
        : DEFAULT_SETTINGS.showCoords,
  };
};

const normalizeTab = (value: unknown): TabId => {
  if (
    value === 'done' ||
    value === 'favourites' ||
    value === 'players' ||
    value === 'games'
  ) {
    return value;
  }
  return 'games';
};

const normalizePlayerTimeframe = (value: unknown): PlayerTimeframe => {
  if (
    value === 'week' ||
    value === 'month3' ||
    value === 'year' ||
    value === 'all'
  ) {
    return value;
  }
  return 'month3';
};

export const loadPersistedState = async (): Promise<PersistedState> => {
  const defaults = createDefaultPersistedState();
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedState> | null;
    if (!parsed || typeof parsed !== 'object') return defaults;
    const rawLastGame = parsed.lastGame;
    const lastGame = isGame(rawLastGame) ? compactGame(rawLastGame) : null;
    return {
      settings: normalizeSettings(parsed.settings),
      activeTab: normalizeTab(parsed.activeTab),
      selectedTournamentId:
        typeof parsed.selectedTournamentId === 'string'
          ? parsed.selectedTournamentId
          : null,
      search: typeof parsed.search === 'string' ? parsed.search : '',
      playerSearch:
        typeof parsed.playerSearch === 'string' ? parsed.playerSearch : '',
      playerTimeframe: normalizePlayerTimeframe(parsed.playerTimeframe),
      favourites: normalizeGameRecord(parsed.favourites),
      done: normalizeGameRecord(parsed.done),
      lastGame,
      lastPly:
        typeof parsed.lastPly === 'number' && Number.isFinite(parsed.lastPly)
          ? Math.max(0, Math.floor(parsed.lastPly))
          : null,
      lastFlipped: parsed.lastFlipped === true,
    };
  } catch {
    return defaults;
  }
};

export const savePersistedState = async (state: PersistedState): Promise<void> => {
  try {
    const compact: PersistedState = {
      ...state,
      favourites: compactRecord(state.favourites),
      done: compactRecord(state.done),
      lastGame: state.lastGame ? compactGame(state.lastGame) : null,
    };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    return;
  }
};
