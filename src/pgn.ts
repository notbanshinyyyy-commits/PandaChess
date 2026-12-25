import { Chess } from 'chess.js';
import { annotateGame, parseEvalToken } from './chessAnalysis';
import { EvalScore, Game, GameMove } from './types';

type RawMove = {
  san: string;
  nag?: string;
  comments: string[];
};

export type PgnContext = {
  idPrefix?: string;
  broadcastName?: string;
  broadcastUrl?: string;
  location?: string;
  event?: string;
  roundName?: string;
  limit?: number;
};

const NAG_RE = /^(.*?)(\?\?|\?!|!!|!\?|\?|!)$/;
const SAN_RE = /^[a-hKQRBNOo0-9x=+#-]+$/;
const RESULT_RE = /^(1-0|0-1|1\/2-1\/2|\*)$/;

export const tokenizeMovetext = (text: string): RawMove[] => {
  const moves: RawMove[] = [];
  let i = 0;
  const n = text.length;

  while (i < n) {
    const ch = text[i];
    if (ch === '{') {
      let j = i + 1;
      while (j < n && text[j] !== '}') j += 1;
      const comment = text.slice(i + 1, j).trim();
      if (comment && moves.length > 0) {
        moves[moves.length - 1].comments.push(comment);
      }
      i = j + 1;
      continue;
    }
    if (ch === '(') {
      let depth = 0;
      let j = i;
      while (j < n) {
        if (text[j] === '(') depth += 1;
        else if (text[j] === ')') {
          depth -= 1;
          if (depth === 0) {
            j += 1;
            break;
          }
        }
        j += 1;
      }
      i = j;
      continue;
    }
    if (ch === ';') {
      while (i < n && text[i] !== '\n') i += 1;
      continue;
    }
    if (/\s/.test(ch) || ch === '}' || ch === ')') {
      i += 1;
      continue;
    }

    let j = i;
    while (j < n && !/[\s{}()]/.test(text[j])) j += 1;
    let token = text.slice(i, j);
    i = j;
    if (!token) continue;
    if (RESULT_RE.test(token)) continue;
    if (/^\$\d+$/.test(token)) continue;
    if (/^(\?\?|\?!|!!|!\?|\?|!)$/.test(token)) {
      if (moves.length > 0 && !moves[moves.length - 1].nag) {
        moves[moves.length - 1].nag = token;
      }
      continue;
    }

    const numberMatch = token.match(/^(\d+)\.(\.\.)?(.*)$/);
    if (numberMatch) {
      token = numberMatch[3];
      if (!token) continue;
    } else if (/^\d+\.+$/.test(token)) {
      continue;
    }

    let nag: string | undefined;
    const nagMatch = token.match(NAG_RE);
    if (nagMatch && nagMatch[1]) {
      token = nagMatch[1];
      nag = nagMatch[2];
    }
    token = token.replace(/^\.+/, '').replace(/e\.p\.$/i, '');
    if (!token || RESULT_RE.test(token)) continue;
    if (token.includes('.')) continue;

    if (!SAN_RE.test(token)) continue;
    moves.push({ san: token, nag, comments: [] });
  }
  return moves;
};

const parseHeaders = (chunk: string): { headers: Record<string, string>; movetext: string } => {
  const headers: Record<string, string> = {};
  const headerRe = /^\[(\w+)\s+"([^"]*)"\]\s*$/gm;
  let lastEnd = 0;
  let match: RegExpExecArray | null = headerRe.exec(chunk);
  while (match) {
    headers[match[1]] = match[2];
    lastEnd = headerRe.lastIndex;
    match = headerRe.exec(chunk);
  }
  const movetext = chunk.slice(lastEnd);
  return { headers, movetext };
};

const buildGame = (
  chunk: string,
  context: PgnContext,
  index: number
): Game | null => {
  const { headers, movetext } = parseHeaders(chunk);
  const chess = new Chess();
  const initialFen = chess.fen();
  const rawMoves = tokenizeMovetext(movetext);
  if (rawMoves.length === 0) return null;

  const moves: GameMove[] = [];
  for (const raw of rawMoves) {
    let mv;
    try {
      mv = chess.move(raw.san.replace(/0/g, 'O'));
    } catch {
      continue;
    }
    if (!mv) continue;
    const fenAfter = chess.fen();
    let evalAfter: EvalScore | null = null;
    let commentText = '';
    for (const comment of raw.comments) {
      const evalMatch = comment.match(/\[%eval\s+([^\]]+)\]/);
      if (evalMatch) {
        const parsed = parseEvalToken(evalMatch[1]);
        if (parsed) evalAfter = parsed;
      }
      const cleaned = comment.replace(/\[%[^\]]*\]/g, '').trim();
      if (cleaned) {
        commentText = commentText ? `${commentText} ${cleaned}` : cleaned;
      }
    }
    const ply = moves.length + 1;
    moves.push({
      ply,
      moveNumber: Math.ceil(ply / 2),
      color: mv.color,
      san: mv.san,
      from: mv.from,
      to: mv.to,
      piece: mv.piece,
      captured: mv.captured,
      promotion: mv.promotion,
      flags: mv.flags,
      gaveCheck: chess.isCheck(),
      checkmate: chess.isCheckmate(),
      fenAfter,
      evalBefore: null,
      evalAfter,
      evalSource: 'none',
      classification: 'Good',
      why: '',
      verdict: '',
      coach: '',
      pgnComment: commentText || undefined,
      pgnNag: raw.nag,
    });
  }
  if (moves.length === 0) return null;

  const last = moves[moves.length - 1];
  const gameId =
    headers.GameURL ||
    `${context.idPrefix || 'pgn'}-${headers.Board || index}-${index}`;
  const rawDate = headers.Date || headers.UTCDate || '';
  const date = rawDate.replace(/(\.\?\?)+$/, '');
  const roundTag = headers.Round && headers.Round !== '?' ? headers.Round : '';
  const raw: Game = {
    id: gameId,
    event: headers.Event || context.event || 'Chess broadcast',
    site: headers.Site || context.location || '',
    location: context.location || headers.Site || 'Worldwide',
    date,
    round: context.roundName || roundTag,
    white: headers.White || 'White',
    black: headers.Black || 'Black',
    whiteElo: headers.WhiteElo || '',
    blackElo: headers.BlackElo || '',
    result: headers.Result || '*',
    eco: headers.ECO || '',
    opening: headers.Opening || '',
    timeControl: headers.TimeControl || '',
    broadcastName: headers.BroadcastName || context.broadcastName || headers.Event || '',
    broadcastUrl: headers.BroadcastURL || context.broadcastUrl || '',
    gameUrl: headers.GameURL || '',
    initialFen,
    finalFen: chess.fen(),
    lastMove: { from: last.from, to: last.to, san: last.san },
    lastEval: last.evalAfter,
    moves,
    analyzed: false,
  };
  return annotateGame(raw);
};

export const parsePgnGames = (pgnText: string, context: PgnContext = {}): Game[] => {
  const games: Game[] = [];
  if (!pgnText || !pgnText.trim()) return games;
  const limit = context.limit ?? Number.POSITIVE_INFINITY;
  let chunks = pgnText
    .split(/(?=\[Event\s)/g)
    .map((c) => c.trim())
    .filter((c) => c.length > 0 && c.startsWith('[Event'));
  if (chunks.length === 0) {
    chunks = [pgnText.trim()];
  }
  for (let i = 0; i < chunks.length; i += 1) {
    if (games.length >= limit) break;
    const game = buildGame(chunks[i], context, i);
    if (game) games.push(game);
  }
  return games;
};

export const gameTitle = (game: Game): string =>
  `${game.white} vs ${game.black}`;

export const formatTournamentLocation = (location: string): string => {
  if (!location) return 'Worldwide';
  const parts = location.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return location;
  if (parts.length === 2 && parts.join(', ').length <= 22) {
    return parts.join(', ');
  }
  return parts[parts.length - 1];
};
