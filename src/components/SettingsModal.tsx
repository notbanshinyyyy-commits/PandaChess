import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { boardThemes, pieceStyles } from '../themes';
import { BoardTheme, PieceStyle } from '../types';
import Board from './Board';

const PREVIEW_FEN = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 4 6';

export type SettingsModalProps = {
  visible: boolean;
  onClose: () => void;
  boardTheme: BoardTheme;
  pieceStyle: PieceStyle;
  onSelectBoardTheme: (id: string) => void;
  onSelectPieceStyle: (id: string) => void;
  showCoords: boolean;
  onToggleCoords: (value: boolean) => void;
};

const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
  boardTheme,
  pieceStyle,
  onSelectBoardTheme,
  onSelectPieceStyle,
  showCoords,
  onToggleCoords,
}) => {
  return (
    <Modal
      animationType="slide"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.headerRow}>
            <Text style={styles.title}>Board &amp; Pieces</Text>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeText}>Done</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.settingsScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.previewWrap}>
              <Board
                fen={PREVIEW_FEN}
                theme={boardTheme}
                pieceStyle={pieceStyle}
                size={212}
                lastMove={{ from: 'f1', to: 'c4' }}
                coordinates={showCoords}
              />
            </View>

            <Text style={styles.sectionLabel}>BOARD THEME</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.themeRow}
            >
              {boardThemes.map((theme) => {
                const selected = theme.id === boardTheme.id;
                return (
                  <Pressable
                    key={theme.id}
                    onPress={() => onSelectBoardTheme(theme.id)}
                    style={[styles.themeItem, selected && styles.selectedItem]}
                  >
                    <View style={styles.themeSwatch}>
                      <View style={[styles.swatchSquare, { backgroundColor: theme.light }]} />
                      <View style={[styles.swatchSquare, { backgroundColor: theme.dark }]} />
                      <View style={[styles.swatchSquare, { backgroundColor: theme.dark }]} />
                      <View style={[styles.swatchSquare, { backgroundColor: theme.light }]} />
                    </View>
                    <Text
                      style={[
                        styles.itemName,
                        selected && styles.selectedName,
                      ]}
                      numberOfLines={1}
                    >
                      {theme.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.sectionLabel}>PIECE SET</Text>
            <View style={styles.pieceRow}>
              {pieceStyles.map((style) => {
                const selected = style.id === pieceStyle.id;
                return (
                  <Pressable
                    key={style.id}
                    onPress={() => onSelectPieceStyle(style.id)}
                    style={[styles.pieceItem, selected && styles.selectedItem]}
                  >
                    <View style={styles.piecePreview}>
                      <Text
                        allowFontScaling={false}
                        style={[
                          styles.previewGlyph,
                          {
                            color: style.whiteColor,
                            textShadowColor: style.whiteShadow,
                          },
                        ]}
                      >
                        {style.glyphs.w.n}
                      </Text>
                      <Text
                        allowFontScaling={false}
                        style={[
                          styles.previewGlyph,
                          styles.previewGlyphOverlap,
                          {
                            color: style.blackColor,
                            textShadowColor: style.blackShadow,
                          },
                        ]}
                      >
                        {style.glyphs.b.n}
                      </Text>
                    </View>
                    <Text style={[styles.itemName, selected && styles.selectedName]}>
                      {style.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.toggleRow}>
              <View style={styles.toggleText}>
                <Text style={styles.toggleTitle}>Board coordinates</Text>
                <Text style={styles.toggleSub}>
                  Show files and ranks around the board
                </Text>
              </View>
              <Switch
                value={showCoords}
                onValueChange={onToggleCoords}
                trackColor={{ false: '#303746', true: '#3d7eff' }}
                thumbColor={showCoords ? '#f4f7fb' : '#9aa5b4'}
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  backdropTap: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    backgroundColor: '#13171e',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 20,
    maxHeight: '88%',
    borderTopWidth: 1,
    borderColor: '#252c38',
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3b4453',
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    color: '#f2f5f8',
    fontSize: 18,
    fontWeight: '800',
  },
  closeButton: {
    backgroundColor: '#263244',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  closeText: {
    color: '#cfe0ff',
    fontSize: 13,
    fontWeight: '700',
  },
  settingsScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: 12,
  },
  previewWrap: {
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionLabel: {
    color: '#7f8b9c',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 6,
  },
  themeRow: {
    paddingBottom: 6,
  },
  themeItem: {
    width: 88,
    marginRight: 10,
    padding: 7,
    borderRadius: 12,
    backgroundColor: '#191e27',
    borderWidth: 1,
    borderColor: '#252c38',
    alignItems: 'center',
  },
  selectedItem: {
    borderColor: '#4d8dff',
    backgroundColor: '#1c2636',
  },
  themeSwatch: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 56,
    height: 56,
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 5,
  },
  swatchSquare: {
    width: 28,
    height: 28,
  },
  itemName: {
    color: '#9aa6b5',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  selectedName: {
    color: '#e8f0fb',
  },
  pieceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pieceItem: {
    flex: 1,
    marginHorizontal: 3,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#191e27',
    borderWidth: 1,
    borderColor: '#252c38',
    alignItems: 'center',
  },
  piecePreview: {
    width: 56,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  previewGlyph: {
    position: 'absolute',
    fontSize: 30,
    fontWeight: '700',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  previewGlyphOverlap: {
    transform: [{ translateX: 10 }, { translateY: 4 }],
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#191e27',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#252c38',
    marginTop: 4,
  },
  toggleText: {
    flex: 1,
    marginRight: 12,
  },
  toggleTitle: {
    color: '#e6ebf2',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  toggleSub: {
    color: '#7f8b9c',
    fontSize: 11,
  },
});

export default SettingsModal;
