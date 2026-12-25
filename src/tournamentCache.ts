import AsyncStorage from '@react-native-async-storage/async-storage';
import { Game, TournamentOption } from './types';

const CATALOG_KEY = '@bandauchess/cache/catalog/v1';
const TOURNAMENT_INDEX_KEY = '@bandauchess/cache/tournaments/index/v1';
const TOURNAMENT_KEY_PREFIX = '@bandauchess/cache/tournaments/v1/';

const MAX_CATALOG_CHARS = 400000;
const MAX_CACHE_CHARS = 2500000;
const MAX_CACHED_TOURNAMENTS = 6;

export type CachedCatalog = {
  tournaments: TournamentOption[];
  defaultTournamentId: string;
};

type CacheEntry = {
  savedAt: number;
  bytes: number;
};

type CacheIndex = {
  entries: Record<string, CacheEntry>;
};

const tournamentKey = (id: string): string =>
  `${TOURNAMENT_KEY_PREFIX}${id}`;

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

const isTournamentOption = (value: unknown): value is TournamentOption => {
  if (!value || typeof value !== 'object') return false;
  const option = value as Partial<TournamentOption>;
  return (
    typeof option.id === 'string' &&
    typeof option.name === 'string' &&
    typeof option.location === 'string' &&
    typeof option.roundCount === 'number' &&
    !!option.tour &&
    typeof option.tour === 'object'
  );
};

const readIndex = async (): Promise<CacheIndex> => {
  try {
    const raw = await AsyncStorage.getItem(TOURNAMENT_INDEX_KEY);
    if (!raw) return { entries: {} };
    const parsed = JSON.parse(raw) as { entries?: unknown } | null;
    if (!parsed || typeof parsed !== 'object') return { entries: {} };
    if (
      !parsed.entries ||
      typeof parsed.entries !== 'object' ||
      Array.isArray(parsed.entries)
    ) {
      return { entries: {} };
    }
    const entries: Record<string, CacheEntry> = {};
    const rawEntries = parsed.entries as Record<string, unknown>;
    Object.keys(rawEntries).forEach((id) => {
      const value = rawEntries[id];
      if (!value || typeof value !== 'object') return;
      const entry = value as Partial<CacheEntry>;
      if (
        typeof entry.savedAt === 'number' &&
        Number.isFinite(entry.savedAt) &&
        typeof entry.bytes === 'number' &&
        Number.isFinite(entry.bytes)
      ) {
        entries[id] = {
          savedAt: entry.savedAt,
          bytes: Math.max(0, Math.round(entry.bytes)),
        };
      }
    });
    return { entries };
  } catch {
    return { entries: {} };
  }
};

let writeQueue: Promise<unknown> = Promise.resolve();

const enqueueWrite = (task: () => Promise<void>): Promise<void> => {
  const run = async () => {
    try {
      await writeQueue;
      await task();
    } catch {
      return;
    }
  };
  const next = run();
  writeQueue = next;
  return next;
};

export const loadCachedCatalog = async (): Promise<CachedCatalog | null> => {
  try {
    const raw = await AsyncStorage.getItem(CATALOG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      tournaments?: unknown;
      defaultTournamentId?: unknown;
    } | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.tournaments)) return null;
    const tournaments = parsed.tournaments.filter(isTournamentOption);
    if (tournaments.length === 0) return null;
    const storedDefaultId =
      typeof parsed.defaultTournamentId === 'string'
        ? parsed.defaultTournamentId
        : null;
    const defaultTournamentId =
      storedDefaultId &&
      tournaments.some((tournament) => tournament.id === storedDefaultId)
        ? storedDefaultId
        : tournaments[0].id;
    return { tournaments, defaultTournamentId };
  } catch {
    return null;
  }
};

export const saveCachedCatalog = async (
  tournaments: TournamentOption[],
  defaultTournamentId: string
): Promise<void> => {
  try {
    if (tournaments.length === 0) return;
    const payload = JSON.stringify({
      savedAt: Date.now(),
      tournaments,
      defaultTournamentId,
    });
    if (payload.length > MAX_CATALOG_CHARS) return;
    await AsyncStorage.setItem(CATALOG_KEY, payload);
  } catch {
    return;
  }
};

export const loadCachedTournamentGames = async (
  id: string
): Promise<Game[] | null> => {
  try {
    if (!id) return null;
    const raw = await AsyncStorage.getItem(tournamentKey(id));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { games?: unknown } | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.games)) return null;
    const games = parsed.games.filter(isGame);
    return games.length > 0 ? games : null;
  } catch {
    return null;
  }
};

export const loadAllCachedTournamentGames = async (): Promise<
  Record<string, Game[]>
> => {
  const gamesById: Record<string, Game[]> = {};
  try {
    const index = await readIndex();
    const ids = Object.keys(index.entries);
    for (const id of ids) {
      const games = await loadCachedTournamentGames(id);
      if (games) gamesById[id] = games;
    }
  } catch {
    return gamesById;
  }
  return gamesById;
};

export const saveCachedTournamentGames = (
  id: string,
  games: Game[]
): Promise<void> =>
  enqueueWrite(async () => {
    try {
      if (!id || games.length === 0) return;
      const savedAt = Date.now();
      const payload = JSON.stringify({
        savedAt,
        games: games.map(compactGame),
      });
      const bytes = payload.length;
      if (bytes > MAX_CACHE_CHARS) return;
      const index = await readIndex();
      const nextEntries: Record<string, CacheEntry> = {
        [id]: { savedAt, bytes },
      };
      let total = bytes;
      let count = 1;
      const removeKeys: string[] = [];
      if (index.entries[id]) removeKeys.push(tournamentKey(id));
      const others = Object.keys(index.entries)
        .filter((entryId) => entryId !== id)
        .map((entryId) => ({ id: entryId, ...index.entries[entryId] }))
        .sort((a, b) => b.savedAt - a.savedAt);
      others.forEach((entry) => {
        if (
          count < MAX_CACHED_TOURNAMENTS &&
          total + entry.bytes <= MAX_CACHE_CHARS
        ) {
          nextEntries[entry.id] = {
            savedAt: entry.savedAt,
            bytes: entry.bytes,
          };
          total += entry.bytes;
          count += 1;
        } else {
          removeKeys.push(tournamentKey(entry.id));
        }
      });
      await Promise.all(
        removeKeys.map((key) =>
          AsyncStorage.removeItem(key).catch(() => undefined)
        )
      );
      await AsyncStorage.setItem(tournamentKey(id), payload);
      await AsyncStorage.setItem(
        TOURNAMENT_INDEX_KEY,
        JSON.stringify({ entries: nextEntries })
      );
    } catch {
      return;
    }
  });
