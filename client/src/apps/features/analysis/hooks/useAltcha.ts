import useAnalysisSessionStore from "@analysis/stores/AnalysisSessionStore";

// rpi5-selfhost: ALTCHA proof-of-work disabled (private, single-user build).
// Keeps the original hook signature so callers stay unchanged: the analysis
// session is always considered solved.
export function useAltcha() {
    const {
        setAnalysisSessionToken,
        setAnalysisCaptchaError
    } = useAnalysisSessionStore();

    return async function execute() {
        setAnalysisSessionToken("rpi5-selfhost");
        setAnalysisCaptchaError();
    };
}
