enum EngineVersion {
    LICHESS_CLOUD = "lichess-cloud",
    STOCKFISH_17_ASM = "stockfish-17-asm.js",
    // Native Stockfish 19 binary (selfhosted Pi auto-analyse cron). Label
    // only: unlike the values above it is not a browser-loadable worker
    // script, hence no ".js" suffix.
    STOCKFISH_19_NATIVE = "stockfish-19-native",
    STOCKFISH_17_LITE = "stockfish-17-lite-single.js",
    STOCKFISH_17 = "stockfish-17-single.js"
}

export default EngineVersion;