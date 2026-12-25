import { parsePgnGames } from './pgn';
import { SAMPLE_GAMES } from './samples';
import { BroadcastEntry, BroadcastRound, BroadcastTour, Game } from './types';

const BROADCAST_LIST_URL = 'https://lichess.org/api/broadcast?nb=12';
const ROUND_PGN_URL = 'https://lichess.org/api/broadcast/round/';
const MAX_TOURNAMENTS = 6;
const GAMES_PER_ROUND = 6;

export type LoadUpdate = {
  games: Game[];
  done: number;
  total: number;
};

export type LoadResult = {
  games: Game[];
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
      const rounds = entry.rounds && entry.rounds.length > 0 ? entry.rounds : entry.tour?.rounds || [];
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

const pickRound = (tour: BroadcastTour): BroadcastRound | null => {
  if (!tour.rounds || tour.rounds.length === 0) return null;
  const now = Date.now();
  const started = tour.rounds.filter(
    (r) =>
      r.finished === true ||
      (typeof r.startsAt === 'number' && r.startsAt <= now)
  );
  if (started.length > 0) return started[started.length - 1];
  const fallback = tour.rounds.find((r) => r.id === tour.defaultRoundId);
  return fallback || tour.rounds[0];
};

const roundHasStarted = (round: BroadcastRound): boolean => {
  if (round.finished) return true;
  if (typeof round.startsAt === 'number' && round.startsAt <= Date.now()) return true;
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

export const fetchTournamentGames = async (
  onUpdate?: (update: LoadUpdate) => void
): Promise<LoadResult> => {
  let tours: BroadcastTour[] = [];
  try {
    const response = await fetchWithTimeout(BROADCAST_LIST_URL, 15000);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    tours = parseTourList(text);
  } catch {
    const samples = loadSampleGames();
    onUpdate?.({ games: samples, done: 1, total: 1 });
    return { games: samples, offline: true };
  }

  const seen = new Set<string>();
  const startedTours: { tour: BroadcastTour; round: BroadcastRound }[] = [];
  for (const tour of tours) {
    if (seen.has(tour.id)) continue;
    seen.add(tour.id);
    const round = pickRound(tour);
    if (!round) continue;
    if (!roundHasStarted(round)) continue;
    startedTours.push({ tour, round });
  }

  const plan: { tour: BroadcastTour; round: BroadcastRound }[] = [];
  const usedGroups = new Set<string>();
  for (const item of startedTours) {
    if (plan.length >= MAX_TOURNAMENTS) break;
    const groupKey = item.tour.group || item.tour.info?.location || item.tour.name;
    if (usedGroups.has(groupKey)) continue;
    usedGroups.add(groupKey);
    plan.push(item);
  }
  for (const item of startedTours) {
    if (plan.length >= MAX_TOURNAMENTS) break;
    if (!plan.includes(item)) plan.push(item);
  }

  if (plan.length === 0) {
    const samples = loadSampleGames();
    onUpdate?.({ games: samples, done: 1, total: 1 });
    return { games: samples, offline: true };
  }

  const buckets: Game[][] = plan.map(() => []);
  const total = plan.length;
  let done = 0;

  const emit = () => {
    onUpdate?.({
      games: buckets.flat(),
      done,
      total,
    });
  };
  emit();

  await Promise.all(
    plan.map(async ({ tour, round }, index) => {
      try {
        const response = await fetchWithTimeout(
          `${ROUND_PGN_URL}${round.id}.pgn`,
          20000
        );
        if (response.ok) {
          const pgn = await response.text();
          const games = parsePgnGames(pgn, {
            idPrefix: `${tour.id}-${round.id}`,
            broadcastName: tour.name,
            broadcastUrl: tour.url,
            location: tour.info?.location || '',
            event: tour.name,
            roundName: round.name,
            limit: GAMES_PER_ROUND,
          });
          buckets[index] = games;
        }
      } catch {
        buckets[index] = [];
      }
      done += 1;
      emit();
    })
  );

  const collected = buckets.flat();
  if (collected.length === 0) {
    const samples = loadSampleGames();
    onUpdate?.({ games: samples, done: total, total });
    return { games: samples, offline: true };
  }
  return { games: collected, offline: false };
};
