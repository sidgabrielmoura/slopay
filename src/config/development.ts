export function developmentFeaturesEnabled() {
  const environment = process.env.AMBIENTE?.trim().toLowerCase();
  return process.env.NODE_ENV === "development" && (!environment || environment === "dev");
}

export function livePixSplitEnabled() {
  return process.env.NODE_ENV === "production" && process.env.AMBIENTE?.trim().toLowerCase() === "producao" &&
    process.env.PIX_SPLIT_LIVE_ENABLED === "true";
}

export function pixSplitScreensEnabled() {
  return developmentFeaturesEnabled() || livePixSplitEnabled();
}
