import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatTournamentLocation } from '../pgn';
import { classColors, classGlyphs } from '../themes';
import { BoardTheme, Game, MoveClass, PieceStyle } from '../types';
import Board from './Board';

export type GameCardProps = {
  game: Game;
  theme: BoardTheme;
  pieceStyle: PieceStyle;
  miniSize: number;
  isFavourite?: boolean;
  isDone?: boolean;
  onPress: () => void;
};

const BADGE_ORDER: MoveClass[] = [
  'Brilliant',
  'Great',
  'Miss',
  'Blunder',
  'Mistake',
  'Inaccuracy',
];

const GameCard: React.FC<GameCardProps> = ({
  game,
  theme,
  pieceStyle,
  miniSize,
  isFavourite = false,
  isDone = false,
  onPress,
}) => {
  const summary = game.summary;
  const badges = summary
    ? BADGE_ORDER.filter((cls) => (summary.counts[cls] || 0) > 0)
        .sort((a, b) => {
          const order = ['Miss', 'Blunder', 'Mistake', 'Inaccuracy', 'Brilliant', 'Great'];
          return order.indexOf(a) - order.indexOf(b);
        })
        .slice(0, 3)
    : [];
  const resultLabel = game.result === '1/2-1/2' ? '\u00bd-\u00bd' : game.result;
  const whiteShort = game.whiteElo ? `${game.white} (${game.whiteElo})` : game.white;
  const blackShort = game.blackElo ? `${game.black} (${game.blackElo})` : game.black;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.boardWrap}>
        <Board
          fen={game.finalFen || game.initialFen}
          theme={theme}
          pieceStyle={pieceStyle}
          size={miniSize}
          lastMove={game.lastMove}
          coordinates={false}
        />
        <View style={styles.resultPill}>
          <Text style={styles.resultText}>{resultLabel || '*'}</Text>
        </View>
        {isDone || isFavourite ? (
          <View style={styles.statusStack}>
            {isDone ? (
              <View style={[styles.statusBadge, styles.doneBadge]}>
                <Ionicons name="checkmark" size={12} color="#0e1116" />
              </View>
            ) : null}
            {isFavourite ? (
              <View style={[styles.statusBadge, styles.favouriteBadge]}>
                <Ionicons name="bookmark" size={10} color="#1a1305" />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <Text style={styles.event} numberOfLines={1}>
        {game.broadcastName || game.event}
      </Text>
      <Text style={styles.location} numberOfLines={1}>
        {formatTournamentLocation(game.location)}
        {game.round ? ` \u00b7 ${game.round}` : ''}
      </Text>

      <View style={styles.players}>
        <View style={styles.playerRow}>
          <View style={[styles.pieceDot, styles.whiteDot]} />
          <Text style={styles.playerName} numberOfLines={1}>
            {whiteShort}
          </Text>
        </View>
        <View style={styles.playerRow}>
          <View style={[styles.pieceDot, styles.blackDot]} />
          <Text style={styles.playerName} numberOfLines={1}>
            {blackShort}
          </Text>
        </View>
      </View>

      <Text style={styles.opening} numberOfLines={1}>
        {[game.eco, game.opening].filter(Boolean).join(' \u00b7 ') || 'Opening unknown'}
      </Text>

      <View style={styles.footer}>
        {summary ? (
          <>
            <Text style={styles.accuracy} numberOfLines={1}>
              W {summary.whiteAccuracy}% {'\u00b7'} B {summary.blackAccuracy}%
            </Text>
            <View style={styles.badges}>
              {badges.map((cls) => (
                <View
                  key={cls}
                  style={[styles.badge, { backgroundColor: classColors[cls] }]}
                >
                  <Text style={styles.badgeText}>
                    {classGlyphs[cls]}
                    {summary.counts[cls] > 1 ? summary.counts[cls] : ''}
                  </Text>
                </View>
              ))}
              {badges.length === 0 ? (
                <View style={[styles.badge, { backgroundColor: classColors.Book }]}>
                  <Text style={styles.badgeText}>book</Text>
                </View>
              ) : null}
            </View>
          </>
        ) : null}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#171b22',
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: '#252b36',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ translateY: 2 }, { scale: 0.985 }],
  },
  boardWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  resultPill: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'rgba(9, 12, 16, 0.86)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  resultText: {
    color: '#f2f5f8',
    fontSize: 11,
    fontWeight: '800',
  },
  statusStack: {
    position: 'absolute',
    top: 4,
    left: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusBadge: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 3,
  },
  doneBadge: {
    backgroundColor: '#69d89a',
  },
  favouriteBadge: {
    backgroundColor: '#ffd166',
  },
  event: {
    color: '#eef1f4',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 1,
  },
  location: {
    color: '#8792a2',
    fontSize: 10,
    marginBottom: 5,
  },
  players: {
    marginBottom: 4,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 1,
  },
  pieceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 5,
    borderWidth: 1,
  },
  whiteDot: {
    backgroundColor: '#f5f2ea',
    borderColor: '#b9b6ac',
  },
  blackDot: {
    backgroundColor: '#1a1a1a',
    borderColor: '#7b838f',
  },
  playerName: {
    color: '#cfd5dc',
    fontSize: 10.5,
    fontWeight: '600',
    flex: 1,
  },
  opening: {
    color: '#758191',
    fontSize: 9.5,
    marginBottom: 5,
  },
  footer: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  accuracy: {
    color: '#9aa6b5',
    fontSize: 9.5,
    fontWeight: '700',
    flexShrink: 1,
    marginRight: 4,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badge: {
    minWidth: 19,
    height: 19,
    borderRadius: 6,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 3,
  },
  badgeText: {
    color: '#10141a',
    fontSize: 9.5,
    fontWeight: '900',
  },
});

export default React.memo(GameCard);
