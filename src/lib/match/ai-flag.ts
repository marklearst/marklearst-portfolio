/** The model stays off unless MATCH_AI_ENABLED is exactly "true" and credentials exist. */
export function aiCredentialsPresent(): boolean {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL)
}

export function matchAiEnabled(): boolean {
  return process.env.MATCH_AI_ENABLED === 'true' && aiCredentialsPresent()
}

/** A request uses the model only when the flag is on and the body asks for it. */
export function requestUsesModel(useAi: unknown): boolean {
  return matchAiEnabled() && useAi === true
}
