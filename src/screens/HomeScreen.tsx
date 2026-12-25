import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import GameCard from '../components/GameCard';
import { BoardTheme, Game, PieceStyle } from '../types';

export type HomeScreenProps = {
  games: Game[];
  loading: boolean;
  offline: boolean;
  done: number;
  total: number;
  boardTheme: BoardTheme;
  pieceStyle: PieceStyle;
  onRefresh: () => void;
  onOpenGame: (game: Game) => void;
  onOpenSettings: () => void;
};

const HomeScreen: React.FC<HomeScreenProps> = ({
  games,
  loading,
  offline,
  done,
  total,
  boardTheme,
  pieceStyle,
  onRefresh,
  onOpenGame,
  onOpenSettings,
}) => {
  const { width } = useWindowDimensions();
  const gap = 12;
  const horizontalPad = 16;
  const cardWidth = Math.max(140, Math.floor((width - horizontalPad * 2 - gap) / 2));
  const miniSize = Math.min(cardWidth - 16, 150);

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <View style={styles.brandBlock}>
          <Text style={styles.brand}>BandauChess</Text>
          <Text style={styles.tagline}>World tournaments, move by move</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.headerButton, pressed && styles.buttonPressed]}
          onPress={onOpenSettings}
        >
          <Text style={styles.headerButtonText}>Board</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [
            styles.refreshButton,
            pressed && styles.buttonPressed,
            loading && styles.buttonDisabled,
          ]}
          onPress={onRefresh}
          disabled={loading}
        >
          <Text style={styles.refreshButtonText}>{loading ? '...' : 'Refresh'}</Text>
        </Pressable>
      </View>

      <Text style={styles.intro}>
        Tap a game icon to open the board, step through every move and see why
        each move was played.
      </Text>

      {loading ? (
        <View style={styles.statusCard}>
          <ActivityIndicator color="#6ea8fe" size="small" />
          <View style={styles.statusTextWrap}>
            <Text style={styles.statusTitle}>
              Fetching live tournament PGNs
            </Text>
            <Text style={styles.statusSub}>
              {total > 0
                ? `Loaded ${done} of ${total} tournaments`
                : 'Connecting to the worldwide broadcast feed...'}
            </Text>
          </View>
        </View>
      ) : null}

      {!loading && offline ? (
        <View style={styles.offlineCard}>
          <Text style={styles.offlineTitle}>Offline sample mode</Text>
          <Text style={styles.offlineSub}>
            The live tournament feed could not be reached. Classic games are
            shown so every screen still works.
          </Text>
        </View>
      ) : null}

      {!loading && games.length > 0 ? (
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Tournament games</Text>
          <Text style={styles.sectionCount}>{games.length} PGNs</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <FlatList
      data={games}
      keyExtractor={(item, index) => `${item.id}-${index}`}
      numColumns={2}
      columnWrapperStyle={styles.columnWrapper}
      contentContainerStyle={styles.listContent}
      ListHeaderComponent={renderHeader}
      ListEmptyComponent={
        loading ? (
          <View style={styles.emptyWrap}>
            <ActivityIndicator color="#6ea8fe" size="large" />
            <Text style={styles.emptyText}>Loading tournament games...</Text>
          </View>
        ) : (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>No games loaded</Text>
            <Text style={styles.emptyText}>
              Pull refresh to fetch live tournament broadcasts again.
            </Text>
            <Pressable style={styles.emptyButton} onPress={onRefresh}>
              <Text style={styles.emptyButtonText}>Try again</Text>
            </Pressable>
          </View>
        )
      }
      renderItem={({ item }) => (
        <View style={[styles.cardHolder, { width: cardWidth, marginBottom: gap }]}>
          <GameCard
            game={item}
            theme={boardTheme}
            pieceStyle={pieceStyle}
            miniSize={Math.min(miniSize, cardWidth - 16)}
            onPress={() => onOpenGame(item)}
          />
        </View>
      )}
      ListFooterComponent={
        games.length > 0 ? (
          <Text style={styles.footerNote}>
            PGNs come from Lichess tournament broadcasts around the world.
            Evaluations use the broadcast PGN annotations, with a local
            heuristic when an evaluation is missing.
          </Text>
        ) : null
      }
      showsVerticalScrollIndicator={false}
    />
  );
};

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 34,
  },
  columnWrapper: {
    paddingHorizontal: 16,
    justifyContent: 'space-between',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  brandBlock: {
    flex: 1,
    paddingRight: 8,
  },
  brand: {
    color: '#f4f7fb',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  tagline: {
    color: '#8b97a8',
    fontSize: 12,
    marginTop: 1,
  },
  headerButton: {
    backgroundColor: '#1c2430',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#2c3646',
    marginLeft: 6,
  },
  headerButtonText: {
    color: '#d6e2f4',
    fontSize: 12,
    fontWeight: '700',
  },
  refreshButton: {
    backgroundColor: '#2d5fd8',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginLeft: 6,
  },
  refreshButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  buttonPressed: {
    opacity: 0.75,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  intro: {
    color: '#a6b2c2',
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 10,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#151c27',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#273349',
    marginBottom: 10,
  },
  statusTextWrap: {
    marginLeft: 11,
    flex: 1,
  },
  statusTitle: {
    color: '#e3edfb',
    fontSize: 13,
    fontWeight: '700',
  },
  statusSub: {
    color: '#8493a8',
    fontSize: 11.5,
    marginTop: 2,
  },
  offlineCard: {
    backgroundColor: '#2a2115',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#4b3921',
    marginBottom: 10,
  },
  offlineTitle: {
    color: '#ffd08a',
    fontSize: 13,
    fontWeight: '800',
  },
  offlineSub: {
    color: '#c4a97f',
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 3,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 8,
  },
  sectionTitle: {
    color: '#eef2f7',
    fontSize: 15,
    fontWeight: '800',
  },
  sectionCount: {
    color: '#7c899b',
    fontSize: 11,
    fontWeight: '700',
  },
  cardHolder: {
    marginBottom: 12,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingHorizontal: 30,
    paddingVertical: 44,
  },
  emptyTitle: {
    color: '#e8eef6',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptyText: {
    color: '#8b97a8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 8,
  },
  emptyButton: {
    marginTop: 16,
    backgroundColor: '#2d5fd8',
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  emptyButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  footerNote: {
    color: '#657181',
    fontSize: 10.5,
    lineHeight: 15,
    paddingHorizontal: 18,
    paddingTop: 6,
  },
});

export default HomeScreen;
