import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import { classColors, classGlyphs } from '../themes';
import { BoardTheme, MoveClass, PieceColor, PieceStyle } from '../types';

export type BoardCell = {
  square: string;
  type: string | null;
  color: PieceColor | null;
};

export const fenToCells = (fen: string): BoardCell[] => {
  const placement = (fen.split(' ')[0] || '8/8/8/8/8/8/8/8').trim();
  const rows = placement.split('/');
  const cells: BoardCell[] = [];
  for (let r = 0; r < 8; r += 1) {
    const row = rows[r] || '8';
    let file = 0;
    for (let k = 0; k < row.length; k += 1) {
      const ch = row[k];
      if (ch >= '1' && ch <= '9') {
        const emptyCount = parseInt(ch, 10);
        for (let e = 0; e < emptyCount; e += 1) {
          const sq = `${String.fromCharCode(97 + file)}${8 - r}`;
          cells.push({ square: sq, type: null, color: null });
          file += 1;
        }
      } else {
        const sq = `${String.fromCharCode(97 + file)}${8 - r}`;
        const isWhite = ch === ch.toUpperCase();
        cells.push({
          square: sq,
          type: ch.toLowerCase(),
          color: isWhite ? 'w' : 'b',
        });
        file += 1;
      }
    }
  }
  while (cells.length < 64) {
    const idx = cells.length;
    const file = idx % 8;
    const rank = 8 - Math.floor(idx / 8);
    cells.push({
      square: `${String.fromCharCode(97 + file)}${rank}`,
      type: null,
      color: null,
    });
  }
  return cells.slice(0, 64);
};

export type BoardProps = {
  fen: string;
  theme: BoardTheme;
  pieceStyle: PieceStyle;
  size: number;
  lastMove?: { from: string; to: string } | null;
  moveBadge?: { square: string; classification: MoveClass } | null;
  arrows?: {
    from: string;
    to: string;
    color?: string;
    opacity?: number;
    width?: number;
  }[];
  onSquarePress?: (square: string) => void;
  selected?: string | null;
  legalTargets?: string[];
  flipped?: boolean;
  coordinates?: boolean;
  animate?: boolean;
};

type PieceViewProps = {
  uri?: string;
  glyph: string;
  cell: number;
  fontSize: number;
  pieceColor: string;
  shadowColor: string;
  loadedOnMount?: boolean;
};

const PieceView: React.FC<PieceViewProps> = ({
  uri,
  glyph,
  cell,
  fontSize,
  pieceColor,
  shadowColor,
  loadedOnMount = false,
}) => {
  const [loaded, setLoaded] = useState(loadedOnMount);
  const [failed, setFailed] = useState(false);
  const showFallback = !uri || failed || !loaded;
  const imageSize = Math.round(cell * 0.94);

  return (
    <>
      {showFallback ? (
        <Text
          allowFontScaling={false}
          style={[
            styles.piece,
            {
              fontSize,
              lineHeight: Math.round(cell * 1.02),
              color: pieceColor,
              textShadowColor: shadowColor,
              textShadowOffset: { width: 0, height: 1 },
              textShadowRadius: Math.max(1, cell * 0.05),
            },
          ]}
        >
          {glyph}
        </Text>
      ) : null}
      {uri && !failed ? (
        <Image
          source={{ uri }}
          resizeMode="contain"
          style={{
            width: imageSize,
            height: imageSize,
            opacity: loaded ? 1 : 0,
          }}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      ) : null}
    </>
  );
};

const isLightSquare = (square: string): boolean => {
  const file = square.charCodeAt(0) - 97;
  const rank = parseInt(square[1] || '1', 10);
  return (file + rank) % 2 === 0;
};

type TransitionPiece = {
  from: string;
  to: string;
  type: string;
  color: PieceColor;
};

type BoardTransition = {
  fen: string;
  pieces: TransitionPiece[];
  progress: Animated.Value;
};

type BoardTouchStart = {
  pageX: number;
  pageY: number;
  locationX: number;
  locationY: number;
  moved: boolean;
};

const findTransitionPieces = (
  previousFen: string,
  nextFen: string
): TransitionPiece[] => {
  const oldPieces: { square: string; type: string; color: PieceColor }[] = [];
  const newPieces: { square: string; type: string; color: PieceColor }[] = [];
  for (const cell of fenToCells(previousFen)) {
    if (cell.type && cell.color) {
      oldPieces.push({
        square: cell.square,
        type: cell.type,
        color: cell.color,
      });
    }
  }
  for (const cell of fenToCells(nextFen)) {
    if (cell.type && cell.color) {
      newPieces.push({
        square: cell.square,
        type: cell.type,
        color: cell.color,
      });
    }
  }
  const oldBySquare: Record<string, { type: string; color: PieceColor }> = {};
  const newBySquare: Record<string, { type: string; color: PieceColor }> = {};
  oldPieces.forEach((piece) => {
    oldBySquare[piece.square] = piece;
  });
  newPieces.forEach((piece) => {
    newBySquare[piece.square] = piece;
  });
  const vacated = oldPieces.filter((piece) => {
    const after = newBySquare[piece.square];
    return !after || after.type !== piece.type || after.color !== piece.color;
  });
  const destinations = newPieces.filter((piece) => {
    const before = oldBySquare[piece.square];
    return !before || before.type !== piece.type || before.color !== piece.color;
  });
  if (
    destinations.length === 0 ||
    destinations.length > 2 ||
    vacated.length === 0 ||
    vacated.length > 2
  ) {
    return [];
  }
  const used: Record<string, boolean> = {};
  const result: TransitionPiece[] = [];
  for (const destination of destinations) {
    let source = vacated.find(
      (piece) =>
        !used[piece.square] &&
        piece.color === destination.color &&
        piece.type === destination.type
    );
    if (!source) {
      source = vacated.find(
        (piece) => !used[piece.square] && piece.color === destination.color
      );
    }
    if (!source) continue;
    used[source.square] = true;
    result.push({
      from: source.square,
      to: destination.square,
      type: destination.type,
      color: destination.color,
    });
  }
  return result;
};

const BoardComponent: React.FC<BoardProps> = ({
  fen,
  theme,
  pieceStyle,
  size,
  lastMove,
  moveBadge,
  arrows,
  onSquarePress,
  selected,
  legalTargets,
  flipped = false,
  coordinates = true,
  animate = true,
}) => {
  const cell = Math.max(8, Math.floor((size - 4) / 8));
  const boardSize = size;
  const rawCells = fenToCells(fen);
  const cells = flipped ? rawCells.slice().reverse() : rawCells;
  const showCoords = coordinates && cell >= 24;
  const fontSize = Math.round(cell * 0.8 * pieceStyle.fontScale);
  const coordSize = Math.max(8, Math.round(cell * 0.21));
  const badgeSize = Math.max(14, Math.round(cell * 0.46));
  const badgeOutline = Math.max(2, Math.round(cell * 0.055));
  const usePieceImages = !!pieceStyle.imageBase && size >= 180;
  const legalDotSize = Math.max(8, Math.round(cell * 0.28));
  const legalBorder = Math.max(2, Math.round(cell * 0.06));
  const [transition, setTransition] = useState<BoardTransition | null>(null);
  const previousFenRef = useRef(fen);
  const touchStartRef = useRef<BoardTouchStart | null>(null);
  const handleTouchStart = (event: GestureResponderEvent) => {
    const { pageX, pageY, locationX, locationY } = event.nativeEvent;
    touchStartRef.current = {
      pageX,
      pageY,
      locationX,
      locationY,
      moved: false,
    };
  };
  const handleTouchMove = (event: GestureResponderEvent) => {
    const start = touchStartRef.current;
    if (!start || start.moved) return;
    const dx = event.nativeEvent.pageX - start.pageX;
    const dy = event.nativeEvent.pageY - start.pageY;
    if (dx * dx + dy * dy > 100) start.moved = true;
  };
  const handleTouchEnd = (event: GestureResponderEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.moved || !onSquarePress) return;
    const dx = event.nativeEvent.pageX - start.pageX;
    const dy = event.nativeEvent.pageY - start.pageY;
    if (dx * dx + dy * dy > 100) return;
    const col = Math.floor(start.locationX / cell);
    const row = Math.floor(start.locationY / cell);
    if (col < 0 || col > 7 || row < 0 || row > 7) return;
    const entry = cells[row * 8 + col];
    if (entry) onSquarePress(entry.square);
  };
  const handleTouchCancel = () => {
    touchStartRef.current = null;
  };
  useLayoutEffect(() => {
    const previousFen = previousFenRef.current;
    previousFenRef.current = fen;
    if (!animate || !previousFen || previousFen === fen) {
      setTransition(null);
      return;
    }
    const pieces = findTransitionPieces(previousFen, fen);
    if (pieces.length === 0) {
      setTransition(null);
      return;
    }
    const progress = new Animated.Value(0);
    setTransition({ fen, pieces, progress });
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 140,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (!finished) return;
      setTransition((current) =>
        current && current.progress === progress ? null : current
      );
    });
    return () => {
      animation.stop();
    };
  }, [fen, animate]);
  const indexBySquare: Record<string, number> = {};
  cells.forEach((entry, idx) => {
    indexBySquare[entry.square] = idx;
  });
  const activeTransition =
    transition && transition.fen === fen ? transition : null;
  const hiddenSquares: Record<string, boolean> = {};
  if (activeTransition) {
    activeTransition.pieces.forEach((piece) => {
      hiddenSquares[piece.to] = true;
    });
  }
  const arrowViews: React.ReactNode[] = [];
  if (arrows && arrows.length > 0) {
    arrows.forEach((arrow, arrowIdx) => {
      const startIdx = indexBySquare[arrow.from];
      const endIdx = indexBySquare[arrow.to];
      if (startIdx == null || endIdx == null) return;
      const x1 = ((startIdx % 8) + 0.5) * cell;
      const y1 = (Math.floor(startIdx / 8) + 0.5) * cell;
      const x2 = ((endIdx % 8) + 0.5) * cell;
      const y2 = (Math.floor(endIdx / 8) + 0.5) * cell;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length <= 0) return;
      const angle = Math.atan2(dy, dx);
      const angleDeg = (angle * 180) / Math.PI;
      const width = arrow.width ?? Math.max(4, cell * 0.11);
      const color = arrow.color || '#2f80ed';
      const opacity = arrow.opacity ?? 0.8;
      arrowViews.push(
        <View
          key={`arrow-shaft-${arrowIdx}`}
          pointerEvents="none"
          style={[
            styles.arrowLine,
            {
              left: (x1 + x2) / 2 - length / 2,
              top: (y1 + y2) / 2 - width / 2,
              width: length,
              height: width,
              borderRadius: width / 2,
              backgroundColor: color,
              opacity,
              transform: [{ rotate: `${angleDeg}deg` }],
            },
          ]}
        />
      );
      const headLength = Math.max(7, cell * 0.24);
      const spread = Math.PI / 6;
      [angle - spread, angle + spread].forEach((headAngle, headIdx) => {
        const hx = x2 - headLength * Math.cos(headAngle);
        const hy = y2 - headLength * Math.sin(headAngle);
        const hdx = x2 - hx;
        const hdy = y2 - hy;
        const headDist = Math.sqrt(hdx * hdx + hdy * hdy);
        const headDeg = (Math.atan2(hdy, hdx) * 180) / Math.PI;
        arrowViews.push(
          <View
            key={`arrow-head-${arrowIdx}-${headIdx}`}
            pointerEvents="none"
            style={[
              styles.arrowLine,
              {
                left: (hx + x2) / 2 - headDist / 2,
                top: (hy + y2) / 2 - width / 2,
                width: headDist,
                height: width,
                borderRadius: width / 2,
                backgroundColor: color,
                opacity,
                transform: [{ rotate: `${headDeg}deg` }],
              },
            ]}
          />
        );
      });
    });
  }
  const ghostViews: React.ReactNode[] = [];
  if (activeTransition) {
    activeTransition.pieces.forEach((piece, idx) => {
      const fromIdx = indexBySquare[piece.from];
      const toIdx = indexBySquare[piece.to];
      if (fromIdx == null || toIdx == null) return;
      const glyph = pieceStyle.glyphs[piece.color][piece.type] || '';
      if (!glyph) return;
      const fromX = (fromIdx % 8) * cell;
      const fromY = Math.floor(fromIdx / 8) * cell;
      const toX = (toIdx % 8) * cell;
      const toY = Math.floor(toIdx / 8) * cell;
      const translateX = activeTransition.progress.interpolate({
        inputRange: [0, 1],
        outputRange: [fromX, toX],
      });
      const translateY = activeTransition.progress.interpolate({
        inputRange: [0, 1],
        outputRange: [fromY, toY],
      });
      const pieceColor =
        piece.color === 'w' ? pieceStyle.whiteColor : pieceStyle.blackColor;
      const shadowColor =
        piece.color === 'w' ? pieceStyle.whiteShadow : pieceStyle.blackShadow;
      const pieceUri = usePieceImages
        ? `${pieceStyle.imageBase}/${piece.color}${piece.type}.png`
        : undefined;
      ghostViews.push(
        <Animated.View
          key={`ghost-${idx}-${piece.from}-${piece.to}`}
          pointerEvents="none"
          style={[
            styles.ghostPiece,
            {
              width: cell,
              height: cell,
              transform: [{ translateX }, { translateY }],
            },
          ]}
        >
          <PieceView
            uri={pieceUri}
            glyph={glyph}
            cell={cell}
            fontSize={fontSize}
            pieceColor={pieceColor}
            shadowColor={shadowColor}
            loadedOnMount={!!pieceUri}
          />
        </Animated.View>
      );
    });
  }

  return (
    <View
      style={[
        styles.board,
        {
          width: boardSize,
          height: boardSize,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={[styles.grid, { width: cell * 8 }]}>
        {cells.map((entry, idx) => {
          const light = isLightSquare(entry.square);
          const displayRow = Math.floor(idx / 8);
          const displayCol = idx % 8;
          const baseColor = light ? theme.light : theme.dark;
          const isLast =
            !!lastMove && (lastMove.from === entry.square || lastMove.to === entry.square);
          const isSelected = selected === entry.square;
          const isLegalTarget =
            !!legalTargets && legalTargets.includes(entry.square);
          const entryColor = entry.color;
          const entryType = entry.type;
          let glyph = '';
          if (entryType && entryColor) {
            glyph = pieceStyle.glyphs[entryColor][entryType] || '';
          }
          const pieceColor =
            entryColor === 'w' ? pieceStyle.whiteColor : pieceStyle.blackColor;
          const shadowColor =
            entryColor === 'w' ? pieceStyle.whiteShadow : pieceStyle.blackShadow;
          const coordColor = light ? theme.dark : theme.light;
          const file = entry.square[0];
          const rank = entry.square[1];
          const pieceUri =
            usePieceImages && entryColor && entryType
              ? `${pieceStyle.imageBase}/${entryColor}${entryType}.png`
              : undefined;
          const badgeHere =
            moveBadge && moveBadge.square === entry.square ? moveBadge : null;
          const badgeColor = badgeHere
            ? classColors[badgeHere.classification] || '#1baca6'
            : null;

          return (
            <View
              key={entry.square}
              style={[
                styles.cell,
                {
                  width: cell,
                  height: cell,
                  backgroundColor: isSelected ? theme.selected : baseColor,
                },
              ]}
            >
              {isLast && !isSelected ? (
                <View
                  pointerEvents="none"
                  style={[styles.overlay, { backgroundColor: theme.lastMove }]}
                />
              ) : null}
              {isLegalTarget ? (
                <View
                  pointerEvents="none"
                  style={[
                    styles.legalTarget,
                    glyph
                      ? {
                          top: 0,
                          left: 0,
                          width: cell,
                          height: cell,
                          borderRadius: 2,
                          borderWidth: legalBorder,
                          borderColor: 'rgba(47, 128, 237, 0.85)',
                        }
                      : {
                          top: (cell - legalDotSize) / 2,
                          left: (cell - legalDotSize) / 2,
                          width: legalDotSize,
                          height: legalDotSize,
                          borderRadius: legalDotSize / 2,
                          backgroundColor: 'rgba(47, 128, 237, 0.48)',
                        },
                  ]}
                />
              ) : null}
              {glyph ? (
                <View
                  pointerEvents="none"
                  style={
                    hiddenSquares[entry.square]
                      ? styles.hiddenPiece
                      : undefined
                  }
                >
                  <PieceView
                    key={`${entry.square}-${entryColor}-${entryType}`}
                    uri={pieceUri}
                    glyph={glyph}
                    cell={cell}
                    fontSize={fontSize}
                    pieceColor={pieceColor}
                    shadowColor={shadowColor}
                  />
                </View>
              ) : null}
              {showCoords && displayRow === 7 ? (
                <Text
                  allowFontScaling={false}
                  style={[
                    styles.coord,
                    styles.coordFile,
                    { color: coordColor, fontSize: coordSize },
                  ]}
                >
                  {file}
                </Text>
              ) : null}
              {showCoords && displayCol === 0 ? (
                <Text
                  allowFontScaling={false}
                  style={[
                    styles.coord,
                    styles.coordRank,
                    { color: coordColor, fontSize: coordSize },
                  ]}
                >
                  {rank}
                </Text>
              ) : null}
              {badgeHere && badgeColor ? (
                <>
                  <View
                    pointerEvents="none"
                    style={[
                      styles.moveOutline,
                      { borderColor: badgeColor, borderWidth: badgeOutline },
                    ]}
                  />
                  <View
                    pointerEvents="none"
                    style={[
                      styles.moveBadge,
                      {
                        width: badgeSize,
                        height: badgeSize,
                        borderRadius: badgeSize / 2,
                        backgroundColor: badgeColor,
                      },
                    ]}
                  >
                    <Text
                      allowFontScaling={false}
                      style={[
                        styles.moveBadgeText,
                        { fontSize: Math.round(badgeSize * 0.42) },
                      ]}
                    >
                      {classGlyphs[badgeHere.classification]}
                    </Text>
                  </View>
                </>
              ) : null}
            </View>
          );
        })}
        {onSquarePress ? (
          <View
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchCancel}
            style={styles.cellTap}
          />
        ) : null}
        {arrowViews.length > 0 ? (
          <View
            pointerEvents="none"
            style={[
              styles.arrowLayer,
              { width: cell * 8, height: cell * 8 },
            ]}
          >
            {arrowViews}
          </View>
        ) : null}
        {ghostViews.length > 0 ? (
          <View
            pointerEvents="none"
            style={[
              styles.ghostLayer,
              { width: cell * 8, height: cell * 8 },
            ]}
          >
            {ghostViews}
          </View>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  board: {
    borderWidth: 2,
    borderRadius: 6,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    position: 'relative',
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  legalTarget: {
    position: 'absolute',
    zIndex: 2,
  },
  cellTap: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
  },
  arrowLayer: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 20,
  },
  arrowLine: {
    position: 'absolute',
  },
  ghostLayer: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 25,
  },
  ghostPiece: {
    position: 'absolute',
    left: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  hiddenPiece: {
    opacity: 0,
  },
  piece: {
    fontWeight: '700',
    textAlign: 'center',
    includeFontPadding: false,
  },
  coord: {
    position: 'absolute',
    fontWeight: '700',
  },
  coordFile: {
    right: 1,
    bottom: 0,
  },
  coordRank: {
    left: 1,
    top: 0,
  },
  moveOutline: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 2,
    zIndex: 3,
  },
  moveBadge: {
    position: 'absolute',
    top: 1,
    right: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffffff',
    zIndex: 4,
    elevation: 4,
  },
  moveBadgeText: {
    color: '#ffffff',
    fontWeight: '900',
    textAlign: 'center',
    includeFontPadding: false,
  },
});

export default React.memo(BoardComponent);
