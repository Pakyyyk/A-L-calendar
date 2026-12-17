export interface MonthData {
  slug: string;
  number: string;
  name: string;
  year: number;
  monthIndex: number; // 0 = Leden, 11 = Prosinec
  image: string;
  accent: string;
  stamp: string; // teplá pixel-art barva štítku měsíce
}

export const months: MonthData[] = [
  {
    slug: "leden",
    number: "01",
    name: "Leden",
    year: 2027,
    monthIndex: 0,
    image: "/calendar/01.jpg",
    accent: "from-sky-400 to-blue-600",
    stamp: "#4f7cac",
  },
  {
    slug: "unor",
    number: "02",
    name: "Únor",
    year: 2027,
    monthIndex: 1,
    image: "/calendar/02.jpg",
    accent: "from-rose-400 to-pink-600",
    stamp: "#c75b6f",
  },
  {
    slug: "brezen",
    number: "03",
    name: "Březen",
    year: 2027,
    monthIndex: 2,
    image: "/calendar/03.jpg",
    accent: "from-indigo-400 to-violet-600",
    stamp: "#7864a8",
  },
  {
    slug: "duben",
    number: "04",
    name: "Duben",
    year: 2027,
    monthIndex: 3,
    image: "/calendar/04.jpg",
    accent: "from-emerald-400 to-teal-600",
    stamp: "#4e8c64",
  },
  {
    slug: "kveten",
    number: "05",
    name: "Květen",
    year: 2027,
    monthIndex: 4,
    image: "/calendar/05.jpg",
    accent: "from-pink-400 to-rose-500",
    stamp: "#c86683",
  },
  {
    slug: "cerven",
    number: "06",
    name: "Červen",
    year: 2027,
    monthIndex: 5,
    image: "/calendar/06.jpg",
    accent: "from-amber-400 to-orange-500",
    stamp: "#c98338",
  },
  {
    slug: "cervenec",
    number: "07",
    name: "Červenec",
    year: 2027,
    monthIndex: 6,
    image: "/calendar/07.jpg",
    accent: "from-yellow-400 to-amber-500",
    stamp: "#cc962e",
  },
  {
    slug: "srpen",
    number: "08",
    name: "Srpen",
    year: 2027,
    monthIndex: 7,
    image: "/calendar/08.jpg",
    accent: "from-orange-400 to-red-500",
    stamp: "#c45f3b",
  },
  {
    slug: "zari",
    number: "09",
    name: "Září",
    year: 2027,
    monthIndex: 8,
    image: "/calendar/09.jpg",
    accent: "from-blue-400 to-indigo-600",
    stamp: "#4c63a3",
  },
  {
    slug: "rijen",
    number: "10",
    name: "Říjen",
    year: 2027,
    monthIndex: 9,
    image: "/calendar/10.jpg",
    accent: "from-amber-500 to-orange-700",
    stamp: "#b56a2b",
  },
  {
    slug: "listopad",
    number: "11",
    name: "Listopad",
    year: 2027,
    monthIndex: 10,
    image: "/calendar/11.jpg",
    accent: "from-orange-500 to-rose-700",
    stamp: "#a4513f",
  },
  {
    slug: "prosinec",
    number: "12",
    name: "Prosinec",
    year: 2027,
    monthIndex: 11,
    image: "/calendar/12.jpg",
    accent: "from-red-500 to-rose-800",
    stamp: "#ad3e48",
  },
];

export function getMonthBySlug(slug: string): MonthData | undefined {
  return months.find((m) => m.slug === slug.toLowerCase());
}
