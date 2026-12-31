type Environment = { NODE_ENV?: string; VERCEL_ENV?: string; SPILL_PUBLIC_BETA?: string };

// Demos never follow the public opt-in.
export function gamePreviewEnabled(env: Environment): boolean {
  return env.VERCEL_ENV === "preview" || (env.NODE_ENV === "development" && !env.VERCEL_ENV);
}

export function publicBetaEnabled(env: Environment): boolean {
  return env.VERCEL_ENV === "production" && env.SPILL_PUBLIC_BETA === "1";
}

export function gameRoutesEnabled(env: Environment, demo?: string | string[]): boolean {
  return gamePreviewEnabled(env) || (demo === undefined && publicBetaEnabled(env));
}
