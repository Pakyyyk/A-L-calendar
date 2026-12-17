export interface CalendarEvent {
  day: number;
  monthIndex: number; // 0 = Leden, 11 = Prosinec
  title: string;
  emoji: string;
}

export const events: CalendarEvent[] = [
  { day: 19, monthIndex: 0, title: "První snap", emoji: "👻" },
  { day: 22, monthIndex: 0, title: "Luky narozeniny", emoji: "🎂" },
  { day: 25, monthIndex: 0, title: "První „rande“", emoji: "🌹" },
  { day: 31, monthIndex: 0, title: "Výročí", emoji: "❤️" },
  { day: 5, monthIndex: 2, title: "První zhulička spolu", emoji: "🌿" },
  { day: 3, monthIndex: 6, title: "Tvoje narozeniny", emoji: "🎂" },
  { day: 17, monthIndex: 8, title: "První taneční", emoji: "💃" },
];
