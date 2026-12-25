import { parsePgnGames } from './pgn';
import { SAMPLE_GAMES } from './samples';
import {
  BroadcastEntry,
  BroadcastRound,
  BroadcastTour,
  Game,
  TournamentOption,
} from './types';

const BROADCAST_LIST_URL = 'https://lichess.org/api/broadcast?nb=12';
const ROUND_PGN_URL = 'https://lichess.org/api/broadcast/round/';
const SAMPLE_TOURNAMENT_ID = 'sample-classics';

export type LoadUpdate = {
  games: Game[];
  done: number;
  total: number;
};

export type LoadResult = {
  games: Game[];
  offline: boolean;
};

export type CatalogResult = {
  tournaments: TournamentOption[];
  defaultTournamentId: string;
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

const roundHasStarted = (round: BroadcastRound): boolean => {
  if (round.finished) return true;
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
    const response = await fetchWithTimeout(BROADCAST_LIST_URL, 15000);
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
        (round) => !round.finished && roundHasStarted(round)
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
    const started = options.filter((option) =>
      (option.tour.rounds || []).some(roundHasStarted)
    );
    const available = started.length > 0 ? started : options;
    const preferred: TournamentOption =
      available.find((option) => option.live) || available[0];
    return {
      tournaments: available,
      defaultTournamentId: preferred.id,
      offline: false,
    };
  } catch {
    return fallbackCatalog();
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

  const rounds = (tournament.tour.rounds || []).filter(
    (round) => !!round.id
  );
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
          broadcastName: tournament.tour.name,
          broadcastUrl: tournament.tour.url,
          location:
            tournament.tour.info?.location || tournament.location || '',
          event: tournament.tour.name,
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
  };
};
