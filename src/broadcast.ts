import { parsePgnGames } from './pgn';
import { SAMPLE_GAMES } from './samples';
import {
  BroadcastEntry,
  BroadcastRound,
  BroadcastTour,
  Game,
  TournamentOption,
} from './types';

const BROADCAST_LIST_URL = 'https://lichess.org/api/broadcast?nb=100';
const BROADCAST_TOP_URL = 'https://lichess.org/api/broadcast/top';
const BROADCAST_TOUR_URL = 'https://lichess.org/api/broadcast/';
const ROUND_PGN_URL = 'https://lichess.org/api/broadcast/round/';
const SAMPLE_TOURNAMENT_ID = 'sample-classics';

const MAX_TOP_PAGE = 20;

export type LoadUpdate = {
  games: Game[];
  done: number;
  total: number;
};

export type LoadResult = {
  games: Game[];
  offline: boolean;
  roundCount?: number;
  tour?: BroadcastTour;
};

export type CatalogResult = {
  tournaments: TournamentOption[];
  defaultTournamentId: string;
  offline: boolean;
};

export type CatalogPageResult = {
  tournaments: TournamentOption[];
  page: number;
  hasMore: boolean;
  offline: boolean;
};

const fetchWithTimeout = async (url: string, ms: number) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/x-ndjson, application/x-chess-pgn, */*' },
    });
  } finally {
    clearTimeout(timer);
  }
};

const parseTourList = (text: string): BroadcastTour[] => {
  const tours: BroadcastTour[] = [];
  const lines = text.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const entry = JSON.parse(trimmed) as BroadcastEntry;
      const rounds =
        entry.rounds && entry.rounds.length > 0
          ? entry.rounds
          : entry.tour?.rounds || [];
      if (entry && entry.tour && rounds.length > 0) {
        tours.push({
          ...entry.tour,
          rounds,
          defaultRoundId: entry.defaultRoundId || entry.tour.defaultRoundId,
          group: entry.group || entry.tour.group,
        });
      }
    } catch {
      // Ignore malformed NDJSON lines.
    }
  }
  return tours;
};

const roundIsFinished = (round: BroadcastRound): boolean =>
  round.finished === true || typeof round.finishedAt === 'number';

const roundHasStarted = (round: BroadcastRound): boolean => {
  if (roundIsFinished(round)) return true;
  if (typeof round.startsAt === 'number' && round.startsAt <= Date.now()) {
    return true;
  }
  return false;
};

export const loadSampleGames = (): Game[] => {
  const games: Game[] = [];
  SAMPLE_GAMES.forEach((sample, index) => {
    const parsed = parsePgnGames(sample.pgn, {
      idPrefix: `sample-${index}`,
      limit: 1,
    });
    games.push(...parsed);
  });
  return games;
};

const sampleTournament = (): TournamentOption => {
  const tour: BroadcastTour = {
    id: SAMPLE_TOURNAMENT_ID,
    name: 'Classic Masterpieces',
    info: { location: 'Offline sample collection' },
    rounds: [],
  };
  return {
    id: tour.id,
    name: tour.name,
    location: tour.info?.location || 'Offline',
    roundCount: 0,
    live: false,
    tour,
  };
};

const fallbackCatalog = (): CatalogResult => {
  const option = sampleTournament();
  return {
    tournaments: [option],
    defaultTournamentId: option.id,
    offline: true,
  };
};

export const fetchTournamentCatalog = async (): Promise<CatalogResult> => {
  try {
    const response = await fetchWithTimeout(BROADCAST_LIST_URL, 30000);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    const tours = parseTourList(text);
    const seen = new Set<string>();
    const options: TournamentOption[] = [];
    for (const tour of tours) {
      if (seen.has(tour.id)) continue;
      seen.add(tour.id);
      const rounds = tour.rounds || [];
      if (rounds.length === 0) continue;
      const live = rounds.some(
        (round) => !roundIsFinished(round) && roundHasStarted(round)
      );
      options.push({
        id: tour.id,
        name: tour.name,
        location: tour.info?.location || '',
        group: tour.group,
        roundCount: rounds.length,
        live,
        tour: { ...tour, rounds },
      });
    }
    if (options.length === 0) return fallbackCatalog();
    const preferred: TournamentOption =
      options.find((option) => option.live) ||
      options.find((option) =>
        (option.tour.rounds || []).some(roundHasStarted)
      ) ||
      options[0];
    return {
      tournaments: options,
      defaultTournamentId: preferred.id,
      offline: false,
    };
  } catch {
    return fallbackCatalog();
  }
};

type TopBroadcastEntry = {
  tour?: BroadcastTour;
  round?: BroadcastRound;
  group?: string;
};

const parseTopEntries = (rawEntries: unknown[]): TournamentOption[] => {
  const options: TournamentOption[] = [];
  const seen = new Set<string>();
  rawEntries.forEach((raw) => {
    if (!raw || typeof raw !== 'object') return;
    const entry = raw as TopBroadcastEntry;
    const tour = entry.tour;
    const round = entry.round;
    if (!tour || typeof tour.id !== 'string' || typeof tour.name !== 'string') {
      return;
    }
    if (seen.has(tour.id)) return;
    const rounds: BroadcastRound[] =
      round && typeof round.id === 'string' && typeof round.name === 'string'
        ? [round]
        : Array.isArray(tour.rounds)
        ? tour.rounds
        : [];
    if (rounds.length === 0) return;
    seen.add(tour.id);
    const live = rounds.some(
      (item) => !roundIsFinished(item) && roundHasStarted(item)
    );
    options.push({
      id: tour.id,
      name: tour.name,
      location: tour.info?.location || '',
      group: entry.group || tour.group,
      roundCount: rounds.length,
      live,
      tour: {
        ...tour,
        rounds,
        defaultRoundId: round?.id || tour.defaultRoundId,
        group: entry.group || tour.group,
      },
      needsRoundDetails: true,
    });
  });
  return options;
};

export const fetchTournamentCatalogPage = async (
  page: number
): Promise<CatalogPageResult> => {
  const safePage = Math.max(1, Math.min(MAX_TOP_PAGE, Math.round(page)));
  try {
    const response = await fetchWithTimeout(
      `${BROADCAST_TOP_URL}?page=${safePage}`,
      20000
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = (await response.json()) as {
      active?: unknown;
      past?: { currentPageResults?: unknown; nextPage?: number | null };
    };
    const entries: unknown[] = [];
    if (Array.isArray(data.active)) entries.push(...data.active);
    if (Array.isArray(data.past?.currentPageResults)) {
      entries.push(...data.past.currentPageResults);
    }
    const tournaments = parseTopEntries(entries);
    return {
      tournaments,
      page: safePage,
      hasMore: safePage < MAX_TOP_PAGE && data.past?.nextPage != null,
      offline: false,
    };
  } catch {
    return {
      tournaments: [],
      page: safePage,
      hasMore: false,
      offline: true,
    };
  }
};

export const fetchTournamentGames = async (
  tournament: TournamentOption,
  onUpdate?: (update: LoadUpdate) => void
): Promise<LoadResult> => {
  if (tournament.id === SAMPLE_TOURNAMENT_ID) {
    const samples = loadSampleGames();
    onUpdate?.({ games: samples, done: 1, total: 1 });
    return { games: samples, offline: true };
  }

  let tour = tournament.tour;
  let needsRoundDetails = !!tournament.needsRoundDetails;
  if (needsRoundDetails) {
    try {
      const response = await fetchWithTimeout(
        `${BROADCAST_TOUR_URL}${encodeURIComponent(tournament.id)}`,
        20000
      );
      if (response.ok) {
        const data = (await response.json()) as {
          tour?: BroadcastTour;
          rounds?: BroadcastRound[];
          defaultRoundId?: string;
          group?: string;
        };
        const detailRounds = Array.isArray(data.rounds)
          ? data.rounds
          : Array.isArray(data.tour?.rounds)
          ? data.tour?.rounds || []
          : [];
        if (detailRounds.length > 0) {
          tour = {
            ...tour,
            ...(data.tour || {}),
            rounds: detailRounds,
            defaultRoundId:
              data.defaultRoundId ||
              data.tour?.defaultRoundId ||
              tour.defaultRoundId,
            group: data.group || data.tour?.group || tour.group,
          };
          needsRoundDetails = false;
        }
      }
    } catch {
      needsRoundDetails = true;
    }
  }

  const rounds = (tour.rounds || []).filter((round) => !!round.id);
  if (rounds.length === 0) {
    const samples = loadSampleGames();
    onUpdate?.({ games: samples, done: 1, total: 1 });
    return { games: samples, offline: true };
  }

  const buckets: Game[][] = rounds.map(() => []);
  const total = rounds.length;
  let done = 0;
  let succeeded = 0;
  let failed = 0;

  const emit = () => {
    onUpdate?.({
      games: buckets.flat(),
      done,
      total,
    });
  };
  emit();

  await Promise.all(
    rounds.map(async (round, index) => {
      try {
        const response = await fetchWithTimeout(
          `${ROUND_PGN_URL}${round.id}.pgn`,
          20000
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const pgn = await response.text();
        const games = parsePgnGames(pgn, {
          idPrefix: `${tournament.id}-${round.id}`,
          broadcastName: tour.name,
          broadcastUrl: tour.url,
          location: tour.info?.location || tournament.location || '',
          event: tour.name,
          roundName: round.name || `Round ${index + 1}`,
        });
        buckets[index] = games;
        succeeded += 1;
      } catch {
        buckets[index] = [];
        failed += 1;
      }
      done += 1;
      emit();
    })
  );

  const seen = new Set<string>();
  const games = buckets.flat().filter((game) => {
    if (seen.has(game.id)) return false;
    seen.add(game.id);
    return true;
  });
  return {
    games,
    offline: succeeded === 0 && failed > 0,
    roundCount: rounds.length,
    tour: needsRoundDetails ? undefined : tour,
  };
};
