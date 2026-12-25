import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BoardTheme, PieceColor, PieceStyle } from '../types';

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
  selected?: string | null;
  flipped?: boolean;
  coordinates?: boolean;
};

const isLightSquare = (square: string): boolean => {
  const file = square.charCodeAt(0) - 97;
  const rank = parseInt(square[1] || '1', 10);
  return (file + rank) % 2 === 0;
};

const BoardComponent: React.FC<BoardProps> = ({
  fen,
  theme,
  pieceStyle,
  size,
  lastMove,
  selected,
  flipped = false,
  coordinates = true,
}) => {
  const cell = Math.max(8, Math.floor((size - 4) / 8));
  const boardSize = size;
  const rawCells = fenToCells(fen);
  const cells = flipped ? rawCells.slice().reverse() : rawCells;
  const showCoords = coordinates && cell >= 24;
  const fontSize = Math.round(cell * 0.8 * pieceStyle.fontScale);
  const coordSize = Math.max(8, Math.round(cell * 0.21));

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
              {glyph ? (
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
            </View>
          );
        })}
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
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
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
});

export default React.memo(BoardComponent);
