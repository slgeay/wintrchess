import { Chess } from "chess.js";

import GameSourceName from "shared/constants/game/GameSourceName";

// rpi5-selfhost: resolve the site a game came from for the listing icon.
// Searched games carry `source`; pasted PGNs fall back to their Site header.
export function getGameSourceName(game: {
    source?: GameSourceName;
    pgn?: string;
}): GameSourceName | undefined {
    if (game.source) return game.source;
    if (!game.pgn) return undefined;

    try {
        const board = new Chess();
        board.loadPgn(game.pgn);

        const site = (board.getHeaders()["Site"] || "").toLowerCase();

        if (site.includes("chess.com")) return GameSourceName.CHESS_COM;
        if (site.includes("lichess")) return GameSourceName.LICHESS;
    } catch {
        return undefined;
    }

    return undefined;
}
