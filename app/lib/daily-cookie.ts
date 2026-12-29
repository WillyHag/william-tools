const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function readDailyCookie(value: string | undefined, now: Date): string | null {
  if (!value) return null;
  const [day, id, ...rest] = value.split(".");
  return !rest.length && day === utcDay(now) && uuid.test(id ?? "") ? id : null;
}

export function makeDailyCookie(id: string, now: Date) {
  if (!uuid.test(id)) throw new Error("Ugyldig dags-ID.");
  const nextMidnight = Date.parse(utcDay(now) + "T00:00:00.000Z") + 86_400_000;
  return {
    value: utcDay(now) + "." + id,
    expires: new Date(nextMidnight),
    maxAge: Math.max(1, Math.ceil((nextMidnight - now.getTime()) / 1000)),
  };
}

 // A legacy cookie is reused only when the player explicitly starts a daily
 // challenge, so an existing attempt is not reset during the transition.
export function readLegacyDailyCookie(value: string | undefined): string | null {
  return value && uuid.test(value) ? value : null;
}
