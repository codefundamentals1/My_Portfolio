export const playZoneUrl = import.meta.env.VITE_PLAY_ZONE_URL?.trim()
  || (import.meta.env.DEV ? "/play/" : "https://play.anishraja.com/play/");
export const portfolioUrl = import.meta.env.VITE_PORTFOLIO_URL?.trim()
  || (import.meta.env.DEV ? "/" : "https://anishraja.com/");
