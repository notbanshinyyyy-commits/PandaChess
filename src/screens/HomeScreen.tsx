import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import GameCard from '../components/GameCard';
import { formatTournamentLocation } from '../pgn';
import {
  BoardTheme,
  Game,
  PieceStyle,
  PlayerTimeframe,
  PlayerTournamentCheck,
  TabId,
  TournamentOption,
} from '../types';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const TABS: {
  id: TabId;
  label: string;
  icon: IconName;
  activeIcon: IconName;
}[] = [
  {
    id: 'games',
    label: 'Games',
    icon: 'game-controller-outline',
    activeIcon: 'game-controller',
  },
  {
    id: 'done',
    label: 'Done',
    icon: 'checkmark-done-outline',
    activeIcon: 'checkmark-done',
  },
  {
    id: 'favourites',
    label: 'Favourites',
    icon: 'bookmark-outline',
    activeIcon: 'bookmark',
  },
  {
    id: 'players',
    label: 'Players',
    icon: 'people-outline',
    activeIcon: 'people',
  },
];

const pluralGames = (count: number): string =>
  `${count} game${count === 1 ? '' : 's'}`;

const pluralRounds = (count: number): string =>
  `${count} round${count === 1 ? '' : 's'}`;

const PLAYER_TIMEFRAMES: { id: PlayerTimeframe; label: string }[] = [
  { id: 'week', label: '1 week' },
  { id: 'month3', label: '3 months' },
  { id: 'year', label: '1 year' },
  { id: 'all', label: 'All time' },
];

export type HomeScreenProps = {
  games: Game[];
  loading: boolean;
  catalogLoading: boolean;
  offline: boolean;
  progressDone: number;
  progressTotal: number;
  tournaments: TournamentOption[];
  catalogLoadingMore: boolean;
  catalogCanLoadMore: boolean;
  onLoadMoreTournaments: () => void;
  selectedTournamentId: string | null;
  onSelectTournament: (tournament: TournamentOption) => void;
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
  search: string;
  onChangeSearch: (value: string) => void;
  playerSearch: string;
  onChangePlayerSearch: (value: string) => void;
  playerTimeframe: PlayerTimeframe;
  onChangePlayerTimeframe: (value: PlayerTimeframe) => void;
  playerGames: Game[];
  playerChecked: PlayerTournamentCheck[];
  playerSearching: boolean;
  playerSearchProgress: { done: number; total: number };
  favouriteGames: Record<string, Game>;
  doneGames: Record<string, Game>;
  boardTheme: BoardTheme;
  pieceStyle: PieceStyle;
  onRefresh: () => void;
  onOpenGame: (game: Game) => void;
  onOpenSettings: () => void;
};

const HomeScreen: React.FC<HomeScreenProps> = ({
  games,
  loading,
  catalogLoading,
  offline,
  progressDone,
  progressTotal,
  tournaments,
  catalogLoadingMore,
  catalogCanLoadMore,
  onLoadMoreTournaments,
  selectedTournamentId,
  onSelectTournament,
  activeTab,
  onChangeTab,
  search,
  onChangeSearch,
  playerSearch,
  onChangePlayerSearch,
  playerTimeframe,
  onChangePlayerTimeframe,
  playerGames,
  playerChecked,
  playerSearching,
  playerSearchProgress,
  favouriteGames,
  doneGames,
  boardTheme,
  pieceStyle,
  onRefresh,
  onOpenGame,
  onOpenSettings,
}) => {
  const { width } = useWindowDimensions();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const gap = 12;
  const horizontalPad = 16;
  const cardWidth = Math.max(
    140,
    Math.floor((width - horizontalPad * 2 - gap) / 2)
  );
  const miniSize = Math.min(cardWidth - 16, 150);

  const selectedTournament =
    tournaments.find((item) => item.id === selectedTournamentId) ||
    tournaments[0] ||
    null;

  const tabGames = useMemo(() => {
    if (activeTab === 'done') return Object.values(doneGames);
    if (activeTab === 'favourites') return Object.values(favouriteGames);
    return games;
  }, [activeTab, doneGames, favouriteGames, games]);

  const playerQuery = playerSearch.trim();
  const hasQuery =
    activeTab === 'players'
      ? playerQuery.length > 0
      : search.trim().length > 0;

  const filteredGames = useMemo(() => {
    if (activeTab === 'players') {
      const tokens = playerQuery.toLowerCase().split(/\s+/).filter(Boolean);
      if (tokens.length === 0) return [];
      return playerGames.filter((game) => {
        const matches = (name: string) => {
          const normalized = name.toLowerCase();
          return tokens.every((token) => normalized.includes(token));
        };
        return matches(game.white) || matches(game.black);
      });
    }
    const query = search.trim().toLowerCase();
    if (!query) return tabGames;
    return tabGames.filter((game) => {
      const haystack = [
        game.white,
        game.black,
        game.event,
        game.broadcastName,
        game.location,
        game.round,
        game.opening,
        game.eco,
        game.result,
        game.date,
        game.site,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [activeTab, games, playerGames, playerQuery, search, tabGames]);

  const playerTournaments = useMemo(() => {
    const names: Record<string, string> = {};
    filteredGames.forEach((game) => {
      const name = game.broadcastName || game.event || 'Tournament';
      if (!names[name]) names[name] = name;
    });
    return Object.values(names);
  }, [filteredGames]);
  const playerResultSummary =
    activeTab === 'players' && filteredGames.length > 0
      ? `${pluralGames(filteredGames.length)} in ${playerTournaments.length} tournament${
          playerTournaments.length === 1 ? '' : 's'
        }`
      : '';
  const playerCheckedCount = playerChecked.filter(
    (item) => item.status === 'checked'
  ).length;

  const tournamentMeta = (tournament: TournamentOption): string =>
    [
      formatTournamentLocation(tournament.location),
      tournament.roundCount > 0 ? pluralRounds(tournament.roundCount) : '',
    ]
      .filter(Boolean)
      .join(' \u00b7 ');

  const renderHeader = () => (
    <View style={styles.listHeader}>
      <Text style={styles.intro}>
        Browse games from every round of every listed tournament. Choose a
        tournament, or use Players to search a name across all tournaments in
        the selected time frame.
      </Text>

      {loading && activeTab === 'games' ? (
        <View style={styles.statusCard}>
          <ActivityIndicator color="#6ea8fe" size="small" />
          <View style={styles.statusTextWrap}>
            <Text style={styles.statusTitle}>
              Fetching tournament games
            </Text>
            <Text style={styles.statusSub}>
              {progressTotal > 0
                ? `Loaded ${progressDone} of ${progressTotal} rounds`
                : 'Connecting to the worldwide broadcast feed...'}
            </Text>
          </View>
        </View>
      ) : null}

      {activeTab === 'players' && playerSearching ? (
        <View style={styles.statusCard}>
          <ActivityIndicator color="#6ea8fe" size="small" />
          <View style={styles.statusTextWrap}>
            <Text style={styles.statusTitle}>Searching all tournaments</Text>
            <Text style={styles.statusSub}>
              {playerSearchProgress.total > 0
                ? `Checked ${playerSearchProgress.done} of ${playerSearchProgress.total} tournaments in this time frame`
                : 'Looking through broadcasts in the selected time frame...'}
            </Text>
          </View>
        </View>
      ) : null}

      {!loading && offline ? (
        <View style={styles.offlineCard}>
          <Text style={styles.offlineTitle}>Offline sample mode</Text>
          <Text style={styles.offlineSub}>
            The live tournament feed could not be reached. Offline sample games
            are used when available; tap Refresh to try again.
          </Text>
        </View>
      ) : null}

      {activeTab === 'games' ? (
        <View style={styles.tournamentBlock}>
          <Text style={styles.fieldLabel}>TOURNAMENT</Text>
          <Pressable
            style={({ pressed }) => [
              styles.dropdownButton,
              dropdownOpen && styles.dropdownButtonOpen,
              pressed && tournaments.length > 0 && styles.buttonPressed,
            ]}
            onPress={() => {
              const next = !dropdownOpen;
              setDropdownOpen(next);
              if (next && catalogCanLoadMore) onLoadMoreTournaments();
            }}
            disabled={tournaments.length === 0}
          >
            <View style={styles.dropdownIconWrap}>
              <Ionicons name="trophy-outline" size={18} color="#ffd166" />
            </View>
            <View style={styles.dropdownTextWrap}>
              <Text style={styles.dropdownName} numberOfLines={1}>
                {selectedTournament
                  ? selectedTournament.name
                  : catalogLoading
                    ? 'Loading tournaments...'
                    : 'No tournaments available'}
              </Text>
              <Text style={styles.dropdownMeta} numberOfLines={1}>
                {selectedTournament
                  ? tournamentMeta(selectedTournament)
                  : 'Choose a broadcast to load its games'}
              </Text>
            </View>
            <Ionicons
              name={dropdownOpen ? 'chevron-up' : 'chevron-down'}
              size={20}
              color="#9fb0c8"
            />
          </Pressable>

          {dropdownOpen ? (
            <View style={styles.dropdownPanel}>
              <ScrollView
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
                style={styles.dropdownScroll}
              >
                {tournaments.map((tournament) => {
                  const selected = selectedTournament?.id === tournament.id;
                  return (
                    <Pressable
                      key={tournament.id}
                      style={({ pressed }) => [
                        styles.dropdownItem,
                        selected && styles.dropdownItemSelected,
                        pressed && styles.buttonPressed,
                      ]}
                      onPress={() => {
                        setDropdownOpen(false);
                        onSelectTournament(tournament);
                      }}
                    >
                      <View style={styles.dropdownItemText}>
                        <Text
                          style={[
                            styles.dropdownItemName,
                            selected && styles.dropdownItemNameSelected,
                          ]}
                          numberOfLines={2}
                        >
                          {tournament.name}
                        </Text>
                        <Text
                          style={styles.dropdownItemMeta}
                          numberOfLines={1}
                        >
                          {tournamentMeta(tournament)}
                        </Text>
                      </View>
                      {tournament.live ? (
                        <View style={styles.livePill}>
                          <View style={styles.liveDot} />
                          <Text style={styles.liveText}>LIVE</Text>
                        </View>
                      ) : null}
                      {selected ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={18}
                          color="#6ea8fe"
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Pressable
                style={({ pressed }) => [
                  styles.loadMoreButton,
                  pressed && styles.buttonPressed,
                  (catalogLoadingMore || !catalogCanLoadMore) &&
                    styles.buttonDisabled,
                ]}
                onPress={onLoadMoreTournaments}
                disabled={catalogLoadingMore || !catalogCanLoadMore}
              >
                {catalogLoadingMore ? (
                  <ActivityIndicator color="#6ea8fe" size="small" />
                ) : (
                  <Ionicons
                    name={catalogCanLoadMore ? 'download-outline' : 'checkmark-done'}
                    size={15}
                    color="#9fb4d2"
                  />
                )}
                <Text style={styles.loadMoreText}>
                  {catalogLoadingMore
                    ? 'Loading more tournaments...'
                    : catalogCanLoadMore
                      ? 'Load more tournaments'
                      : 'All tournaments loaded'}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}

      {activeTab === 'players' ? (
        <>
          <View style={styles.searchWrap}>
            <Ionicons name="people-outline" size={18} color="#7f8da1" />
            <TextInput
              value={playerSearch}
              onChangeText={onChangePlayerSearch}
              placeholder="Search a player across tournaments..."
              placeholderTextColor="#667383"
              style={styles.searchInput}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              selectionColor="#6ea8fe"
            />
            {playerSearch.length > 0 ? (
              <Pressable
                onPress={() => onChangePlayerSearch('')}
                style={({ pressed }) => [
                  styles.searchClear,
                  pressed && styles.buttonPressed,
                ]}
                accessibilityLabel="Clear player search"
              >
                <Ionicons name="close-circle" size={18} color="#8b99ac" />
              </Pressable>
            ) : null}
          </View>
          <View style={styles.timeframeBlock}>
            <Text style={styles.fieldLabel}>TIME FRAME</Text>
            <View style={styles.timeframeRow}>
              {PLAYER_TIMEFRAMES.map((option) => {
                const selected = option.id === playerTimeframe;
                return (
                  <Pressable
                    key={option.id}
                    style={({ pressed }) => [
                      styles.timeframeChip,
                      selected && styles.timeframeChipActive,
                      pressed && styles.buttonPressed,
                    ]}
                    onPress={() => onChangePlayerTimeframe(option.id)}
                  >
                    <Text
                      style={[
                        styles.timeframeChipText,
                        selected && styles.timeframeChipTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <Text style={styles.playerHint}>
            {playerQuery
              ? 'Showing every tournament this player appeared in during the selected time frame.'
              : 'Search a player to see every tournament they played in during the selected time frame.'}
          </Text>
          {playerChecked.length > 0 ? (
            <View style={styles.checkedToursCard}>
              <View style={styles.checkedToursHeader}>
                <Text style={[styles.fieldLabel, styles.checkedToursLabel]}>
                  TOURNAMENTS CHECKED
                </Text>
                <Text style={styles.checkedToursCount}>
                  {`${playerCheckedCount} of ${playerChecked.length}`}
                </Text>
              </View>
              <ScrollView
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
                style={styles.checkedToursScroll}
              >
                {playerChecked.map((item) => (
                  <View key={item.id} style={styles.checkedTourRow}>
                    {item.status === 'checking' ? (
                      <ActivityIndicator color="#6ea8fe" size="small" />
                    ) : item.status === 'checked' ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={14}
                        color="#69d89a"
                      />
                    ) : (
                      <Ionicons
                        name="ellipse-outline"
                        size={14}
                        color="#5f6d80"
                      />
                    )}
                    <Text style={styles.checkedTourName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.checkedTourStatus}>
                      {item.status === 'checked'
                        ? item.matches > 0
                          ? item.matches === 1
                            ? '1 match'
                            : `${item.matches} matches`
                          : 'No matches'
                        : item.status === 'checking'
                          ? 'Checking...'
                          : 'Waiting'}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </>
      ) : (
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color="#7f8da1" />
          <TextInput
            value={search}
            onChangeText={onChangeSearch}
            placeholder={
              activeTab === 'games'
                ? 'Search player, tournament, opening...'
                : activeTab === 'done'
                  ? 'Search reviewed games...'
                  : 'Search favourite games...'
            }
            placeholderTextColor="#667383"
            style={styles.searchInput}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            selectionColor="#6ea8fe"
          />
          {search.length > 0 ? (
            <Pressable
              onPress={() => onChangeSearch('')}
              style={({ pressed }) => [
                styles.searchClear,
                pressed && styles.buttonPressed,
              ]}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color="#8b99ac" />
            </Pressable>
          ) : null}
        </View>
      )}

      {filteredGames.length > 0 && (activeTab !== 'games' || !loading) ? (
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>
            {activeTab === 'games'
              ? 'Tournament games'
              : activeTab === 'players'
                ? 'Player tournaments'
                : activeTab === 'done'
                  ? 'Reviewed games'
                  : 'Favourite games'}
          </Text>
          <Text style={styles.sectionCount} numberOfLines={1}>
            {activeTab === 'players'
              ? playerResultSummary
              : hasQuery
                ? `${filteredGames.length} of ${pluralGames(tabGames.length)}`
                : pluralGames(tabGames.length)}
          </Text>
        </View>
      ) : null}

      {activeTab === 'players' && filteredGames.length > 0 ? (
        <View style={styles.playerTournamentsWrap}>
          <Text style={styles.playerTournamentsLabel}>
            TOURNAMENTS PLAYED
          </Text>
          <View style={styles.playerTournamentsList}>
            {playerTournaments.map((name) => (
              <View key={name} style={styles.playerTournamentChip}>
                <Ionicons name="trophy-outline" size={11} color="#ffd166" />
                <Text
                  style={styles.playerTournamentText}
                  numberOfLines={1}
                >
                  {name}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );

  const renderEmpty = () => {
    if (activeTab === 'games' && loading) {
      return (
        <View style={styles.emptyWrap}>
          <ActivityIndicator color="#6ea8fe" size="large" />
          <Text style={styles.emptyText}>Loading every tournament game...</Text>
        </View>
      );
    }
    if (activeTab === 'players' && playerSearching) {
      return (
        <View style={styles.emptyWrap}>
          <ActivityIndicator color="#6ea8fe" size="large" />
          <Text style={styles.emptyText}>
            Searching every tournament in the selected time frame...
          </Text>
        </View>
      );
    }
    if (activeTab === 'players') {
      if (!playerQuery) {
        return (
          <View style={styles.emptyWrap}>
            <Ionicons name="people-outline" size={32} color="#4f5d70" />
            <Text style={styles.emptyTitle}>Search for a player</Text>
            <Text style={styles.emptyText}>
              Type a player's name to see every tournament they played in
              within the selected time frame.
            </Text>
          </View>
        );
      }
      if (filteredGames.length === 0) {
        return (
          <View style={styles.emptyWrap}>
            <Ionicons name="search-outline" size={30} color="#4f5d70" />
            <Text style={styles.emptyTitle}>No games found for that player</Text>
            <Text style={styles.emptyText}>
              {`No player in this time frame matches "${playerQuery}". Check the spelling, try a last name, or choose a wider time frame.`}
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.emptyButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => onChangePlayerSearch('')}
            >
              <Text style={styles.emptyButtonText}>Clear player search</Text>
            </Pressable>
          </View>
        );
      }
    }
    if (hasQuery) {
      return (
        <View style={styles.emptyWrap}>
          <Ionicons name="search-outline" size={30} color="#4f5d70" />
          <Text style={styles.emptyTitle}>No games match your search</Text>
          <Text style={styles.emptyText}>
            Try another player, tournament, opening, or result.
          </Text>
          <Pressable
            style={({ pressed }) => [
              styles.emptyButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => onChangeSearch('')}
          >
            <Text style={styles.emptyButtonText}>Clear search</Text>
          </Pressable>
        </View>
      );
    }
    if (activeTab === 'done') {
      return (
        <View style={styles.emptyWrap}>
          <Ionicons
            name="checkmark-done-outline"
            size={32}
            color="#4f5d70"
          />
          <Text style={styles.emptyTitle}>No reviewed games yet</Text>
          <Text style={styles.emptyText}>
            Open any game, review the moves, and tap Done to keep it here.
          </Text>
          <Pressable
            style={({ pressed }) => [
              styles.emptyButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => onChangeTab('games')}
          >
            <Text style={styles.emptyButtonText}>Browse games</Text>
          </Pressable>
        </View>
      );
    }
    if (activeTab === 'favourites') {
      return (
        <View style={styles.emptyWrap}>
          <Ionicons name="bookmark-outline" size={32} color="#4f5d70" />
          <Text style={styles.emptyTitle}>No favourite games yet</Text>
          <Text style={styles.emptyText}>
            Open a tournament game, tap Save, and it will appear in
            Favourites.
          </Text>
          <Pressable
            style={({ pressed }) => [
              styles.emptyButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => onChangeTab('games')}
          >
            <Text style={styles.emptyButtonText}>Browse games</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View style={styles.emptyWrap}>
        <Ionicons name="albums-outline" size={32} color="#4f5d70" />
        <Text style={styles.emptyTitle}>
          {games.length === 0 ? 'No games available yet' : 'No games loaded'}
        </Text>
        <Text style={styles.emptyText}>
          {games.length === 0
            ? 'This tournament may not have started yet or has no published games.'
            : "Refresh to fetch this tournament's games again."}
        </Text>
        <Pressable
          style={({ pressed }) => [
            styles.emptyButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={onRefresh}
        >
          <Text style={styles.emptyButtonText}>Try again</Text>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topHeader}>
        <View style={styles.topRow}>
          <View style={styles.brandBlock}>
            <Text style={styles.brand}>PandaChess</Text>
            <Text style={styles.tagline}>
              World tournaments, move by move
            </Text>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.headerButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={onOpenSettings}
            accessibilityLabel="Board settings"
          >
            <Ionicons name="settings-outline" size={16} color="#d6e2f4" />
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
            accessibilityLabel="Refresh tournament games"
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Ionicons name="refresh" size={15} color="#ffffff" />
            )}
            <Text style={styles.refreshButtonText}>
              {loading ? '...' : 'Refresh'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.tabBar}>
          {TABS.map((tab) => {
            const selected = tab.id === activeTab;
            return (
              <Pressable
                key={tab.id}
                style={({ pressed }) => [
                  styles.tabItem,
                  selected && styles.tabItemActive,
                  pressed && styles.buttonPressed,
                ]}
                onPress={() => onChangeTab(tab.id)}
              >
                <Ionicons
                  name={selected ? tab.activeIcon : tab.icon}
                  size={18}
                  color={selected ? '#eaf1ff' : '#778497'}
                />
                <Text
                  style={[styles.tabLabel, selected && styles.tabLabelActive]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        style={styles.list}
        data={filteredGames}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        numColumns={2}
        columnWrapperStyle={styles.columnWrapper}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={renderHeader()}
        ListEmptyComponent={renderEmpty()}
        extraData={[
          activeTab,
          favouriteGames,
          doneGames,
          playerSearch,
          playerTimeframe,
          playerGames,
          playerChecked,
          playerSearching,
          catalogLoadingMore,
          catalogCanLoadMore,
          search,
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item }) => (
          <View
            style={[
              styles.cardHolder,
              { width: cardWidth, marginBottom: gap },
            ]}
          >
            <GameCard
              game={item}
              theme={boardTheme}
              pieceStyle={pieceStyle}
              miniSize={Math.min(miniSize, cardWidth - 16)}
              isFavourite={!!favouriteGames[item.id]}
              isDone={!!doneGames[item.id]}
              onPress={() => onOpenGame(item)}
            />
          </View>
        )}
        ListFooterComponent={
          filteredGames.length > 0 ? (
            <Text style={styles.footerNote}>
              Tournament games are loaded from Lichess broadcasts. Players
              search checks every listed tournament in the selected time
              frame. Saved and reviewed games stay on this device, and every
              move gets a chess.com-style rating and explanation.
            </Text>
          ) : null
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0e1116',
  },
  topHeader: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#19212b',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  brandBlock: {
    flex: 1,
    paddingRight: 8,
  },
  brand: {
    color: '#f4f7fb',
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  tagline: {
    color: '#8b97a8',
    fontSize: 11.5,
    marginTop: 1,
  },
  headerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1c2430',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#2c3646',
    marginLeft: 6,
  },
  headerButtonText: {
    color: '#d6e2f4',
    fontSize: 11.5,
    fontWeight: '700',
    marginLeft: 5,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2d5fd8',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    marginLeft: 6,
  },
  refreshButtonText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '800',
    marginLeft: 5,
  },
  buttonPressed: {
    opacity: 0.82,
    transform: [{ translateY: 2 }, { scale: 0.97 }],
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#141a23',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: '#222c39',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
    borderRadius: 10,
    marginHorizontal: 2,
  },
  tabItemActive: {
    backgroundColor: '#243247',
  },
  tabLabel: {
    color: '#7d899b',
    fontSize: 9.5,
    fontWeight: '800',
    marginTop: 2,
  },
  tabLabelActive: {
    color: '#eaf1ff',
  },
  tabCount: {
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: '#202a37',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  tabCountActive: {
    backgroundColor: '#36537d',
  },
  tabCountText: {
    color: '#8592a4',
    fontSize: 8,
    fontWeight: '900',
  },
  tabCountTextActive: {
    color: '#ffffff',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 34,
  },
  columnWrapper: {
    paddingHorizontal: 16,
    justifyContent: 'space-between',
  },
  listHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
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
  tournamentBlock: {
    marginBottom: 10,
  },
  fieldLabel: {
    color: '#7f8b9c',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 6,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#171e28',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#283343',
  },
  dropdownButtonOpen: {
    borderColor: '#4d7fd8',
  },
  dropdownIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#212b39',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  dropdownTextWrap: {
    flex: 1,
    marginRight: 8,
  },
  dropdownName: {
    color: '#edf2f9',
    fontSize: 13.5,
    fontWeight: '800',
  },
  dropdownMeta: {
    color: '#8997aa',
    fontSize: 10.5,
    marginTop: 2,
  },
  dropdownPanel: {
    marginTop: 6,
    backgroundColor: '#141b24',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a3545',
    overflow: 'hidden',
  },
  dropdownScroll: {
    maxHeight: 252,
  },
  loadMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: '#202a37',
    backgroundColor: '#18212d',
  },
  loadMoreText: {
    color: '#9fb4d2',
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 6,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#202a37',
  },
  dropdownItemSelected: {
    backgroundColor: '#1b2a40',
  },
  dropdownItemText: {
    flex: 1,
    marginRight: 8,
  },
  dropdownItemName: {
    color: '#dce5f1',
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 17,
  },
  dropdownItemNameSelected: {
    color: '#ffffff',
  },
  dropdownItemMeta: {
    color: '#7f8da1',
    fontSize: 10.5,
    marginTop: 2,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 7,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#58d68d',
    marginRight: 4,
  },
  liveText: {
    color: '#58d68d',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#171d26',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27303d',
    paddingHorizontal: 11,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    color: '#eef3fa',
    fontSize: 12.5,
    paddingVertical: 10,
    marginLeft: 8,
  },
  searchClear: {
    paddingLeft: 7,
    paddingVertical: 5,
  },
  playerHint: {
    color: '#7f8da1',
    fontSize: 10.5,
    lineHeight: 15,
    marginTop: 0,
    marginBottom: 12,
  },
  checkedToursCard: {
    backgroundColor: '#141b24',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27303d',
    paddingHorizontal: 10,
    paddingTop: 9,
    paddingBottom: 6,
    marginBottom: 12,
  },
  checkedToursHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  checkedToursLabel: {
    marginBottom: 0,
  },
  checkedToursCount: {
    color: '#7f8da1',
    fontSize: 10,
    fontWeight: '800',
  },
  checkedToursScroll: {
    maxHeight: 168,
  },
  checkedTourRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#1e2733',
  },
  checkedTourName: {
    flex: 1,
    color: '#d4deea',
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 6,
    marginRight: 8,
  },
  checkedTourStatus: {
    color: '#8695a8',
    fontSize: 10,
    fontWeight: '700',
  },
  timeframeBlock: {
    marginBottom: 8,
  },
  timeframeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  timeframeChip: {
    backgroundColor: '#171e28',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#283343',
    paddingHorizontal: 11,
    paddingVertical: 6,
    marginRight: 6,
    marginBottom: 6,
  },
  timeframeChipActive: {
    backgroundColor: '#2d5fd8',
    borderColor: '#6b9cff',
  },
  timeframeChipText: {
    color: '#9fb0c8',
    fontSize: 11,
    fontWeight: '800',
  },
  timeframeChipTextActive: {
    color: '#ffffff',
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    color: '#eef2f7',
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 1,
    marginRight: 8,
  },
  sectionCount: {
    color: '#7c899b',
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  playerTournamentsWrap: {
    backgroundColor: '#141b24',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#263141',
    paddingHorizontal: 10,
    paddingVertical: 9,
    marginTop: 8,
  },
  playerTournamentsLabel: {
    color: '#7f8b9c',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 6,
  },
  playerTournamentsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  playerTournamentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1d2837',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 5,
    maxWidth: '100%',
  },
  playerTournamentText: {
    color: '#dbe7f7',
    fontSize: 10.5,
    fontWeight: '700',
    marginLeft: 4,
    flexShrink: 1,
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
    marginTop: 12,
    textAlign: 'center',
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
