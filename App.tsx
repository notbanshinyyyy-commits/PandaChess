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
  boardThemes,
  darkSquareOptions,
  lightSquareOptions,
  pieceColorPalettes,
  pieceStyles,
} from './src/themes';
import { Game, TabId, TournamentOption } from './src/types';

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
  const [tours, setTours] = useState<TournamentOption[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(
    null
  );
  const [favourites, setFavourites] = useState<Record<string, Game>>({});
  const [done, setDone] = useState<Record<string, Game>>({});
  const [initialPly, setInitialPly] = useState<number | null>(null);
  const [initialFlipped, setInitialFlipped] = useState(false);

  const hydratedRef = useRef(false);
  const restoredTournamentRef = useRef<string | null>(null);
  const requestRef = useRef(0);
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
    favourites,
    done,
    selectedGame,
  };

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
      favourites: latest.favourites,
      done: latest.done,
      lastGame: latest.selectedGame,
      lastPly: latest.selectedGame ? viewed.ply : null,
      lastFlipped: latest.selectedGame ? viewed.flipped : false,
    };
    await savePersistedState(snapshot);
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

  const loadTournament = useCallback(async (tournament: TournamentOption) => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setOffline(false);
    setGames([]);
    setProgress({ done: 0, total: 0 });
    try {
      const result = await fetchTournamentGames(tournament, (update) => {
        if (requestRef.current !== requestId) return;
        setGames(update.games);
        setProgress({ done: update.done, total: update.total });
      });
      if (requestRef.current !== requestId) return;
      setGames(result.games);
      setOffline(result.offline);
    } catch {
      if (requestRef.current !== requestId) return;
      setGames(loadSampleGames());
      setOffline(true);
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    const bootstrap = async () => {
      setCatalogLoading(true);
      try {
        const catalog = await fetchTournamentCatalog();
        if (!active) return;
        setTours(catalog.tournaments);
        const storedId = restoredTournamentRef.current;
        const chosen =
          catalog.tournaments.find((tournament) => tournament.id === storedId) ||
          catalog.tournaments.find(
            (tournament) => tournament.id === catalog.defaultTournamentId
          ) ||
          catalog.tournaments[0] ||
          null;
        setOffline(catalog.offline);
        if (chosen) {
          setSelectedTournamentId(chosen.id);
          await loadTournament(chosen);
        } else {
          setGames(loadSampleGames());
          setOffline(true);
          setLoading(false);
        }
      } catch {
        if (!active) return;
        setGames(loadSampleGames());
        setOffline(true);
        setLoading(false);
      } finally {
        if (active) setCatalogLoading(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [hydrated, loadTournament]);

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
      void loadTournament(tournament);
    },
    [loadTournament]
  );

  const handleRefresh = useCallback(() => {
    const tournament =
      tours.find((item) => item.id === selectedTournamentId) || tours[0];
    if (tournament) {
      setSelectedTournamentId(tournament.id);
      void loadTournament(tournament);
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
            selectedTournamentId={selectedTournamentId}
            onSelectTournament={handleSelectTournament}
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            search={search}
            onChangeSearch={setSearch}
            playerSearch={playerSearch}
            onChangePlayerSearch={setPlayerSearch}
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
