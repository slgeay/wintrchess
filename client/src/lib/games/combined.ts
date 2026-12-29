import { StatusCodes } from "http-status-codes";

import Game from "shared/types/game/Game";
import getChessComGames from "./chessCom";
import getLichessGames from "./lichess";
import APIResponse from "@/types/APIResponse";

// rpi5-selfhost: search Chess.com and Lichess at the same time and merge the
// results, newest games first.
async function getCombinedGames(
    username: string,
    month: number,
    year: number
): APIResponse<{ games: Game[] }> {
    const settledResponses = await Promise.allSettled([
        getChessComGames(username, month, year),
        getLichessGames(username, month, year)
    ]);

    const responses: { status: StatusCodes; games?: Game[] }[] = (
        settledResponses.map(result => result.status == "fulfilled"
            ? result.value
            : { status: StatusCodes.INTERNAL_SERVER_ERROR }
        )
    );

    const games = responses
        .flatMap(response => response.games || [])
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

    if (games.length > 0) return { status: StatusCodes.OK, games };

    // If at least one site succeeded (200) with 0 games, the account exists
    const anyOk = responses.some(
        response => response.status == StatusCodes.OK
    );

    if (anyOk) return { status: StatusCodes.OK, games: [] };

    // Only report "user not found" if BOTH sites returned 404
    const allNotFound = responses.every(
        response => response.status == StatusCodes.NOT_FOUND
    );

    if (allNotFound) return { status: StatusCodes.NOT_FOUND };

    const failure = responses.find(
        response => response.status != StatusCodes.OK
    );

    return failure
        ? { status: failure.status }
        : { status: StatusCodes.OK, games: [] };
}

export default getCombinedGames;
