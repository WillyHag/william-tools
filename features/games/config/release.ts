// A production deployment always closes the routes, including after an unrelated merge.
export function gamePreviewEnabled(env: { NODE_ENV?: string; VERCEL_ENV?: string }): boolean {
  if (env.VERCEL_ENV === "production") return false;
  return env.VERCEL_ENV === "preview" || (env.NODE_ENV === "development" && !env.VERCEL_ENV);
}
