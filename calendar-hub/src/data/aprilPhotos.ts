/* =====================================================================
   DUBEN – KONFIGURACE FOTEK PRO SWIPE KVÍZ ("JE Z DUBNA, NEBO NE?")
   =====================================================================
   JAK SEM PŘIDAT SKUTEČNÉ FOTKY:
   1. Nahraj svoje fotky (např. .jpg, .png nebo .webp) do složky:
        calendar-hub/public/games/april/
      (např. `calendar-hub/public/games/april/vylet-duben.jpg`).
   2. Do pole `APRIL_PHOTOS` níže přidej záznam (nebo přepiš ukázkové položky):
      - `src`: cesta začínající `/games/april/...` (např. `"/games/april/vylet-duben.jpg"`)
      - `isApril`:
          • `true`  = fotka JE z dubna (hráčka musí swipnout DOPRAVA →)
          • `false` = fotka NENÍ z dubna (hráčka musí swipnout DOLEVA ←)
      - `caption`: (nepovinné) krátký popisek, který se ukáže na kartičce.
   3. Balíček fotek se při každém spuštění i při každém restartu automaticky zamíchá!
   ===================================================================== */

export interface AprilPhotoItem {
  src: string;
  isApril: boolean;
  caption?: string;
}

export const APRIL_PHOTOS: AprilPhotoItem[] = [
  {
    src: "/games/april/real 1.jpg",
    isApril: true,
    caption: "🤘",
  },
  {
    src: "/games/april/real 2.jpg",
    isApril: true,
    caption: "Hodná holka 🐕‍🦺😌",
  },
  {
    src: "/games/april/real 3.jpg",
    isApril: true,
    caption: "😎",
  },
  {
    src: "/games/april/real 4.jpg",
    isApril: true,
    caption: "🥼",
  },
  {
    src: "/games/april/real 5.jpg",
    isApril: true,
    caption: "💨💨",
  },
  {
    src: "/games/april/real 6.jpg",
    isApril: true,
    caption: "🐌",
  },
  {
    src: "/games/april/real 7.jpg",
    isApril: true,
  },
  {
    src: "/games/april/real 8.jpg",
    isApril: true,
    caption: "❤️",
  },
  {
    src: "/games/april/real 9.jpg",
    isApril: true,
    caption: "Svatbaa! 👰🤵",
  },
  {
    src: "/games/april/real 10.jpg",
    isApril: true,
    caption: "Oči nikdy nelžou 👀",
  },
  {
    src: "/games/april/fake 1.jpg",
    isApril: false,
    caption: "Výlet do Tamdy",
  },
  {
    src: "/games/april/fake 2.jpg",
    isApril: false,
    caption: "Falešnej Orloj",
  },
  {
    src: "/games/april/fake 3.jpg",
    isApril: false,
    caption: "💃",
  },
  {
    src: "/games/april/fake 4.jpg",
    isApril: false,
    caption: "Praha 😝",
  },
  {
    src: "/games/april/fake 5.jpg",
    isApril: false,
    caption: "mhmmmmm 🤤",
  },
  {
    src: "/games/april/fake 6.jpg",
    isApril: false,
  },
  {
    src: "/games/april/fake 7.jpg",
    isApril: false,
    caption: "🍷",
  },
  {
    src: "/games/april/fake 8.jpg",
    isApril: false,
    caption: "🥚",
  },
  {
    src: "/games/april/fake 9.jpg",
    isApril: false,
    caption: "🍃",
  },
  {
    src: "/games/april/fake 10.jpg",
    isApril: false,
    caption: "Michael Jackson 🥹",
  },
];
