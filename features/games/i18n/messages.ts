export const messages = {
  nb: {
    today: "I dag", arcade: "Arkade", profile: "Min profil", play: "Spill",
    daily: "Dagens utfordring", practice: "Fri øving", completed: "Fullført",
    num: "Numerix", geo: "Land for land", level: "Nivå", xp: "XP",
    easy: "Lett", medium: "Middels", hard: "Vanskelig", expert: "Ekspert",
    numDescription: "Kombiner fire tall og treff måltallet.",
    geoDescription: "Finn land på kartet eller skriv landnavnet.",
  },
  en: {
    today: "Today", arcade: "Arcade", profile: "My profile", play: "Play",
    daily: "Daily challenge", practice: "Free practice", completed: "Completed",
    num: "Numerix", geo: "Country by country", level: "Level", xp: "XP",
    easy: "Easy", medium: "Medium", hard: "Hard", expert: "Expert",
    numDescription: "Combine four numbers to reach the target.",
    geoDescription: "Find countries on the map or type their names.",
  },
} as const;
export const t = messages.nb;
export const formatDay = (day: string, locale = "nb-NO") =>
  new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(day + "T12:00:00Z"));
export const formatNumber = (value: number, locale = "nb-NO") => new Intl.NumberFormat(locale).format(value);
