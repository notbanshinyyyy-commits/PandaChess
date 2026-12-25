import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  SafeAreaView,
  StatusBar as NativeStatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import SettingsModal from './src/components/SettingsModal';
import GameScreen from './src/screens/GameScreen';
import HomeScreen from './src/screens/HomeScreen';
import { fetchTournamentGames, loadSampleGames } from './src/broadcast';
import { boardThemes, pieceStyles } from './src/themes';
import { Game } from './src/types';

export default function App() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [boardThemeId, setBoardThemeId] = useState('green');
  const [pieceStyleId, setPieceStyleId] = useState('classic');
  const [showCoords, setShowCoords] = useState(true);

  const loadGames = useCallback(async () => {
    setLoading(true);
    setOffline(false);
    setGames([]);
    setProgress({ done: 0, total: 0 });
    try {
      const result = await fetchTournamentGames((update) => {
        setGames(update.games);
        setProgress({ done: update.done, total: update.total });
      });
      setGames(result.games);
      setOffline(result.offline);
    } catch {
      setGames(loadSampleGames());
      setOffline(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGames();
  }, [loadGames]);

  const boardTheme =
    boardThemes.find((theme) => theme.id === boardThemeId) || boardThemes[0];
  const pieceStyle =
    pieceStyles.find((style) => style.id === pieceStyleId) || pieceStyles[0];
  const androidTop =
    Platform.OS === 'android' ? NativeStatusBar.currentHeight || 24 : 0;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={[styles.container, { paddingTop: androidTop }]}>
        {selectedGame ? (
          <GameScreen
            game={selectedGame}
            boardTheme={boardTheme}
            pieceStyle={pieceStyle}
            showCoords={showCoords}
            onBack={() => setSelectedGame(null)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : (
          <HomeScreen
            games={games}
            loading={loading}
            offline={offline}
            done={progress.done}
            total={progress.total}
            boardTheme={boardTheme}
            pieceStyle={pieceStyle}
            onRefresh={loadGames}
            onOpenGame={(game) => setSelectedGame(game)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </View>

      <SettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        boardTheme={boardTheme}
        pieceStyle={pieceStyle}
        onSelectBoardTheme={setBoardThemeId}
        onSelectPieceStyle={setPieceStyleId}
        showCoords={showCoords}
        onToggleCoords={setShowCoords}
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
});
