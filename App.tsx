import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Platform,
  SafeAreaView,
  StatusBar as NativeStatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import SettingsModal from './src/components/SettingsModal';
import GameScreen from './src/screens/GameScreen';
import HomeScreen from './src/screens/HomeScreen';
import {
  fetchTournamentCatalog,
  fetchTournamentCatalogPage,
  fetchTournamentGames,
  loadSampleGames,
} from './src/broadcast';
import {
  DEFAULT_SETTINGS,
  PersistedSettings,
  PersistedState,
  loadPersistedState,
  savePersistedState,
} from './src/storage';
import {
  loadAllCachedTournamentGames,
  loadCachedCatalog,
  loadCachedTournamentGames,
  saveCachedCatalog,
  saveCachedTournamentGames,
} from './src/tournamentCache';
import {
  boardThemes,
  darkSquareOptions,
  lightSquareOptions,
  pieceColorPalettes,
  pieceStyles,
} from './src/themes';
import {
  Game,
  PlayerTimeframe,
  PlayerTournamentCheck,
  TabId,
  TournamentOption,
} from './src/types';

type LoadTournamentOptions = {
  silent?: boolean;
  preserveGames?: boolean;
};

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<PersistedSettings>({
    ...DEFAULT_SETTINGS,
  });
  const [activeTab, setActiveTab] = useState<TabId>('games');
  const [search, setSearch] = useState('');
  const [playerSearch, setPlayerSearch] = useState('');
  const [playerTimeframe, setPlayerTimeframe] =
    useState<PlayerTimeframe>('month3');
  const [playerGames, setPlayerGames] = useState<Game[]>([]);
  const [playerChecked, setPlayerChecked] = useState<PlayerTournamentCheck[]>(
    []
  );
  const [playerSearching, setPlayerSearching] = useState(false);
  const [playerSearchProgress, setPlayerSearchProgress] = useState({
    done: 0,
    total: 0,
  });
  const [tours, setTours] = useState<TournamentOption[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(
    null
  );
  const [catalogLoadingMore, setCatalogLoadingMore] = useState(false);
  const [catalogCanLoadMore, setCatalogCanLoadMore] = useState(true);
  const [favourites, setFavourites] = useState<Record<string, Game>>({});
  const [done, setDone] = useState<Record<string, Game>>({});
  const [initialPly, setInitialPly] = useState<number | null>(null);
  const [initialFlipped, setInitialFlipped] = useState(false);

  const hydratedRef = useRef(false);
  const restoredTournamentRef = useRef<string | null>(null);
  const requestRef = useRef(0);
  const playerRequestRef = useRef(0);
  const tournamentCacheRef = useRef<Record<string, Game[]>>({});
  const persistedCacheRef = useRef<Record<string, boolean>>({});
  const catalogPageRef = useRef(5);
  const catalogMoreLoadingRef = useRef(false);
  const toursRef = useRef<TournamentOption[]>([]);
  const progressRef = useRef({ ply: 0, flipped: false });
  const progressSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const latestRef = useRef({
    settings,
    activeTab,
    selectedTournamentId,
    search,
    playerSearch,
    playerTimeframe,
    favourites,
    done,
    selectedGame,
  });
  latestRef.current = {
    settings,
    activeTab,
    selectedTournamentId,
    search,
    playerSearch,
    playerTimeframe,
    favourites,
    done,
    selectedGame,
  };
  toursRef.current = tours;

  const saveNow = useCallback(async () => {
    if (!hydratedRef.current) return;
    const latest = latestRef.current;
    const viewed = progressRef.current;
    const snapshot: PersistedState = {
      settings: latest.settings,
      activeTab: latest.activeTab,
      selectedTournamentId: latest.selectedTournamentId,
      search: latest.search,
      playerSearch: latest.playerSearch,
      playerTimeframe: latest.playerTimeframe,
      favourites: latest.favourites,
      done: latest.done,
      lastGame: latest.selectedGame,
      lastPly: latest.selectedGame ? viewed.ply : null,
      lastFlipped: latest.selectedGame ? viewed.flipped : false,
    };
    await savePersistedState(snapshot);
  }, []);

  const loadMoreTours = useCallback(async () => {
    if (catalogMoreLoadingRef.current) return;
    const page = catalogPageRef.current;
    if (page > 20) {
      setCatalogCanLoadMore(false);
      return;
    }
    catalogMoreLoadingRef.current = true;
    setCatalogLoadingMore(true);
    try {
      const result = await fetchTournamentCatalogPage(page);
      if (result.offline) return;
      catalogPageRef.current = page + 1;
      const current = toursRef.current;
      const seen = new Set(current.map((tournament) => tournament.id));
      const fresh = result.tournaments.filter(
        (tournament) => !seen.has(tournament.id)
      );
      if (fresh.length > 0) {
        const merged = [...current, ...fresh];
        toursRef.current = merged;
        setTours(merged);
        void saveCachedCatalog(
          merged,
          latestRef.current.selectedTournamentId || merged[0].id
        );
      }
      if (!result.hasMore || catalogPageRef.current > 20) {
        setCatalogCanLoadMore(false);
      }
    } catch {
      return;
    } finally {
      catalogMoreLoadingRef.current = false;
      setCatalogLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadPersistedState()
      .then((saved) => {
        if (!active) return;
        setSettings(saved.settings);
        setActiveTab(saved.activeTab);
        setSearch(saved.search);
        setPlayerSearch(saved.playerSearch);
        setPlayerTimeframe(saved.playerTimeframe);
        setSelectedTournamentId(saved.selectedTournamentId);
        restoredTournamentRef.current = saved.selectedTournamentId;
        setFavourites(saved.favourites);
        setDone(saved.done);
        if (saved.lastGame) {
          setInitialPly(0);
          setInitialFlipped(false);
          progressRef.current = { ply: 0, flipped: false };
          setSelectedGame(saved.lastGame);
        }
        hydratedRef.current = true;
        setHydrated(true);
      })
      .catch(() => {
        if (!active) return;
        hydratedRef.current = true;
        setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    const timer = setTimeout(() => {
      void loadAllCachedTournamentGames().then((cached) => {
        if (!active) return;
        Object.keys(cached).forEach((id) => {
          if (!tournamentCacheRef.current[id]) {
            tournamentCacheRef.current[id] = cached[id];
            persistedCacheRef.current[id] = true;
          }
        });
      });
    }, 900);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      void saveNow();
    }, 250);
    return () => clearTimeout(timer);
  }, [
    hydrated,
    settings,
    activeTab,
    selectedTournamentId,
    search,
    playerSearch,
    playerTimeframe,
    favourites,
    done,
    selectedGame,
    saveNow,
  ]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        void saveNow();
      }
    });
    return () => subscription.remove();
  }, [saveNow]);

  useEffect(
    () => () => {
      if (progressSaveTimerRef.current) {
        clearTimeout(progressSaveTimerRef.current);
      }
    },
    []
  );

  const loadTournament = useCallback(
    async (tournament: TournamentOption, options?: LoadTournamentOptions) => {
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      if (!options?.silent) {
        setLoading(true);
        setOffline(false);
        if (!options?.preserveGames) setGames([]);
        setProgress({ done: 0, total: 0 });
      }
      try {
        const result = await fetchTournamentGames(tournament, (update) => {
          if (requestRef.current !== requestId || options?.silent) return;
          if (options?.preserveGames && update.games.length === 0) return;
          setGames(update.games);
          setProgress({ done: update.done, total: update.total });
        });
        if (!result.offline) {
          tournamentCacheRef.current[tournament.id] = result.games;
          persistedCacheRef.current[tournament.id] = true;
          void saveCachedTournamentGames(tournament.id, result.games);
          const resolvedTour = result.tour;
          const resolvedRoundCount = result.roundCount;
          if (resolvedTour && resolvedRoundCount) {
            setTours((previous) =>
              previous.map((item) =>
                item.id === tournament.id
                  ? {
                      ...item,
                      roundCount: resolvedRoundCount,
                      tour: resolvedTour,
                      needsRoundDetails: false,
                      live: (resolvedTour.rounds || []).some(
                        (round) =>
                          round.finished !== true &&
                          typeof round.finishedAt !== 'number' &&
                          typeof round.startsAt === 'number' &&
                          round.startsAt <= Date.now()
                      ),
                    }
                  : item
              )
            );
          }
        }
        if (requestRef.current !== requestId) return;
        if (options?.silent) {
          if (!result.offline) {
            setGames(result.games);
            setOffline(false);
            setLoading(false);
          }
          return;
        }
        setGames(result.games);
        setOffline(result.offline);
      } catch {
        if (requestRef.current !== requestId || options?.silent) return;
        setGames(loadSampleGames());
        setOffline(true);
      } finally {
        if (!options?.silent && requestRef.current === requestId) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    const bootstrap = async () => {
      setCatalogLoading(true);
      const cachedCatalog = await loadCachedCatalog();
      if (!active) return;
      if (cachedCatalog) {
        setTours(cachedCatalog.tournaments);
        setCatalogLoading(false);
        const storedId = restoredTournamentRef.current;
        const chosen =
          cachedCatalog.tournaments.find(
            (tournament) => tournament.id === storedId
          ) ||
          cachedCatalog.tournaments.find(
            (tournament) => tournament.id === cachedCatalog.defaultTournamentId
          ) ||
          cachedCatalog.tournaments[0] ||
          null;
        if (chosen) {
          setSelectedTournamentId(chosen.id);
          const cachedGames = await loadCachedTournamentGames(chosen.id);
          if (!active) return;
          if (cachedGames) {
            tournamentCacheRef.current[chosen.id] = cachedGames;
            persistedCacheRef.current[chosen.id] = true;
            setGames(cachedGames);
            setOffline(false);
            setLoading(false);
            setProgress({ done: 0, total: 0 });
            void loadTournament(chosen, { silent: true });
          } else {
            setGames(loadSampleGames());
            void loadTournament(chosen, { preserveGames: true });
          }
        } else {
          setGames(loadSampleGames());
          setOffline(true);
          setLoading(false);
        }
        void (async () => {
          try {
            const catalog = await fetchTournamentCatalog();
            if (
              !active ||
              catalog.offline ||
              catalog.tournaments.length === 0
            ) {
              return;
            }
            void saveCachedCatalog(
              catalog.tournaments,
              catalog.defaultTournamentId
            );
            const currentSelectedId = latestRef.current.selectedTournamentId;
            const currentSelected =
              cachedCatalog.tournaments.find(
                (tournament) => tournament.id === currentSelectedId
              ) || chosen;
            const keepSelected =
              currentSelected &&
              !catalog.tournaments.some(
                (tournament) => tournament.id === currentSelected.id
              )
                ? currentSelected
                : null;
            setTours(
              keepSelected
                ? [keepSelected, ...catalog.tournaments]
                : catalog.tournaments
            );
          } catch {
            return;
          }
        })();
        return;
      }
      setGames(loadSampleGames());
      setOffline(false);
      try {
        const catalog = await fetchTournamentCatalog();
        if (!active) return;
        setTours(catalog.tournaments);
        setCatalogLoading(false);
        if (!catalog.offline) {
          void saveCachedCatalog(
            catalog.tournaments,
            catalog.defaultTournamentId
          );
        }
        const storedId = restoredTournamentRef.current;
        const chosen =
          catalog.tournaments.find(
            (tournament) => tournament.id === storedId
          ) ||
          catalog.tournaments.find(
            (tournament) => tournament.id === catalog.defaultTournamentId
          ) ||
          catalog.tournaments[0] ||
          null;
        setOffline(catalog.offline);
        if (chosen) {
          setSelectedTournamentId(chosen.id);
          void loadTournament(chosen, { preserveGames: true });
        } else {
          setGames(loadSampleGames());
          setOffline(true);
          setLoading(false);
        }
      } catch {
        if (!active) return;
        setCatalogLoading(false);
        setGames(loadSampleGames());
        setOffline(true);
        setLoading(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [hydrated, loadTournament]);

  useEffect(() => {
    if (!hydrated) return;
    if (activeTab !== 'players') {
      playerRequestRef.current += 1;
      setPlayerGames([]);
      setPlayerChecked([]);
      setPlayerSearching(false);
      setPlayerSearchProgress({ done: 0, total: 0 });
      return;
    }
    const query = playerSearch.trim();
    if (!query) {
      playerRequestRef.current += 1;
      setPlayerGames([]);
      setPlayerChecked([]);
      setPlayerSearching(false);
      setPlayerSearchProgress({ done: 0, total: 0 });
      return;
    }
    let cancelled = false;
    const requestId = playerRequestRef.current + 1;
    playerRequestRef.current = requestId;
    setPlayerGames([]);
    setPlayerChecked([]);
    setPlayerSearchProgress({ done: 0, total: 0 });
    setPlayerSearching(true);
    const timer = setTimeout(async () => {
      if (cancelled || playerRequestRef.current !== requestId) return;
      const daysByTimeframe: Record<PlayerTimeframe, number | null> = {
        week: 7,
        month3: 90,
        year: 365,
        all: null,
      };
      const days = daysByTimeframe[playerTimeframe];
      const cutoff =
        days == null ? null : Date.now() - days * 24 * 60 * 60 * 1000;
      const normalizeDate = (value: number): number =>
        value < 1e12 ? value * 1000 : value;
      const eligibleTours = tours.filter((tour) => {
        if (cutoff == null) return true;
        const stamps: number[] = [];
        if (Array.isArray(tour.tour.dates)) {
          tour.tour.dates.forEach((value) => {
            if (typeof value === 'number' && Number.isFinite(value)) {
              stamps.push(normalizeDate(value));
            }
          });
        }
        (tour.tour.rounds || []).forEach((round) => {
          if (typeof round.startsAt === 'number' && Number.isFinite(round.startsAt)) {
            stamps.push(normalizeDate(round.startsAt));
          }
          if (
            typeof round.finishedAt === 'number' &&
            Number.isFinite(round.finishedAt)
          ) {
            stamps.push(normalizeDate(round.finishedAt));
          }
        });
        if (stamps.length === 0) return true;
        return Math.max(...stamps) >= cutoff;
      });
      const checks: Record<string, PlayerTournamentCheck> = {};
      eligibleTours.forEach((tour) => {
        checks[tour.id] = {
          id: tour.id,
          name: tour.name,
          status: 'waiting',
          matches: 0,
        };
      });
      const publishChecks = () => {
        if (cancelled || playerRequestRef.current !== requestId) return;
        setPlayerChecked(
          Object.keys(checks).map((id) => ({ ...checks[id] }))
        );
      };
      const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
      const matchesPlayer = (game: Game): boolean => {
        const white = game.white.toLowerCase();
        const black = game.black.toLowerCase();
        return (
          tokens.every((token) => white.includes(token)) ||
          tokens.every((token) => black.includes(token))
        );
      };
      const seenIds: Record<string, boolean> = {};
      const collected: Game[] = [];
      const addMatches = (list: Game[], tournamentId: string) => {
        let added = 0;
        list.forEach((game) => {
          if (seenIds[game.id] || !matchesPlayer(game)) return;
          seenIds[game.id] = true;
          collected.push(game);
          added += 1;
        });
        if (added > 0) {
          const sorted = collected
            .slice()
            .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          setPlayerGames(sorted);
        }
        const check = checks[tournamentId];
        if (check) {
          check.matches += added;
          check.status = 'checked';
        }
      };
      const queue: TournamentOption[] = [];
      eligibleTours.forEach((tour) => {
        const cached = tournamentCacheRef.current[tour.id];
        if (cached) addMatches(cached, tour.id);
        else queue.push(tour);
      });
      publishChecks();
      const total = eligibleTours.length;
      let done = total - queue.length;
      setPlayerSearchProgress({ done, total });
      if (queue.length === 0) {
        if (!cancelled && playerRequestRef.current === requestId) {
          setPlayerSearching(false);
        }
        return;
      }
      const worker = async () => {
        while (!cancelled && playerRequestRef.current === requestId) {
          const tournament = queue.shift();
          if (!tournament) return;
          const check = checks[tournament.id];
          if (check) {
            check.status = 'checking';
            publishChecks();
          }
          try {
            const result = await fetchTournamentGames(tournament);
            if (cancelled || playerRequestRef.current !== requestId) return;
            const skipOfflineFallback =
              result.offline && tournament.roundCount > 0;
            if (!skipOfflineFallback) {
              tournamentCacheRef.current[tournament.id] = result.games;
              addMatches(result.games, tournament.id);
            }
            if (check) check.status = 'checked';
            publishChecks();
          } catch {
            if (cancelled || playerRequestRef.current !== requestId) return;
            if (check) check.status = 'checked';
            publishChecks();
          }
          done += 1;
          setPlayerSearchProgress({ done, total });
        }
      };
      const workerCount = Math.min(3, queue.length);
      await Promise.all(
        Array.from({ length: workerCount }, () => worker())
      );
      if (!cancelled && playerRequestRef.current === requestId) {
        setPlayerSearching(false);
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hydrated, activeTab, playerSearch, playerTimeframe, tours]);

  const baseBoardTheme =
    boardThemes.find((theme) => theme.id === settings.boardThemeId) ||
    boardThemes[0];
  const lightOverride = settings.lightSquareId
    ? lightSquareOptions.find((option) => option.id === settings.lightSquareId)
    : undefined;
  const darkOverride = settings.darkSquareId
    ? darkSquareOptions.find((option) => option.id === settings.darkSquareId)
    : undefined;
  const boardTheme = useMemo(
    () => ({
      ...baseBoardTheme,
      light: lightOverride?.color || baseBoardTheme.light,
      dark: darkOverride?.color || baseBoardTheme.dark,
    }),
    [baseBoardTheme, lightOverride, darkOverride]
  );

  const basePieceStyle =
    pieceStyles.find((style) => style.id === settings.pieceStyleId) ||
    pieceStyles[0];
  const piecePalette =
    pieceColorPalettes.find((palette) => palette.id === settings.pieceColorId) ||
    pieceColorPalettes[0];
  const pieceStyle = useMemo(
    () => ({
      ...basePieceStyle,
      whiteColor: piecePalette.whiteColor,
      blackColor: piecePalette.blackColor,
      whiteShadow: piecePalette.whiteShadow,
      blackShadow: piecePalette.blackShadow,
    }),
    [basePieceStyle, piecePalette]
  );

  const androidTop =
    Platform.OS === 'android' ? NativeStatusBar.currentHeight || 24 : 0;

  const handleSelectTournament = useCallback(
    (tournament: TournamentOption) => {
      setSelectedTournamentId(tournament.id);
      const memoryCached = tournamentCacheRef.current[tournament.id];
      if (memoryCached) {
        requestRef.current += 1;
        setLoading(false);
        setOffline(false);
        setProgress({ done: 0, total: 0 });
        setGames(memoryCached);
        if (!persistedCacheRef.current[tournament.id]) {
          persistedCacheRef.current[tournament.id] = true;
          void saveCachedTournamentGames(tournament.id, memoryCached);
        }
        void loadTournament(tournament, { silent: true });
        return;
      }
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      setLoading(true);
      setOffline(false);
      setProgress({ done: 0, total: 0 });
      void (async () => {
        const cached = await loadCachedTournamentGames(tournament.id);
        if (requestRef.current !== requestId) return;
        if (cached) {
          tournamentCacheRef.current[tournament.id] = cached;
          persistedCacheRef.current[tournament.id] = true;
          setGames(cached);
          setLoading(false);
          setOffline(false);
          void loadTournament(tournament, { silent: true });
          return;
        }
        await loadTournament(tournament, { preserveGames: true });
      })();
    },
    [loadTournament]
  );

  const handleRefresh = useCallback(() => {
    const tournament =
      tours.find((item) => item.id === selectedTournamentId) || tours[0];
    if (tournament) {
      setSelectedTournamentId(tournament.id);
      void loadTournament(tournament, { preserveGames: true });
    } else {
      setGames(loadSampleGames());
      setOffline(true);
      setLoading(false);
    }
  }, [tours, selectedTournamentId, loadTournament]);

  const handleOpenGame = useCallback((game: Game) => {
    progressRef.current = { ply: 0, flipped: false };
    setInitialPly(0);
    setInitialFlipped(false);
    setSelectedGame(game);
  }, []);

  const handleBack = useCallback(() => {
    progressRef.current = { ply: 0, flipped: false };
    setInitialPly(null);
    setInitialFlipped(false);
    setSelectedGame(null);
  }, []);

  const handleProgress = useCallback(
    (ply: number, flipped: boolean) => {
      progressRef.current = { ply, flipped };
      if (progressSaveTimerRef.current) {
        clearTimeout(progressSaveTimerRef.current);
      }
      progressSaveTimerRef.current = setTimeout(() => {
        void saveNow();
      }, 700);
    },
    [saveNow]
  );

  const handleToggleFavourite = useCallback((game: Game) => {
    setFavourites((previous) => {
      const next = { ...previous };
      if (next[game.id]) delete next[game.id];
      else next[game.id] = game;
      return next;
    });
  }, []);

  const handleToggleDone = useCallback((game: Game) => {
    setDone((previous) => {
      const next = { ...previous };
      if (next[game.id]) delete next[game.id];
      else next[game.id] = game;
      return next;
    });
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={[styles.container, { paddingTop: androidTop }]}>
        {!hydrated ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color="#6ea8fe" size="large" />
            <Text style={styles.loadingText}>Restoring your session...</Text>
          </View>
        ) : selectedGame ? (
          <GameScreen
            game={selectedGame}
            boardTheme={boardTheme}
            pieceStyle={pieceStyle}
            showCoords={settings.showCoords}
            isFavourite={!!favourites[selectedGame.id]}
            isDone={!!done[selectedGame.id]}
            initialPly={initialPly}
            initialFlipped={initialFlipped}
            onProgress={handleProgress}
            onToggleFavourite={handleToggleFavourite}
            onToggleDone={handleToggleDone}
            onBack={handleBack}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : (
          <HomeScreen
            games={games}
            loading={loading}
            catalogLoading={catalogLoading}
            offline={offline}
            progressDone={progress.done}
            progressTotal={progress.total}
            tournaments={tours}
            catalogLoadingMore={catalogLoadingMore}
            catalogCanLoadMore={catalogCanLoadMore}
            onLoadMoreTournaments={() => {
              void loadMoreTours();
            }}
            selectedTournamentId={selectedTournamentId}
            onSelectTournament={handleSelectTournament}
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            search={search}
            onChangeSearch={setSearch}
            playerSearch={playerSearch}
            onChangePlayerSearch={setPlayerSearch}
            playerTimeframe={playerTimeframe}
            onChangePlayerTimeframe={setPlayerTimeframe}
            playerGames={playerGames}
            playerChecked={playerChecked}
            playerSearching={playerSearching}
            playerSearchProgress={playerSearchProgress}
            favouriteGames={favourites}
            doneGames={done}
            boardTheme={boardTheme}
            pieceStyle={pieceStyle}
            onRefresh={handleRefresh}
            onOpenGame={handleOpenGame}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </View>

      <SettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        boardTheme={boardTheme}
        pieceStyle={pieceStyle}
        onSelectBoardTheme={(id) =>
          setSettings((previous) => ({
            ...previous,
            boardThemeId: id,
            lightSquareId: null,
            darkSquareId: null,
          }))
        }
        onSelectPieceStyle={(id) =>
          setSettings((previous) => ({ ...previous, pieceStyleId: id }))
        }
        pieceColorId={settings.pieceColorId}
        onSelectPieceColor={(id) =>
          setSettings((previous) => ({ ...previous, pieceColorId: id }))
        }
        lightSquareId={settings.lightSquareId}
        darkSquareId={settings.darkSquareId}
        onSelectLightSquare={(id) =>
          setSettings((previous) => ({ ...previous, lightSquareId: id }))
        }
        onSelectDarkSquare={(id) =>
          setSettings((previous) => ({ ...previous, darkSquareId: id }))
        }
        showCoords={settings.showCoords}
        onToggleCoords={(value) =>
          setSettings((previous) => ({ ...previous, showCoords: value }))
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#0e1116',
  },
  container: {
    flex: 1,
    backgroundColor: '#0e1116',
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#9aa8ba',
    fontSize: 13,
    marginTop: 12,
  },
});
