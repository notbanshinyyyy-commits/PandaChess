export type SampleGame = {
  pgn: string;
  label: string;
};

export const SAMPLE_GAMES: SampleGame[] = [
  {
    label: 'Opera Game',
    pgn: `[Event "Opera Game"]
[Site "Paris, France"]
[Date "1858.??.??"]
[Round "?"]
[White "Paul Morphy"]
[Black "Duke of Brunswick and Count Isouard"]
[Result "1-0"]
[ECO "C41"]
[Opening "Philidor Defense"]

1. e4 { [%eval 0.2] } e5 { [%eval 0.2] } 2. Nf3 { [%eval 0.2] } d6 { [%eval 0.3] }
3. d4 { [%eval 0.3] } Bg4 { [%eval 0.5] } 4. dxe5 { [%eval 0.5] } Bxf3 { [%eval 0.6] }
5. Qxf3 { [%eval 0.6] } dxe5 { [%eval 0.65] } 6. Bc4 { [%eval 0.7] } Nf6 { [%eval 0.8] }
7. Qb3 { [%eval 0.9] } Qe7 { [%eval 1.0] } 8. Nc3 { [%eval 1.0] } c6 { [%eval 1.2] }
9. Bg5 { [%eval 1.2] } b5 { [%eval 1.4] } 10. Nxb5!! { [%eval 1.5] } cxb5 { [%eval 1.8] }
11. Bxb5+ { [%eval 2.0] } Nbd7 { [%eval 2.2] } 12. O-O-O { [%eval 2.5] } Rd8 { [%eval 3.5] }
13. Rxd7! { [%eval 4.0] } Rxd7 { [%eval 4.2] } 14. Rd1 { [%eval 4.5] } Qe6 { [%eval 5.0] }
15. Bxd7+ { [%eval 5.5] } Nxd7 { [%eval 5.6] } 16. Qb8+!! { [%eval #2] } Nxb8 { [%eval #1] }
17. Rd8# 1-0`,
  },
  {
    label: "Légal's Mate",
    pgn: `[Event "Legal's Mate"]
[Site "Paris, France"]
[Date "1750.??.??"]
[Round "?"]
[White "Sire de Legal"]
[Black "Saint Brie"]
[Result "1-0"]
[ECO "C41"]
[Opening "Philidor Defense"]

1. e4 { [%eval 0.25] } e5 { [%eval 0.2] } 2. Nf3 { [%eval 0.22] } d6 { [%eval 0.3] }
3. Bc4 { [%eval 0.35] } Bg4 { [%eval 0.45] } 4. Nc3 { [%eval 0.45] } g6 { [%eval 0.6] }
5. Nxe5!! { [%eval 0.3] } Bxd1?? { [%eval #2] } 6. Bxf7+! { [%eval #1] } Ke7 { [%eval #1] }
7. Nd5# 1-0`,
  },
  {
    label: 'Réti - Tartakower',
    pgn: `[Event "Reti - Tartakower"]
[Site "Vienna, Austria"]
[Date "1910.??.??"]
[Round "?"]
[White "Richard Reti"]
[Black "Savielly Tartakower"]
[Result "1-0"]
[ECO "B15"]
[Opening "Caro-Kann Defense"]

1. e4 { [%eval 0.2] } c6 { [%eval 0.15] } 2. d4 { [%eval 0.3] } d5 { [%eval 0.25] }
3. Nc3 { [%eval 0.3] } dxe4 { [%eval 0.45] } 4. Nxe4 { [%eval 0.35] } Nf6 { [%eval 0.4] }
5. Qd3 { [%eval 0.3] } e5 { [%eval 0.5] } 6. dxe5 { [%eval 0.55] } Qa5+ { [%eval 0.6] }
7. Bd2 { [%eval 0.5] } Qxe5 { [%eval 0.55] } 8. O-O-O! { [%eval 0.8] } Nxe4 { [%eval #3] }
9. Qd8+!! { [%eval #2] } Kxd8 { [%eval #2] } 10. Bg5+! { [%eval #1] } Kc7 { [%eval #1] }
11. Bd8# 1-0`,
  },
  {
    label: "Fool's Mate",
    pgn: `[Event "Fool's Mate"]
[Site "Paris, France"]
[Date "1852.??.??"]
[Round "?"]
[White "Amateur"]
[Black "Anonymous"]
[Result "0-1"]
[ECO "A00"]
[Opening "Barnes Opening"]

1. f3 { [%eval 0.0] } e5 { [%eval 0.1] } 2. g4?? { [%eval #-1] } Qh4# 0-1`,
  },
];
