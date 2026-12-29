export enum GameSelectorButton {
    SEARCH_GAMES,
    UPLOAD_FILE
}

export type GameSourceType = "PGN"
    | "FEN"
    | "CHESS_COM"
    | "LICHESS"
    | "COMBINED";

export interface GameSourceData {
    key: GameSourceType;
    title: string;
    expandField: boolean;
    selectorButton?: GameSelectorButton;
}

// rpi5-selfhost: single-user build, game searches default to this account
// (username from configuration: SELFHOST_USERNAME, injected at client build
// time by dotenv-webpack from the container environment).
export const DEFAULT_PLAYER_USERNAME = process.env.SELFHOST_USERNAME || "player";

export const GameSource: Record<GameSourceType, GameSourceData> = {
    PGN: {
        key: "PGN",
        title: "PGN",
        expandField: true,
        selectorButton: GameSelectorButton.UPLOAD_FILE
    },
    FEN: {
        key: "FEN",
        title: "FEN",
        expandField: false
    },
    CHESS_COM: {
        key: "CHESS_COM",
        title: "Chess.com",
        expandField: false,
        selectorButton: GameSelectorButton.SEARCH_GAMES
    },
    LICHESS: {
        key: "LICHESS",
        title: "Lichess",
        expandField: false,
        selectorButton: GameSelectorButton.SEARCH_GAMES
    },
    COMBINED: {
        key: "COMBINED",
        title: "Chess.com + Lichess",
        expandField: false,
        selectorButton: GameSelectorButton.SEARCH_GAMES
    }
};

// Game search sources need a username; PGN and FEN are pasted directly
export function getDefaultFieldInput(sourceKey: GameSourceType) {
    return (
        sourceKey == GameSource.PGN.key
        || sourceKey == GameSource.FEN.key
    ) ? "" : DEFAULT_PLAYER_USERNAME;
}

export function getGameSource(
    key: string,
    defaultKey: GameSourceType = GameSource.PGN.key
) {
    return (
        Object.values(GameSource).find(
            source => source.key == key
        )
        || GameSource[defaultKey]
    );
}
