import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Chess } from 'chess.js';
import Board from '../components/Board';
import {
  PositionAnalysis,
  analyzePosition,
  annotateGame,
  classifyMove,
  describeIntent,
  describeVerdict,
  detectFeatures,
  evaluateChess,
  formatCp,
  formatEval,
} from '../chessAnalysis';
import { classColors, classGlyphs } from '../themes';
import {
  BoardTheme,
  EvalScore,
  Game,
  GameMove,
  MoveClass,
  PieceStyle,
} from '../types';

type LegalMove = {
  from: string;
  to: string;
  san: string;
  piece?: string;
  captured?: string;
  flags?: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
};

const whiteShareForEval = (score: EvalScore | null | undefined): number => {
  if (!score) return 0.5;
  if (score.mate != null) return score.mate > 0 ? 1 : 0;
  const clamped = Math.max(-1000, Math.min(1000, score.cp));
  return 0.5 + clamped / 2000;
};

const formatSideEval = (
  score: EvalScore | null,
  side: 'w' | 'b'
): string => {
  const label = side === 'w' ? 'W' : 'B';
  if (!score) return `${label} ?`;
  if (score.mate != null) {
    const mate = side === 'w' ? score.mate : -score.mate;
    return `${label} ${mate > 0 ? `M${mate}` : `M-${Math.abs(mate)}`}`;
  }
  return `${label} ${formatCp(side === 'w' ? score.cp : -score.cp)}`;
};

export type GameScreenProps = {
  game: Game;
  boardTheme: BoardTheme;
  pieceStyle: PieceStyle;
  showCoords: boolean;
  isFavourite: boolean;
  isDone: boolean;
  initialPly?: number | null;
  initialFlipped?: boolean;
  onProgress?: (ply: number, flipped: boolean) => void;
  onToggleFavourite: (game: Game) => void;
  onToggleDone: (game: Game) => void;
  onBack: () => void;
  onOpenSettings: () => void;
};

const ClassBadge: React.FC<{ cls: MoveClass; compact?: boolean }> = ({
  cls,
  compact = false,
}) => (
  <View
    style={[
      styles.classBadge,
      { backgroundColor: classColors[cls] },
      compact && styles.classBadgeCompact,
    ]}
  >
    <Text style={[styles.classBadgeText, compact && styles.classBadgeTextCompact]}>
      {classGlyphs[cls]} {cls}
    </Text>
  </View>
);

const MiniCounts: React.FC<{ counts: Record<MoveClass, number> }> = ({ counts }) => {
  const order: MoveClass[] = [
    'Brilliant',
    'Great',
    'Miss',
    'Blunder',
    'Mistake',
    'Inaccuracy',
  ];
  const items = order.filter((cls) => (counts[cls] || 0) > 0);
  if (items.length === 0) {
    return <Text style={styles.miniCountsEmpty}>No major errors</Text>;
  }
  return (
    <View style={styles.miniCountsRow}>
      {items.map((cls) => (
        <View key={cls} style={styles.miniCountItem}>
          <View style={[styles.miniCountDot, { backgroundColor: classColors[cls] }]} />
          <Text style={styles.miniCountText}>
            {cls} {counts[cls]}
          </Text>
        </View>
      ))}
    </View>
  );
};

const GameScreen: React.FC<GameScreenProps> = ({
  game,
  boardTheme,
  pieceStyle,
  showCoords,
  isFavourite,
  isDone,
  initialPly = null,
  initialFlipped = false,
  onProgress,
  onToggleFavourite,
  onToggleDone,
  onBack,
  onOpenSettings,
}) => {
  const { width } = useWindowDimensions();
  const boardSidePadding = 4;
  const boardRowBleed = 16 - boardSidePadding;
  const evalBarWidth = 11;
  const evalColumnWidth = 34;
  const evalBarGap = 2;
  const boardRequest = Math.min(
    Math.max(
      width - boardSidePadding * 2 - evalColumnWidth - evalBarGap,
      220
    ),
    480
  );
  const boardSize = Math.floor((boardRequest - 4) / 8) * 8 + 4;
  const [analyzed, setAnalyzed] = useState<Game | null>(null);
  const [analyzing, setAnalyzing] = useState(true);
  const [ply, setPly] = useState(() =>
    typeof initialPly === 'number'
      ? Math.max(0, Math.min(game.moves.length, initialPly))
      : 0
  );
  const [flipped, setFlipped] = useState(initialFlipped);
  const [variationFen, setVariationFen] = useState<string | null>(null);
  const [variationLastMove, setVariationLastMove] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [variationSan, setVariationSan] = useState('');
  const [variationLabel, setVariationLabel] = useState('');
  const [variationBadge, setVariationBadge] = useState<MoveClass | null>(null);
  const [variationWhy, setVariationWhy] = useState('');
  const [variationVerdict, setVariationVerdict] = useState('');
  const [variationEval, setVariationEval] = useState<EvalScore | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [legalTargets, setLegalTargets] = useState<string[]>([]);
  const [positionAnalysisState, setPositionAnalysisState] = useState<{
    fen: string;
    analysis: PositionAnalysis;
  } | null>(null);
  const analysisCacheRef = useRef<Record<string, PositionAnalysis>>({});

  const resetVariation = () => {
    setVariationFen(null);
    setVariationLastMove(null);
    setVariationSan('');
    setVariationLabel('');
    setVariationBadge(null);
    setVariationWhy('');
    setVariationVerdict('');
    setVariationEval(null);
    setSelectedSquare(null);
    setLegalTargets([]);
  };

  useEffect(() => {
    setAnalyzed(null);
    setAnalyzing(true);
    setPly(
      typeof initialPly === 'number'
        ? Math.max(0, Math.min(game.moves.length, initialPly))
        : 0
    );
    setFlipped(initialFlipped);
    setVariationFen(null);
    setVariationLastMove(null);
    setVariationSan('');
    setVariationLabel('');
    setVariationBadge(null);
    setVariationWhy('');
    setVariationVerdict('');
    setVariationEval(null);
    setSelectedSquare(null);
    setLegalTargets([]);
    setPositionAnalysisState(null);
    const timer = setTimeout(() => {
      const result = annotateGame(game);
      setAnalyzed(result);
      setAnalyzing(false);
    }, 50);
    return () => clearTimeout(timer);
  }, [game, initialPly, initialFlipped]);

  const active = analyzed || game;
  const moves = active.moves;
  const totalPlies = moves.length;
  const safePly = Math.max(0, Math.min(ply, totalPlies));
  const currentMove: GameMove | null = safePly > 0 ? moves[safePly - 1] : null;

  useEffect(() => {
    onProgress?.(safePly, flipped);
  }, [safePly, flipped, onProgress]);
  const fen = currentMove ? currentMove.fenAfter : active.initialFen;
  const displayFen = variationFen || fen;
  const lastMove = variationLastMove
    ? variationLastMove
    : currentMove
    ? { from: currentMove.from, to: currentMove.to }
    : null;
  const variationActive = variationFen != null;
  const moveBadge =
    variationActive && variationBadge && variationLastMove
      ? {
          square: variationLastMove.to,
          classification: variationBadge,
        }
      : currentMove && !variationActive
      ? { square: currentMove.to, classification: currentMove.classification }
      : null;
  useEffect(() => {
    if (analyzing) {
      setPositionAnalysisState(null);
      return;
    }
    const cached = analysisCacheRef.current[displayFen];
    if (cached) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      let result: PositionAnalysis | null = null;
      try {
        result = analyzePosition(displayFen);
      } catch {
        result = null;
      }
      if (cancelled || !result) return;
      analysisCacheRef.current[displayFen] = result;
      setPositionAnalysisState({ fen: displayFen, analysis: result });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [analyzing, displayFen]);
  const cachedAnalysis = !analyzing
    ? analysisCacheRef.current[displayFen] || null
    : null;
  const positionAnalysis =
    positionAnalysisState && positionAnalysisState.fen === displayFen
      ? positionAnalysisState.analysis
      : cachedAnalysis;
  const bestSuggestion = positionAnalysis?.best || null;
  const secondSuggestion = positionAnalysis?.second || null;
  const evalScore = positionAnalysis?.evalScore || null;
  const variationEvalScore = positionAnalysis?.evalScore || variationEval;
  const startEval =
    currentMove == null && moves.length > 0 ? moves[0].evalBefore || null : null;
  const displayEvalScore =
    positionAnalysis?.evalScore ||
    (variationActive ? variationEval : currentMove?.evalAfter) ||
    startEval ||
    null;
  const whiteAtBottom = !flipped;
  const topEvalLabel = formatSideEval(
    displayEvalScore,
    whiteAtBottom ? 'b' : 'w'
  );
  const bottomEvalLabel = formatSideEval(
    displayEvalScore,
    whiteAtBottom ? 'w' : 'b'
  );
  const evalWhiteHeight = Math.round(
    boardSize * whiteShareForEval(displayEvalScore)
  );
  const arrowLineWidth = Math.max(4, Math.round(boardSize * 0.014));
  const arrows =
    positionAnalysis && !analyzing
      ? [
          ...(secondSuggestion
            ? [
                {
                  from: secondSuggestion.from,
                  to: secondSuggestion.to,
                  color: '#7db7ff',
                  opacity: 0.36,
                  width: Math.max(3, Math.round(arrowLineWidth * 0.75)),
                },
              ]
            : []),
          ...(bestSuggestion
            ? [
                {
                  from: bestSuggestion.from,
                  to: bestSuggestion.to,
                  color: '#2f80ed',
                  opacity: 0.9,
                  width: arrowLineWidth,
                },
              ]
            : []),
        ]
      : [];
  const summary = active.summary;
  const resultLabel = active.result === '1/2-1/2' ? '\u00bd-\u00bd' : active.result || '*';

  const clearBoardInput = () => {
    if (variationActive) {
      resetVariation();
    } else if (selectedSquare || legalTargets.length > 0) {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  };

  const go = (nextPly: number) => {
    clearBoardInput();
    setPly(Math.max(0, Math.min(totalPlies, nextPly)));
  };

  const stepPly = (delta: number) => {
    clearBoardInput();
    setPly((current) =>
      Math.max(0, Math.min(totalPlies, current + delta))
    );
  };

  const handleSquarePress = (square: string) => {
    let chess: Chess;
    try {
      chess = new Chess(displayFen);
    } catch {
      return;
    }
    let legal: LegalMove[] = [];
    try {
      legal = chess.moves({ verbose: true }) as unknown as LegalMove[];
    } catch {
      legal = [];
    }
    if (selectedSquare) {
      const candidates = legal.filter(
        (move) => move.from === selectedSquare && move.to === square
      );
      const chosen =
        candidates.find((move) => move.promotion === 'q') || candidates[0];
      if (chosen) {
        try {
          const next = new Chess(displayFen);
          const played = next.move(
            chosen.promotion
              ? {
                  from: chosen.from,
                  to: chosen.to,
                  promotion: chosen.promotion,
                }
              : { from: chosen.from, to: chosen.to }
          );
          if (!played) return;
          const playedSan = played.san || chosen.san;
          const nextFen = next.fen();
          const beforeEval = evaluateChess(chess);
          const afterEval = evaluateChess(next);
          const moverColor = chess.turn();
          const fullMove = parseInt(displayFen.split(' ')[5] || '1', 10) || 1;
          const moveLabel = `${fullMove}${moverColor === 'w' ? '.' : '...'} ${playedSan}`;
          const draftMove: GameMove = {
            ply: safePly + 1,
            moveNumber: fullMove,
            color: moverColor,
            san: playedSan,
            from: chosen.from,
            to: chosen.to,
            piece: chosen.piece || 'p',
            captured: chosen.captured,
            promotion: chosen.promotion,
            flags: chosen.flags || '',
            gaveCheck: playedSan.includes('+') || playedSan.includes('#'),
            checkmate: next.isCheckmate(),
            fenAfter: nextFen,
            evalBefore: beforeEval,
            evalAfter: afterEval,
            evalSource: 'local',
            classification: 'Good',
            why: '',
            verdict: '',
            coach: '',
          };
          const features = detectFeatures(draftMove, undefined);
          const classified = classifyMove(
            draftMove,
            beforeEval,
            afterEval,
            null,
            features
          );
          const priorAnalysis =
            analysisCacheRef.current[displayFen] || positionAnalysis;
          const priorBest = priorAnalysis?.best || null;
          const bestHint =
            priorBest &&
            !(priorBest.from === chosen.from && priorBest.to === chosen.to) &&
            (classified.classification === 'Inaccuracy' ||
              classified.classification === 'Mistake' ||
              classified.classification === 'Blunder' ||
              classified.classification === 'Miss')
              ? priorBest.san
              : undefined;
          const why = describeIntent(draftMove, features);
          const verdict = describeVerdict(
            draftMove,
            beforeEval,
            afterEval,
            classified.classification,
            classified.delta,
            features,
            bestHint
          );
          setVariationFen(nextFen);
          setVariationLastMove({ from: chosen.from, to: chosen.to });
          setVariationSan(playedSan);
          setVariationLabel(moveLabel);
          setVariationBadge(classified.classification);
          setVariationWhy(why);
          setVariationVerdict(verdict);
          setVariationEval(afterEval);
          setSelectedSquare(null);
          setLegalTargets([]);
        } catch {
          return;
        }
        return;
      }
    }
    const ownMoves = legal.filter((move) => move.from === square);
    if (ownMoves.length > 0) {
      setSelectedSquare(square);
      setLegalTargets(Array.from(new Set(ownMoves.map((move) => move.to))));
    } else {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  };

  const headerLine = useMemo(
    () =>
      [active.location, active.date, active.round]
        .filter(Boolean)
        .join(' \u00b7 '),
    [active.location, active.date, active.round]
  );

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable
          style={({ pressed }) => [styles.topButton, pressed && styles.pressed]}
          onPress={onBack}
          accessibilityLabel="Back to games"
        >
          <Ionicons name="chevron-back" size={18} color="#d7e3f5" />
          <Text style={[styles.topButtonText, styles.topButtonTextWithIcon]}>
            Games
          </Text>
        </Pressable>
        <Text style={styles.topTitle}>Game analysis</Text>
        <Pressable
          style={({ pressed }) => [styles.topButton, pressed && styles.pressed]}
          onPress={onOpenSettings}
          accessibilityLabel="Board settings"
        >
          <Ionicons name="settings-outline" size={15} color="#d7e3f5" />
          <Text style={[styles.topButtonText, styles.topButtonTextWithIcon]}>
            Board
          </Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.matchHeader}>
          <Text style={styles.eventName} numberOfLines={2}>
            {active.broadcastName || active.event}
          </Text>
          {headerLine ? (
            <Text style={styles.eventMeta} numberOfLines={1}>
              {headerLine}
            </Text>
          ) : null}
          <View style={styles.playersRow}>
            <View style={styles.playerSide}>
              <View style={[styles.sideDot, styles.whiteSideDot]} />
              <Text style={styles.playerName} numberOfLines={1}>
                {active.white}
                {active.whiteElo ? ` (${active.whiteElo})` : ''}
              </Text>
            </View>
            <View style={styles.resultBox}>
              <Text style={styles.resultText}>{resultLabel}</Text>
            </View>
            <View style={[styles.playerSide, styles.playerSideRight]}>
              <View style={[styles.sideDot, styles.blackSideDot]} />
              <Text style={[styles.playerName, styles.playerNameRight]} numberOfLines={1}>
                {active.black}
                {active.blackElo ? ` (${active.blackElo})` : ''}
              </Text>
            </View>
          </View>
          {active.eco || active.opening ? (
            <Text style={styles.openingText} numberOfLines={1}>
              {[active.eco, active.opening].filter(Boolean).join(' \u00b7 ')}
            </Text>
          ) : null}
        </View>

        <View style={styles.topCoach}>
          <View style={styles.analysisTitleRow}>
            <Ionicons name="bulb-outline" size={15} color="#ffd166" />
            <Text style={styles.analysisTitle}>
              {variationActive
                ? 'VARIATION COACH'
                : currentMove
                ? 'WHY THIS MOVE'
                : 'BEST PLAN'}
            </Text>
          </View>
          {analyzing && !variationActive ? (
            <View style={styles.topCoachLoading}>
              <ActivityIndicator color="#6ea8fe" size="small" />
              <Text style={styles.topCoachLoadingText} numberOfLines={3}>
                Rating every move and finding the best ideas. You can already
                tap a piece and a highlighted square to play your own move.
              </Text>
            </View>
          ) : variationActive ? (
            <>
              <View style={styles.coachHeader}>
                <ClassBadge cls={variationBadge || 'Good'} compact />
                <Text style={styles.coachMove} numberOfLines={1}>
                  {`YOUR MOVE \u00b7 ${variationLabel || variationSan || 'Variation'}`}
                </Text>
                <View style={styles.evalChip}>
                  <Text style={styles.evalChipText}>
                    {formatEval(variationEvalScore)}
                  </Text>
                </View>
              </View>
              <Text style={styles.coachWhy} numberOfLines={2}>
                {variationWhy || 'This is your move from the reviewed position.'}
              </Text>
              <Text style={styles.coachVerdict} numberOfLines={3}>
                {variationVerdict}
              </Text>
              {bestSuggestion ? (
                <Text style={styles.coachVerdict} numberOfLines={2}>
                  {`Best plan from here: ${bestSuggestion.san} — ${bestSuggestion.idea}.`}
                </Text>
              ) : null}
              <Text style={styles.coachVerdict} numberOfLines={1}>
                Tap the blue pill on the board to reset and return to the game.
              </Text>
            </>
          ) : !currentMove ? (
            <>
              <View style={styles.coachHeader}>
                <ClassBadge cls="Best" compact />
                <Text style={styles.coachMove} numberOfLines={1}>
                  {bestSuggestion
                    ? `Best: ${bestSuggestion.san}`
                    : 'Starting position'}
                </Text>
                <View style={styles.evalChip}>
                  <Text style={styles.evalChipText}>
                    {formatEval(evalScore)}
                  </Text>
                </View>
              </View>
              <Text style={styles.coachWhy} numberOfLines={2}>
                {bestSuggestion
                  ? `Best plan: ${bestSuggestion.idea}. This is the strongest continuation to improve the position.`
                  : 'Step forward with Next or tap a move chip to see each move rating and explanation.'}
              </Text>
              {secondSuggestion ? (
                <Text style={styles.coachVerdict} numberOfLines={2}>
                  {`Second best: ${secondSuggestion.san} — ${secondSuggestion.idea}.`}
                </Text>
              ) : null}
            </>
          ) : (
            <>
              <View style={styles.coachHeader}>
                <ClassBadge cls={currentMove.classification} compact />
                <Text style={styles.coachMove} numberOfLines={1}>
                  {`${currentMove.moveNumber}${currentMove.color === 'w' ? '.' : '...'} ${currentMove.san}`}
                </Text>
                <View style={styles.evalChip}>
                  <Text style={styles.evalChipText}>
                    {formatEval(displayEvalScore)}
                  </Text>
                </View>
              </View>
              <Text style={styles.coachWhy} numberOfLines={3}>
                {currentMove.why}
              </Text>
              <Text style={styles.coachVerdict} numberOfLines={2}>
                {currentMove.verdict}
              </Text>
            </>
          )}
        </View>

        <View style={styles.reviewActions}>
          <Pressable
            style={({ pressed }) => [
              styles.reviewAction,
              isFavourite && styles.reviewActionFavourite,
              pressed && styles.pressed,
            ]}
            onPress={() => onToggleFavourite(active)}
            accessibilityLabel={
              isFavourite ? 'Remove from favourites' : 'Save game to favourites'
            }
          >
            <Ionicons
              name={isFavourite ? 'bookmark' : 'bookmark-outline'}
              size={16}
              color={isFavourite ? '#3b2900' : '#d9e4f3'}
            />
            <Text
              style={[
                styles.reviewActionText,
                isFavourite && styles.reviewActionTextFavourite,
              ]}
            >
              {isFavourite ? 'Saved' : 'Save'}
            </Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.reviewAction,
              isDone && styles.reviewActionDone,
              pressed && styles.pressed,
            ]}
            onPress={() => onToggleDone(active)}
            accessibilityLabel={
              isDone ? 'Mark as not reviewed' : 'Mark game as done'
            }
          >
            <Ionicons
              name={isDone ? 'checkmark-circle' : 'checkmark-circle-outline'}
              size={16}
              color={isDone ? '#082414' : '#d9e4f3'}
            />
            <Text
              style={[
                styles.reviewActionText,
                isDone && styles.reviewActionTextDone,
              ]}
            >
              {isDone ? 'Reviewed' : 'Done'}
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.boardRow,
            { marginHorizontal: -boardRowBleed },
          ]}
        >
          <View
            style={[
              styles.evalColumn,
              {
                width: evalColumnWidth,
                height: boardSize,
                marginRight: evalBarGap,
              },
            ]}
          >
            <View
              style={[
                styles.evalBar,
                { width: evalBarWidth, height: boardSize },
              ]}
            >
              <View
                style={[
                  styles.evalBarWhite,
                  {
                    height: evalWhiteHeight,
                    top: flipped ? 0 : undefined,
                    bottom: flipped ? undefined : 0,
                  },
                ]}
              />
            </View>
            <View style={[styles.evalScoreBadge, styles.evalScoreTop]}>
              <Text
                allowFontScaling={false}
                style={styles.evalScoreText}
                numberOfLines={1}
              >
                {topEvalLabel}
              </Text>
            </View>
            <View style={[styles.evalScoreBadge, styles.evalScoreBottom]}>
              <Text
                allowFontScaling={false}
                style={styles.evalScoreText}
                numberOfLines={1}
              >
                {bottomEvalLabel}
              </Text>
            </View>
          </View>
          <View style={{ width: boardSize, height: boardSize }}>
            <Board
              fen={displayFen}
              theme={boardTheme}
              pieceStyle={pieceStyle}
              size={boardSize}
              lastMove={lastMove}
              moveBadge={moveBadge}
              arrows={arrows}
              onSquarePress={handleSquarePress}
              selected={selectedSquare}
              legalTargets={selectedSquare ? legalTargets : []}
              flipped={flipped}
              coordinates={showCoords}
              animate={false}
            />
            {analyzing ? (
              <View style={styles.analyzingOverlay} pointerEvents="none">
                <ActivityIndicator color="#ffffff" size="large" />
                <Text style={styles.analyzingText}>
                  Analyzing all {totalPlies} moves...
                </Text>
              </View>
            ) : null}
            {currentMove && !analyzing ? (
              <View style={styles.plyPill}>
                <Text style={styles.plyPillText}>
                  {`${currentMove.moveNumber}${currentMove.color === 'w' ? '.' : '...'} ${currentMove.san}`}
                </Text>
              </View>
            ) : null}
            {variationActive ? (
              <Pressable
                style={({ pressed }) => [
                  styles.variationPill,
                  pressed && styles.pressed,
                ]}
                onPress={resetVariation}
                accessibilityLabel="Reset variation"
              >
                <Text style={styles.variationPillText} numberOfLines={1}>
                  {variationSan
                    ? `Variation: ${variationSan} \u00b7 Reset`
                    : 'Variation \u00b7 Reset'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.controlsRow}>
          <Pressable
            style={({ pressed }) => [
              styles.controlButton,
              safePly === 0 && styles.controlDisabled,
              pressed && safePly !== 0 && styles.pressed,
            ]}
            onPress={() => go(0)}
            disabled={safePly === 0}
            accessibilityLabel="Start of game"
          >
            <Ionicons name="play-skip-back" size={17} color="#dce6f5" />
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.controlButton,
              safePly === 0 && styles.controlDisabled,
              pressed && safePly !== 0 && styles.pressed,
            ]}
            onPress={() => stepPly(-1)}
            disabled={safePly === 0}
            accessibilityLabel="Previous move"
          >
            <Ionicons name="arrow-back" size={20} color="#dce6f5" />
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.controlButton,
              styles.controlPrimary,
              safePly >= totalPlies && styles.controlDisabled,
              pressed && safePly < totalPlies && styles.pressed,
            ]}
            onPress={() => stepPly(1)}
            disabled={safePly >= totalPlies}
            accessibilityLabel="Next move"
          >
            <Ionicons name="arrow-forward" size={20} color="#ffffff" />
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.controlButton,
              safePly >= totalPlies && styles.controlDisabled,
              pressed && safePly < totalPlies && styles.pressed,
            ]}
            onPress={() => go(totalPlies)}
            disabled={safePly >= totalPlies}
            accessibilityLabel="End of game"
          >
            <Ionicons name="play-skip-forward" size={17} color="#dce6f5" />
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.controlButton,
              flipped && styles.controlActive,
              pressed && styles.pressed,
            ]}
            onPress={() => setFlipped(!flipped)}
            accessibilityLabel="Flip board"
          >
            <Ionicons
              name="swap-vertical"
              size={18}
              color={flipped ? '#bcd6ff' : '#dce6f5'}
            />
          </Pressable>
        </View>
        <Text style={styles.plyCounter}>
          Ply {safePly} of {totalPlies}
          {flipped ? ' \u00b7 Black side at bottom' : ' \u00b7 White side at bottom'}
        </Text>
        {!variationActive && !analyzing ? (
          <Text style={styles.boardHint}>
            Tap a piece, then a highlighted square to play and rate your move.
          </Text>
        ) : null}

        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.moveStripWrap}
          contentContainerStyle={styles.moveStrip}
        >
          {moves.map((move) => {
            const activeMove = move.ply === safePly;
            const clsColor = classColors[move.classification] || '#5b6575';
            return (
              <Pressable
                key={move.ply}
                onPress={() => go(move.ply)}
                style={({ pressed }) => [
                  styles.moveChip,
                  { borderBottomColor: clsColor },
                  activeMove && { backgroundColor: clsColor, borderColor: clsColor },
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.moveChipNum,
                    activeMove && styles.moveChipActiveText,
                  ]}
                >
                  {`${move.moveNumber}${move.color === 'w' ? '.' : '...'}`}
                </Text>
                <Text
                  style={[
                    styles.moveChipSan,
                    activeMove && styles.moveChipActiveText,
                  ]}
                >
                  {move.san}
                </Text>
                <Text
                  style={[
                    styles.moveChipGlyph,
                    { color: activeMove ? '#10151b' : clsColor },
                  ]}
                >
                  {classGlyphs[move.classification]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {summary ? (
          <View style={styles.summarySection}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Game report</Text>
              <Text style={styles.sectionSub}>{totalPlies} moves analyzed</Text>
            </View>

            <View style={styles.accuracyRow}>
              <View style={styles.accuracyCard}>
                <Text style={styles.accuracySide} numberOfLines={1}>
                  White {'\u00b7'} {active.white}
                </Text>
                <Text style={styles.accuracyValue}>{summary.whiteAccuracy}%</Text>
                <Text style={styles.accuracySub}>accuracy</Text>
                <MiniCounts counts={summary.whiteCounts} />
              </View>
              <View style={styles.accuracyCard}>
                <Text style={styles.accuracySide} numberOfLines={1}>
                  Black {'\u00b7'} {active.black}
                </Text>
                <Text style={styles.accuracyValue}>{summary.blackAccuracy}%</Text>
                <Text style={styles.accuracySub}>accuracy</Text>
                <MiniCounts counts={summary.blackCounts} />
              </View>
            </View>

            {summary.keyMoments.length > 0 ? (
              <>
                <Text style={styles.keyTitle}>Key moments</Text>
                <View style={styles.keyList}>
                  {summary.keyMoments.map((km) => (
                    <Pressable
                      key={km.ply}
                      onPress={() => go(km.ply)}
                      style={({ pressed }) => [
                        styles.keyChip,
                        { borderColor: classColors[km.classification] },
                        pressed && styles.pressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.keyGlyphBox,
                          { backgroundColor: classColors[km.classification] },
                        ]}
                      >
                        <Text style={styles.keyGlyph}>
                          {classGlyphs[km.classification]}
                        </Text>
                      </View>
                      <Text style={styles.keyMove}>
                        {`${km.moveNumber}${km.color === 'w' ? '.' : '...'} ${km.san}`}
                      </Text>
                      <Text style={styles.keyClass}>{km.classification}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}

            <Text style={styles.legendNote}>
              Labels: !! Brilliant, ! Great, star Best, ?! Inaccuracy, ? Mistake,
              ?? Blunder, X Miss. Accuracy is estimated from evaluation loss per
              move (Book moves excluded).
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0e1116',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1b212b',
  },
  topButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a212c',
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#283241',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ translateY: 2 }, { scale: 0.97 }],
  },
  topButtonText: {
    color: '#d7e3f5',
    fontSize: 13,
    fontWeight: '700',
  },
  topButtonTextWithIcon: {
    fontSize: 12,
    marginLeft: 3,
  },
  topTitle: {
    color: '#f2f5f9',
    fontSize: 16,
    fontWeight: '800',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 44,
  },
  topCoach: {
    height: 188,
    backgroundColor: '#161c26',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#252f3e',
    marginBottom: 10,
    overflow: 'hidden',
  },
  topCoachLoading: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  topCoachLoadingText: {
    color: '#aebbd0',
    fontSize: 12,
    lineHeight: 17,
    marginLeft: 9,
    flex: 1,
  },
  coachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  coachMove: {
    flex: 1,
    color: '#f2f5f9',
    fontSize: 14,
    fontWeight: '800',
    marginHorizontal: 6,
  },
  coachWhy: {
    color: '#e4ecf6',
    fontSize: 12.5,
    lineHeight: 17,
    marginBottom: 4,
  },
  coachVerdict: {
    color: '#aebdd0',
    fontSize: 11.5,
    lineHeight: 16,
  },
  boardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 10,
  },
  evalColumn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  evalBar: {
    backgroundColor: '#1b1e23',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#394252',
    overflow: 'hidden',
  },
  evalBarWhite: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: '#f2f0e8',
  },
  evalScoreBadge: {
    position: 'absolute',
    zIndex: 2,
    minWidth: 32,
    alignItems: 'center',
    paddingHorizontal: 2,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(14, 17, 22, 0.92)',
    borderWidth: 1,
    borderColor: '#4a5668',
  },
  evalScoreTop: {
    top: 2,
  },
  evalScoreBottom: {
    bottom: 2,
  },
  evalScoreText: {
    color: '#f4f7fb',
    fontSize: 8.5,
    fontWeight: '800',
  },
  variationPill: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    maxWidth: '70%',
    backgroundColor: '#2d5fd8',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#6b9cff',
    zIndex: 30,
  },
  variationPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  matchHeader: {
    marginBottom: 12,
  },
  eventName: {
    color: '#f3f6fa',
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 21,
  },
  eventMeta: {
    color: '#8a97a9',
    fontSize: 11,
    marginTop: 3,
  },
  playersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 9,
  },
  playerSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  playerSideRight: {
    justifyContent: 'flex-end',
  },
  sideDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    marginRight: 6,
  },
  whiteSideDot: {
    backgroundColor: '#f4f1e8',
    borderColor: '#9a978c',
  },
  blackSideDot: {
    backgroundColor: '#121212',
    borderColor: '#77808d',
  },
  playerName: {
    color: '#dbe3ed',
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  playerNameRight: {
    textAlign: 'right',
  },
  resultBox: {
    backgroundColor: '#212a36',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    marginHorizontal: 6,
    borderWidth: 1,
    borderColor: '#354153',
  },
  resultText: {
    color: '#f4f7fb',
    fontSize: 12,
    fontWeight: '800',
  },
  openingText: {
    color: '#788598',
    fontSize: 11,
    marginTop: 6,
  },
  reviewActions: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  reviewAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a222e',
    borderRadius: 11,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#2c3849',
  },
  reviewActionFavourite: {
    backgroundColor: '#ffd166',
    borderColor: '#ffd166',
  },
  reviewActionDone: {
    backgroundColor: '#69d89a',
    borderColor: '#69d89a',
  },
  reviewActionText: {
    color: '#dce7f6',
    fontSize: 12.5,
    fontWeight: '800',
    marginLeft: 6,
  },
  reviewActionTextFavourite: {
    color: '#3b2900',
  },
  reviewActionTextDone: {
    color: '#082414',
  },
  analyzingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8, 11, 16, 0.74)',
    borderRadius: 6,
  },
  analyzingText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 8,
  },
  plyPill: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(9, 12, 16, 0.84)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  plyPillText: {
    color: '#f4f7fb',
    fontSize: 12,
    fontWeight: '800',
  },
  controlsRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  controlButton: {
    flex: 1,
    marginHorizontal: 3,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#1a212c',
    borderWidth: 1,
    borderColor: '#293342',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlDisabled: {
    opacity: 0.34,
  },
  controlPrimary: {
    backgroundColor: '#2d5fd8',
    borderColor: '#4274ec',
  },
  controlActive: {
    backgroundColor: '#263a5c',
    borderColor: '#4d7fd8',
  },
  controlText: {
    color: '#dce6f5',
    fontSize: 12,
    fontWeight: '700',
  },
  controlPrimaryText: {
    color: '#ffffff',
  },
  plyCounter: {
    color: '#7c8899',
    fontSize: 10.5,
    textAlign: 'center',
    marginTop: 7,
    marginBottom: 6,
  },
  boardHint: {
    color: '#8fb4ef',
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
    marginBottom: 10,
  },
  moveStripWrap: {
    marginHorizontal: -16,
    marginBottom: 12,
  },
  moveStrip: {
    paddingHorizontal: 16,
    paddingVertical: 2,
  },
  moveChip: {
    minWidth: 52,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: '#181e28',
    borderWidth: 1,
    borderColor: '#283141',
    borderBottomWidth: 3,
    alignItems: 'center',
    marginRight: 7,
  },
  moveChipNum: {
    color: '#7f8b9c',
    fontSize: 9.5,
    fontWeight: '700',
  },
  moveChipSan: {
    color: '#e8eef7',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 1,
  },
  moveChipGlyph: {
    fontSize: 8.5,
    fontWeight: '900',
    marginTop: 2,
  },
  moveChipActiveText: {
    color: '#10151b',
  },
  analysisCard: {
    backgroundColor: '#161c26',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#252f3e',
    marginBottom: 12,
  },
  analysisTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  analysisTitle: {
    color: '#ffd166',
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 1,
    marginLeft: 6,
  },
  explanationHint: {
    color: '#8c9aae',
    fontSize: 11.5,
    lineHeight: 16.5,
    marginBottom: 10,
  },
  analysisLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  analysisLoadingText: {
    color: '#aebbd0',
    fontSize: 12.5,
    lineHeight: 18,
    marginLeft: 10,
    flex: 1,
  },
  analysisHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  classBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 8,
  },
  classBadgeCompact: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  classBadgeText: {
    color: '#10151b',
    fontSize: 11,
    fontWeight: '900',
  },
  classBadgeTextCompact: {
    fontSize: 9.5,
  },
  analysisMove: {
    color: '#f2f5f9',
    fontSize: 15,
    fontWeight: '800',
    marginRight: 8,
  },
  evalChip: {
    backgroundColor: '#212b39',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#314055',
  },
  evalChipText: {
    color: '#bcd0ec',
    fontSize: 11,
    fontWeight: '700',
  },
  whyLabel: {
    color: '#7f8da1',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 8,
    marginBottom: 4,
  },
  whyText: {
    color: '#e6edf7',
    fontSize: 13.5,
    lineHeight: 20,
  },
  verdictText: {
    color: '#cbd6e5',
    fontSize: 13,
    lineHeight: 19.5,
  },
  analysisFooter: {
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#232c39',
    paddingTop: 8,
  },
  sourceText: {
    color: '#7f8da1',
    fontSize: 10.5,
  },
  pgnComment: {
    color: '#94a2b6',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
    fontStyle: 'italic',
  },
  summarySection: {
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  sectionTitle: {
    color: '#f1f5f9',
    fontSize: 16,
    fontWeight: '800',
  },
  sectionSub: {
    color: '#7f8da1',
    fontSize: 11,
    fontWeight: '700',
  },
  accuracyRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  accuracyCard: {
    flex: 1,
    backgroundColor: '#161c26',
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: '#252f3e',
  },
  accuracySide: {
    color: '#9aa7b8',
    fontSize: 10.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  accuracyValue: {
    color: '#f4f8fc',
    fontSize: 26,
    fontWeight: '900',
  },
  accuracySub: {
    color: '#7f8da1',
    fontSize: 10,
    marginBottom: 8,
  },
  miniCountsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  miniCountItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
    marginBottom: 3,
  },
  miniCountDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 4,
  },
  miniCountText: {
    color: '#b9c5d6',
    fontSize: 9.5,
    fontWeight: '700',
  },
  miniCountsEmpty: {
    color: '#7f8da1',
    fontSize: 10,
    fontStyle: 'italic',
  },
  keyTitle: {
    color: '#dfe7f2',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 7,
    marginTop: 2,
  },
  keyList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 4,
  },
  keyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161c26',
    borderRadius: 10,
    paddingLeft: 3,
    paddingRight: 9,
    paddingVertical: 4,
    borderWidth: 1,
    marginRight: 7,
    marginBottom: 7,
  },
  keyGlyphBox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  keyGlyph: {
    color: '#10151b',
    fontSize: 10,
    fontWeight: '900',
  },
  keyMove: {
    color: '#e8eef7',
    fontSize: 12,
    fontWeight: '800',
  },
  keyClass: {
    color: '#8a97a9',
    fontSize: 10,
    marginLeft: 6,
    fontWeight: '600',
  },
  legendNote: {
    color: '#667383',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 2,
  },
});

export default GameScreen;
