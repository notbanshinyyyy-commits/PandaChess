import { Chess } from 'chess.js';
import {
  EvalScore,
  Game,
  GameMove,
  GameSummary,
  MoveClass,
  PieceColor,
} from './types';

export const PIECE_NAMES: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

export const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export const formatEval = (e: EvalScore | null | undefined): string => {
  if (!e) return '?';
  return e.display;
};

export const parseEvalToken = (raw: string): EvalScore | null => {
  const s = raw.trim();
  if (!s) return null;
  if (s.startsWith('#')) {
    const body = s.slice(1);
    const negative = body.startsWith('-');
    const n = parseInt(body.replace(/^[+-]/, ''), 10);
    if (Number.isNaN(n)) return null;
    const size = Math.max(1, Math.abs(n));
    const mate = negative ? -size : size;
    return {
      raw: s,
      cp: mate > 0 ? 10000 : -10000,
      mate,
      display: mate > 0 ? `M${mate}` : `M-${Math.abs(mate)}`,
    };
  }
  const v = parseFloat(s);
  if (Number.isNaN(v)) return null;
  const cp = Math.round(v * 100);
  return {
    raw: s,
    cp,
    mate: null,
    display: formatCp(cp),
  };
};

export const formatCp = (cp: number): string => {
  const v = cp / 100;
  if (Math.abs(v) < 0.05) return '0.0';
  const digits = Math.abs(v) < 10 ? 1 : 0;
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}`;
};

export const evalFromLocal = (
  cpWhite: number,
  mate: number | null = null
): EvalScore => ({
  raw: 'local',
  cp: Math.round(cpWhite),
  mate,
  display: mate != null ? (mate > 0 ? `M${mate}` : `M-${Math.abs(mate)}`) : formatCp(cpWhite),
});

const CENTER_SQUARES = new Set(['d4', 'e4', 'd5', 'e5', 'c4', 'f4', 'c5', 'f5']);
const BIG_CENTER = new Set(['c3', 'd3', 'e3', 'f3', 'c6', 'd6', 'e6', 'f6', 'c4', 'd4', 'e4', 'f4', 'c5', 'd5', 'e5', 'f5']);

export const staticEvalWhite = (chess: Chess): EvalScore => {
  let cp = 0;
  const board = chess.board();
  let whiteBishops = 0;
  let blackBishops = 0;
  for (const rank of board) {
    for (const sq of rank) {
      if (!sq) continue;
      const sign = sq.color === 'w' ? 1 : -1;
      const val = (PIECE_VALUES[sq.type] || 0) * 100;
      cp += sign * val;
      const rankNum = parseInt(sq.square[1], 10);
      const fileIdx = sq.square.charCodeAt(0) - 97;
      if (sq.type === 'b') {
        if (sq.color === 'w') whiteBishops += 1;
        else blackBishops += 1;
      }
      if (sq.type === 'p') {
        const advance = sq.color === 'w' ? rankNum - 2 : 7 - rankNum;
        cp += sign * advance * advance * 6;
        if (CENTER_SQUARES.has(sq.square)) cp += sign * 18;
      }
      if (sq.type === 'n' || sq.type === 'b') {
        if (BIG_CENTER.has(sq.square)) cp += sign * 22;
        if (sq.type === 'n') {
          const centerDist = Math.abs(3.5 - fileIdx) + Math.abs(3.5 - (rankNum - 1));
          cp += sign * Math.round((7 - centerDist) * 5);
        }
      }
      if (sq.type === 'r') {
        if (fileIdx === 3 || fileIdx === 4) cp += sign * 12;
      }
      if (sq.type === 'k') {
        const homeRank = sq.color === 'w' ? 1 : 8;
        if (rankNum !== homeRank) cp -= sign * 25;
        if (Math.abs(fileIdx - 3.5) <= 1.5) cp += sign * 10;
      }
    }
  }
  if (whiteBishops >= 2) cp += 28;
  if (blackBishops >= 2) cp -= 28;
  return evalFromLocal(cp);
};

export type MoveSuggestion = {
  from: string;
  to: string;
  san: string;
  promotion?: string;
  evalScore: EvalScore;
  idea: string;
};

export type PositionAnalysis = {
  evalScore: EvalScore;
  best: MoveSuggestion | null;
  second: MoveSuggestion | null;
};

type SearchMove = {
  from: string;
  to: string;
  san: string;
  piece?: string;
  captured?: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
  flags?: string;
};

const MATE_SEARCH_SCORE = 100000;

const terminalSearchScore = (chess: Chess): number | null => {
  if (chess.isCheckmate()) {
    return chess.turn() === 'b' ? MATE_SEARCH_SCORE : -MATE_SEARCH_SCORE;
  }
  if (chess.isDraw()) return 0;
  return null;
};

const searchScoreToEval = (score: number): EvalScore => {
  if (Math.abs(score) >= 50000) {
    const winning = score > 0;
    return {
      raw: 'search',
      cp: winning ? 10000 : -10000,
      mate: winning ? 1 : -1,
      display: winning ? 'M1' : 'M-1',
    };
  }
  return evalFromLocal(score);
};

export const evaluateChess = (chess: Chess): EvalScore => {
  const terminal = terminalSearchScore(chess);
  if (terminal != null) return searchScoreToEval(terminal);
  return staticEvalWhite(chess);
};

const ideaForMove = (move: SearchMove): string => {
  const parts: string[] = [];
  if (move.flags?.includes('k') || move.flags?.includes('q')) {
    parts.push('castles the king to safety');
  } else if (move.promotion) {
    parts.push(`promotes to a ${PIECE_NAMES[move.promotion] || 'piece'}`);
  } else if (move.captured) {
    parts.push(
      `captures the ${PIECE_NAMES[move.captured] || 'piece'} and wins material`
    );
  } else if (move.piece === 'n') {
    parts.push('activates the knight and improves central control');
  } else if (move.piece === 'b') {
    parts.push('opens a bishop diagonal and improves piece activity');
  } else if (move.piece === 'q') {
    parts.push('activates the queen toward a stronger square');
  } else if (move.piece === 'r') {
    parts.push('improves the rook activity');
  } else if (move.piece === 'p') {
    parts.push('gains space and strengthens the pawn structure');
  } else if (move.piece === 'k') {
    parts.push('improves king safety');
  } else {
    parts.push('improves the position');
  }
  if (move.san.includes('#')) parts.push('delivers checkmate');
  else if (move.san.includes('+')) parts.push('gives check');
  return parts.join(' and ');
};

type SearchCandidate = {
  move: SearchMove;
  san: string;
  score: number;
  idea: string;
};

const applySearchMove = (fen: string, move: SearchMove) => {
  const chess = new Chess(fen);
  try {
    const played = chess.move(
      move.promotion
        ? { from: move.from, to: move.to, promotion: move.promotion }
        : { from: move.from, to: move.to }
    );
    if (!played) return null;
    return { chess, played };
  } catch {
    return null;
  }
};

export const analyzePosition = (fen: string): PositionAnalysis => {
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return { evalScore: evalFromLocal(0), best: null, second: null };
  }
  const terminal = terminalSearchScore(chess);
  if (terminal != null) {
    return { evalScore: searchScoreToEval(terminal), best: null, second: null };
  }
  const fallbackEval = staticEvalWhite(chess);
  const side = chess.turn();
  let legalMoves: SearchMove[] = [];
  try {
    legalMoves = chess.moves({ verbose: true }) as unknown as SearchMove[];
  } catch {
    legalMoves = [];
  }
  if (legalMoves.length === 0) {
    return { evalScore: fallbackEval, best: null, second: null };
  }

  const quick: SearchCandidate[] = [];
  for (const move of legalMoves) {
    const applied = applySearchMove(fen, move);
    if (!applied) continue;
    const termScore = terminalSearchScore(applied.chess);
    const score =
      termScore != null ? termScore : staticEvalWhite(applied.chess).cp;
    quick.push({
      move,
      san: applied.played.san || move.san,
      score,
      idea: ideaForMove(move),
    });
  }
  quick.sort((a, b) =>
    side === 'w' ? b.score - a.score : a.score - b.score
  );

  const finalists = quick.slice(0, Math.min(6, quick.length));
  const searched: SearchCandidate[] = finalists.map((candidate) => {
    const applied = applySearchMove(fen, candidate.move);
    if (!applied) return candidate;
    const termScore = terminalSearchScore(applied.chess);
    if (termScore != null) return { ...candidate, score: termScore };
    let replies: SearchMove[] = [];
    try {
      replies = applied.chess.moves({ verbose: true }) as unknown as SearchMove[];
    } catch {
      replies = [];
    }
    if (replies.length === 0) {
      const terminalReply = terminalSearchScore(applied.chess);
      return {
        ...candidate,
        score: terminalReply != null ? terminalReply : candidate.score,
      };
    }
    let bestReply =
      side === 'w' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
    const nextFen = applied.chess.fen();
    for (const reply of replies) {
      const replyApplied = applySearchMove(nextFen, reply);
      if (!replyApplied) continue;
      const leafTerminal = terminalSearchScore(replyApplied.chess);
      const leafScore =
        leafTerminal != null
          ? leafTerminal
          : staticEvalWhite(replyApplied.chess).cp;
      if (side === 'w') bestReply = Math.min(bestReply, leafScore);
      else bestReply = Math.max(bestReply, leafScore);
    }
    return {
      ...candidate,
      score: Number.isFinite(bestReply) ? bestReply : candidate.score,
    };
  });
  searched.sort((a, b) =>
    side === 'w' ? b.score - a.score : a.score - b.score
  );

  const toSuggestion = (candidate: SearchCandidate): MoveSuggestion => ({
    from: candidate.move.from,
    to: candidate.move.to,
    san: candidate.san,
    promotion: candidate.move.promotion,
    evalScore: searchScoreToEval(candidate.score),
    idea: candidate.idea,
  });

  const best = searched[0] ? toSuggestion(searched[0]) : null;
  const second = searched[1] ? toSuggestion(searched[1]) : null;
  const evalScore = searched[0]
    ? searchScoreToEval(searched[0].score)
    : fallbackEval;
  return { evalScore, best, second };
};

export const evalForMoverPawns = (e: EvalScore | null, color: PieceColor): number => {
  if (!e) return 0;
  if (e.mate != null) {
    const whiteMate = e.mate > 0;
    const side = color === 'w' ? whiteMate : !whiteMate;
    const mag = Math.max(1, Math.min(20, 60 - Math.abs(e.mate)));
    return side ? mag : -mag;
  }
  const v = e.cp / 100;
  return color === 'w' ? v : -v;
};

export type LossFeatures = {
  sacrifice: boolean;
  wonMaterial: boolean;
  lostMaterial: boolean;
};

export const classifyMove = (
  move: GameMove,
  before: EvalScore,
  after: EvalScore,
  pgnLabel: MoveClass | null,
  flags: LossFeatures
): { classification: MoveClass; delta: number } => {
  const beforeScore = evalForMoverPawns(before, move.color);
  const afterScore = evalForMoverPawns(after, move.color);
  const delta = Math.max(0, beforeScore - afterScore);

  if (move.checkmate) {
    if (flags.sacrifice) return { classification: 'Brilliant', delta };
    return { classification: 'Best', delta };
  }

  if (pgnLabel === 'Brilliant') return { classification: 'Brilliant', delta };
  if (pgnLabel === 'Great') return { classification: 'Great', delta };
  if (pgnLabel === 'Blunder') return { classification: 'Blunder', delta };
  if (pgnLabel === 'Mistake') return { classification: 'Mistake', delta };
  if (pgnLabel === 'Inaccuracy') return { classification: 'Inaccuracy', delta };

  if (flags.sacrifice && delta <= 0.3 && afterScore >= 0.5) {
    return { classification: 'Brilliant', delta };
  }
  if (delta <= 0.1 && afterScore >= 2 && beforeScore < 2 && (move.captured || move.gaveCheck || move.promotion)) {
    return { classification: 'Great', delta };
  }

  const openingPhase = move.moveNumber <= 10;
  if (openingPhase && delta <= 0.35 && Math.abs(afterScore) <= 1.5) {
    return { classification: 'Book', delta };
  }

  if (delta >= 2.6) return { classification: 'Blunder', delta };
  if (delta >= 1.2) return { classification: 'Mistake', delta };
  if (delta >= 0.5) return { classification: 'Inaccuracy', delta };
  if (delta <= 0.08) return { classification: 'Best', delta };
  if (delta <= 0.22) return { classification: 'Excellent', delta };
  if (delta <= 0.5) return { classification: 'Good', delta };
  return { classification: 'Inaccuracy', delta };
};

export const detectFeatures = (
  move: GameMove,
  next: GameMove | undefined
): LossFeatures => {
  const values = PIECE_VALUES;
  const wonMaterial = !!move.captured && values[move.captured] > values[move.piece] + 0.5;
  const willBeRecaptured =
    !!next &&
    next.color !== move.color &&
    !!next.captured &&
    next.to === move.to &&
    next.captured === move.piece;
  const lostMaterial =
    !!move.captured &&
    values[move.captured] < values[move.piece] - 0.5 &&
    willBeRecaptured;
  let sacrifice = false;
  if (next && next.color !== move.color && next.captured) {
    const nextCaptured = next.captured;
    if (
      next.to === move.to &&
      nextCaptured === move.piece &&
      values[next.piece] < values[move.piece]
    ) {
      sacrifice = true;
    }
  }
  return { sacrifice, wonMaterial, lostMaterial };
};

export const accuracyFromLosses = (losses: number[]): number => {
  if (losses.length === 0) return 100;
  const avg = losses.reduce((a, b) => a + b, 0) / losses.length;
  const raw = 103.1668 * Math.exp(-0.04354 * avg) - 3.1669;
  return Math.max(0, Math.min(100, Math.round(raw)));
};

export const emptyCounts = (): Record<MoveClass, number> => ({
  Brilliant: 0,
  Great: 0,
  Best: 0,
  Excellent: 0,
  Good: 0,
  Book: 0,
  Inaccuracy: 0,
  Mistake: 0,
  Blunder: 0,
  Miss: 0,
});

const CENTER_TARGETS = new Set([
  'c3', 'd3', 'e3', 'f3', 'c4', 'd4', 'e4', 'f4',
  'c5', 'd5', 'e5', 'f5', 'c6', 'd6', 'e6', 'f6',
]);

const fileOf = (sq: string): string => sq[0] || '';
const rankOf = (sq: string): number => parseInt(sq[1] || '0', 10);
const sideOfBoard = (sq: string): 'queenside' | 'kingside' | 'center' => {
  const f = fileOf(sq);
  if ('abc'.includes(f)) return 'queenside';
  if ('fgh'.includes(f)) return 'kingside';
  return 'center';
};

export const detectPgnLabel = (move: GameMove): MoveClass | null => {
  const nag = move.pgnNag || '';
  const comment = move.pgnComment || '';
  if (nag === '??') return 'Blunder';
  if (nag === '?') return 'Mistake';
  if (nag === '?!') return 'Inaccuracy';
  if (nag === '!!') return 'Brilliant';
  if (nag === '!') return 'Great';
  if (/\bblunder\b/i.test(comment)) return 'Blunder';
  if (/\bmistake\b/i.test(comment)) return 'Mistake';
  if (/\binaccuracy\b/i.test(comment)) return 'Inaccuracy';
  if (/\bbrilliant\b/i.test(comment)) return 'Brilliant';
  if (/\bgreat move\b/i.test(comment)) return 'Great';
  return null;
};

export const extractBestHint = (comment: string | undefined): string | undefined => {
  if (!comment) return undefined;
  const m = comment.match(/([A-Za-z][A-Za-z0-9+#=@-]{1,7})\s+was\s+(?:the\s+)?(?:best|stronger)/);
  if (m) return m[1];
  const m2 = comment.match(/best\s+was\s+([A-Za-z][A-Za-z0-9+#=@-]{1,7})/i);
  if (m2) return m2[1];
  return undefined;
};

export const describeIntent = (
  move: GameMove,
  features: LossFeatures
): string => {
  const name = PIECE_NAMES[move.piece] || 'piece';
  const capName = move.captured ? PIECE_NAMES[move.captured] || 'piece' : '';
  const backRank = move.color === 'w' ? 1 : 8;
  const fromBack = rankOf(move.from) === backRank;
  const parts: string[] = [];

  if (move.checkmate) {
    parts.push(`Checkmate! Moving the ${name} to ${move.to} leaves the king with no escape.`);
  } else if (move.flags.includes('k') || move.flags.includes('q')) {
    const wing = move.flags.includes('k') ? 'kingside' : 'queenside';
    parts.push(`Castles ${wing}, tucking the king away and bringing the rook toward the centre.`);
  } else if (move.promotion) {
    const promo = PIECE_NAMES[move.promotion] || 'piece';
    parts.push(
      `Promotes the pawn on ${move.to} into a ${promo}${capName ? ` while capturing the ${capName}` : ''}.`
    );
  } else if (move.captured) {
    const diff = (PIECE_VALUES[move.captured] || 0) - (PIECE_VALUES[move.piece] || 0);
    if (diff >= 2) {
      parts.push(`Captures the ${capName} on ${move.to} with the ${name}, winning material.`);
    } else if (diff <= -2) {
      parts.push(`Captures the ${capName} on ${move.to} with the ${name}; the ${name} is more valuable, so it must stay safe.`);
    } else {
      parts.push(`Captures the ${capName} on ${move.to} with the ${name}.`);
    }
  } else if (move.piece === 'n') {
    if (fromBack) {
      parts.push(
        `Develops the knight from ${move.from} to ${move.to}${CENTER_TARGETS.has(move.to) ? ', a central square that controls key points' : ''}.`
      );
    } else if (CENTER_TARGETS.has(move.to)) {
      parts.push(`Jumps the knight to the strong central outpost on ${move.to}.`);
    } else {
      parts.push(`Repositions the knight to ${move.to}${move.moveNumber <= 10 ? ' to improve its activity' : ' to a more active square'}.`);
    }
  } else if (move.piece === 'b') {
    if (fromBack) {
      parts.push(
        `Develops the bishop from ${move.from} to ${move.to}${CENTER_TARGETS.has(move.to) ? ' with pressure through the centre' : ''}.`
      );
    } else {
      parts.push(`Repositions the bishop to ${move.to}${move.moveNumber <= 10 ? ' to develop it' : ' to a stronger diagonal'}.`);
    }
  } else if (move.piece === 'p') {
    if (['d4', 'e4', 'd5', 'e5'].includes(move.to)) {
      parts.push(`Pushes the pawn to ${move.to}, staking a claim in the centre.`);
    } else {
      const flank = sideOfBoard(move.to);
      parts.push(
        `Advances the pawn to ${move.to} to ${move.moveNumber <= 10 ? `gain space on the ${flank}` : `gain space and restrict the opponent on the ${flank}`}.`
      );
    }
  } else if (move.piece === 'q') {
    parts.push(`Moves the queen to ${move.to}, looking for active play${CENTER_TARGETS.has(move.to) ? ' from a central square' : ''}.`);
  } else if (move.piece === 'r') {
    parts.push(`Activates the rook to ${move.to}${['d1', 'e1', 'd8', 'e8'].includes(move.to) ? ', contesting the centre files' : ''}.`);
  } else if (move.piece === 'k') {
    parts.push(`Moves the king to ${move.to} to improve its safety.`);
  } else {
    parts.push(`Repositions the ${name} to ${move.to}.`);
  }

  if (move.gaveCheck && !move.checkmate && !parts[0].includes('check')) {
    parts.push('The move gives check, forcing the opponent to respond.');
  }
  if (features.sacrifice && !move.checkmate) {
    parts.push(`The ${name} is left where it can be captured \u2014 a deliberate sacrifice.`);
  }
  if (features.wonMaterial && move.captured && !parts[0].includes('winning material')) {
    parts.push('It wins material.');
  }
  return parts.join(' ');
};

const evalText = (before: EvalScore, after: EvalScore): string =>
  `Evaluation (White's view): ${formatEval(before)} \u2192 ${formatEval(after)}.`;

export const describeVerdict = (
  move: GameMove,
  before: EvalScore,
  after: EvalScore,
  classification: MoveClass,
  delta: number,
  features: LossFeatures,
  bestHint: string | undefined
): string => {
  const mover = move.color === 'w' ? 'White' : 'Black';
  const opponent = move.color === 'w' ? 'Black' : 'White';
  const opponentHasMate =
    after.mate != null && (after.mate > 0) !== (move.color === 'w');
  const parts: string[] = [];

  switch (classification) {
    case 'Brilliant':
      parts.push('Brilliant: a sound sacrifice that keeps the position winning.');
      break;
    case 'Great':
      parts.push('Great move: a strong tactical blow that changes the position immediately.');
      break;
    case 'Best':
      if (move.checkmate) parts.push('Best move: it delivers checkmate and ends the game.');
      else parts.push('Best move: it keeps the evaluation at its peak.');
      break;
    case 'Excellent':
      parts.push('Excellent: nearly as good as the top choice.');
      break;
    case 'Good':
      parts.push('Good: a solid move, though slightly less accurate than the best option.');
      break;
    case 'Book':
      parts.push('Book move: standard opening theory.');
      break;
    case 'Inaccuracy':
      parts.push('Inaccuracy: a small slip that lets some of the advantage slip away.');
      break;
    case 'Mistake':
      parts.push('Mistake: a clear error that noticeably changes the evaluation.');
      break;
    case 'Blunder':
      parts.push('Blunder: a serious error that swings the evaluation sharply.');
      break;
    case 'Miss':
      parts.push('Missed win: a forced win was available before this move.');
      break;
  }

  if (classification !== 'Brilliant' && classification !== 'Great' && classification !== 'Book' && delta >= 0.5) {
    if (before.mate != null || after.mate != null) {
      parts.push('It swings the evaluation sharply.');
    } else {
      parts.push(`This costs ${mover} about ${delta.toFixed(1)} pawns of evaluation.`);
    }
  }
  if (features.lostMaterial && move.captured) {
    parts.push(`Giving up the ${PIECE_NAMES[move.piece] || 'piece'} for a ${PIECE_NAMES[move.captured] || 'piece'} loses material.`);
  } else if (features.wonMaterial && move.captured && !opponentHasMate) {
    parts.push(`It wins material by taking the ${PIECE_NAMES[move.captured] || 'piece'} for a ${PIECE_NAMES[move.piece] || 'piece'}.`);
  }
  if (bestHint) {
    parts.push(`${bestHint} was stronger.`);
  }

  if (classification === 'Inaccuracy' || classification === 'Mistake' || classification === 'Blunder' || classification === 'Miss') {
    if (after.mate != null && after.mate < 0 && move.color === 'w') {
      parts.push(`It allows a forced mate in ${Math.abs(after.mate)} for ${opponent}.`);
    } else if (after.mate != null && after.mate > 0 && move.color === 'b') {
      parts.push(`It allows a forced mate in ${Math.abs(after.mate)} for ${opponent}.`);
    }
  }
  if (classification !== 'Brilliant' && classification !== 'Great' && !move.checkmate) {
    if (after.mate != null) {
      const mateForMover = (after.mate > 0) === (move.color === 'w');
      if (mateForMover) parts.push(`It sets up a forced mate in ${Math.abs(after.mate)}.`);
    }
  }
  return `${parts.join(' ')} ${evalText(before, after)}`;
};

export const annotateGame = (game: Game): Game => {
  const moves = game.moves;
  if (moves.length === 0) {
    return { ...game, analyzed: true };
  }
  const annotated: GameMove[] = [];
  let previousEval: EvalScore = evalFromLocal(0);

  for (let i = 0; i < moves.length; i += 1) {
    const move = moves[i];
    const next = moves[i + 1];
    let after: EvalScore;
    let source: 'pgn' | 'local';
    const pgnEval = move.evalAfter && move.evalSource !== 'local' ? move.evalAfter : null;
    if (pgnEval) {
      after = pgnEval;
      source = 'pgn';
    } else if (move.checkmate) {
      const whiteWins = move.color === 'w';
      after = {
        raw: 'checkmate',
        cp: whiteWins ? 10000 : -10000,
        mate: whiteWins ? 1 : -1,
        display: whiteWins ? 'M1' : 'M-1',
      };
      source = 'local';
    } else {
      try {
        const board = new Chess(move.fenAfter);
        after = staticEvalWhite(board);
      } catch {
        after = evalFromLocal(0);
      }
      source = 'local';
    }
    const before = previousEval;
    const features = detectFeatures(move, next);
    const pgnLabel = detectPgnLabel(move);
    const classified = classifyMove(move, before, after, pgnLabel, features);
    let classification = classified.classification;
    const delta = classified.delta;

    const beforeMateForMover =
      before.mate != null && (before.mate > 0) === (move.color === 'w');
    const afterMateForMover =
      after.mate != null && (after.mate > 0) === (move.color === 'w');
    const afterMoverScore = evalForMoverPawns(after, move.color);
    if (
      beforeMateForMover &&
      !afterMateForMover &&
      !move.checkmate &&
      afterMoverScore > -10 &&
      (classification === 'Mistake' || classification === 'Blunder' || classification === 'Inaccuracy')
    ) {
      classification = 'Miss';
    }

    const bestHint = extractBestHint(move.pgnComment);
    const why = describeIntent(move, features);
    const verdict = describeVerdict(
      move,
      before,
      after,
      classification,
      delta,
      features,
      bestHint
    );
    annotated.push({
      ...move,
      evalBefore: before,
      evalAfter: after,
      evalSource: source,
      classification,
      why,
      verdict,
      coach: `${why} ${verdict}`,
      bestHint,
    });
    previousEval = after;
  }

  const counts = emptyCounts();
  const whiteCounts = emptyCounts();
  const blackCounts = emptyCounts();
  const whiteLosses: number[] = [];
  const blackLosses: number[] = [];

  for (const move of annotated) {
    counts[move.classification] += 1;
    if (move.color === 'w') whiteCounts[move.classification] += 1;
    else blackCounts[move.classification] += 1;
    if (move.evalBefore && move.evalAfter && move.classification !== 'Book') {
      const b = evalForMoverPawns(move.evalBefore, move.color);
      const a = evalForMoverPawns(move.evalAfter, move.color);
      const loss = Math.max(0, Math.min(10, b - a));
      if (move.color === 'w') whiteLosses.push(loss);
      else blackLosses.push(loss);
    }
  }

  const priority: Record<string, number> = {
    Blunder: 6,
    Miss: 6,
    Mistake: 5,
    Brilliant: 4,
    Great: 3,
    Inaccuracy: 2,
  };
  const keyMoments = annotated
    .filter((m) => priority[m.classification] != null)
    .sort((a, b) => {
      const pa = priority[a.classification] || 0;
      const pb = priority[b.classification] || 0;
      if (pb !== pa) return pb - pa;
      return a.ply - b.ply;
    })
    .slice(0, 4)
    .sort((a, b) => a.ply - b.ply)
    .map((m) => ({
      ply: m.ply,
      classification: m.classification,
      san: m.san,
      moveNumber: m.moveNumber,
      color: m.color,
    }));

  const summary: GameSummary = {
    whiteAccuracy: accuracyFromLosses(whiteLosses),
    blackAccuracy: accuracyFromLosses(blackLosses),
    counts,
    whiteCounts,
    blackCounts,
    keyMoments,
  };

  const lastMoveObj = annotated[annotated.length - 1];
  return {
    ...game,
    moves: annotated,
    summary,
    analyzed: true,
    lastEval: lastMoveObj.evalAfter,
  };
};

