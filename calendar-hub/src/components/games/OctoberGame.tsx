"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { MonthData } from "@/data/months";
import { unlockAchievement } from "@/lib/achievements";
import {
  DevSkipButton,
  GameIntroCard,
} from "@/components/games/shared/GameOverlays";

/* =====================================================================
   ŘÍJEN – Věrná rekreace originální hry "Adelka 17th birthday"
   - Po úvodním říjnovém vzkazu běží identický svět, vizuál i progrese:
     • Plynulé vertikální posouvání všech 12 pater pod sebou (levels-wrapper)
     • Pixelová Minecraft srdíčka (plná, půl-srdíčka, prázdná, zelená otrava)
     • 4 stupně praskání bloků (originální SVG pixelové praskliny)
     • 100% funkční synchronní těžba bloků, odemykání dalších pater,
       fronta informačních oken, klikací TNT, Jukebox na povrchu i 5 bossů!
   ===================================================================== */

const ASSET_BASE = "/games/october";

type LevelId =
  | "sky"
  | "dirt"
  | "boss"
  | "stone"
  | "skeleton"
  | "coal"
  | "creeper"
  | "iron"
  | "witch"
  | "diamond"
  | "enderman"
  | "deepslate";

const LEVEL_NAMES: LevelId[] = [
  "sky",
  "dirt",
  "boss",
  "stone",
  "skeleton",
  "coal",
  "creeper",
  "iron",
  "witch",
  "diamond",
  "enderman",
  "deepslate",
];

type MiningLevelId =
  | "dirt"
  | "stone"
  | "coal"
  | "iron"
  | "diamond"
  | "deepslate";

type BossLevelId = "boss" | "skeleton" | "creeper" | "witch" | "enderman";

type ItemId =
  | "bounty"
  | "eiskaffee"
  | "aperol"
  | "disc1"
  | "disc2"
  | "disc3"
  | "extraheart"
  | "fireres"
  | "armor"
  | "ironpick"
  | "diamondpick"
  | "tnt"
  | "enchantbook"
  | "lava";

const LEVEL_MAIN_GIFTS: Record<MiningLevelId, Exclude<ItemId, "lava">> = {
  dirt: "bounty",
  stone: "eiskaffee",
  coal: "aperol",
  iron: "disc1",
  diamond: "disc2",
  deepslate: "disc3",
};

const BLOCK_DURABILITY: Record<MiningLevelId, number> = {
  dirt: 1,
  stone: 2,
  coal: 3,
  iron: 4,
  diamond: 5,
  deepslate: 6,
};

const BLOCK_TEXTURES: Record<MiningLevelId, string> = {
  dirt: `${ASSET_BASE}/dirt.jpg`,
  stone: `${ASSET_BASE}/stone.jpg`,
  coal: `${ASSET_BASE}/coal.jpg`,
  iron: `${ASSET_BASE}/iron.jpg`,
  diamond: `${ASSET_BASE}/diamond.jpg`,
  deepslate: `${ASSET_BASE}/deepslate.jpg`,
};

const GRID_CONFIGS: Record<MiningLevelId, Record<number, ItemId>> = {
  dirt: { 45: "bounty", 85: "extraheart", 23: "lava", 66: "lava" },
  stone: {
    55: "eiskaffee",
    77: "fireres",
    12: "lava",
    74: "lava",
    88: "lava",
  },
  coal: {
    33: "aperol",
    22: "ironpick",
    10: "lava",
    45: "lava",
    91: "lava",
  },
  iron: {
    42: "disc1",
    60: "enchantbook",
    25: "armor",
    11: "lava",
    90: "lava",
    38: "lava",
  },
  diamond: {
    60: "disc2",
    50: "diamondpick",
    5: "lava",
    30: "lava",
    80: "lava",
  },
  deepslate: {
    95: "disc3",
    10: "tnt",
    1: "lava",
    44: "lava",
    89: "lava",
    72: "lava",
  },
};

const ITEM_DICTIONARY: Record<
  Exclude<ItemId, "lava">,
  { title: string; desc: string; img?: string }
> = {
  bounty: {
    title: "Bounty",
    desc: "Mňam! Tvůj oblíbený snack.",
    img: `${ASSET_BASE}/bounty.png`,
  },
  eiskaffee: {
    title: "Eis Kaffee",
    desc: "Hmm, tvoje oblíbená ledová káva",
    img: `${ASSET_BASE}/eiskaffee.png`,
  },
  aperol: {
    title: "Aperol Spritz",
    desc: "Čas na drink!",
    img: `${ASSET_BASE}/aperol.png`,
  },
  disc1: {
    title: "Hudební Disk",
    desc: "BEZ TEBE.",
    img: `${ASSET_BASE}/disc1.png`,
  },
  disc2: {
    title: "Hudební Disk",
    desc: "jsem do tebe blázen.",
    img: `${ASSET_BASE}/disc2.png`,
  },
  disc3: {
    title: "Hudební Disk",
    desc: "look of love.",
    img: `${ASSET_BASE}/disc3.png`,
  },
  extraheart: {
    title: "Srdce Navíc",
    desc: "Zvyšuje tvůj maximální počet životů!",
  },
  fireres: {
    title: "Lektvar Ohnivzdornosti",
    desc: "Na 2 minuty tě láva nezraní!",
    img: `${ASSET_BASE}/fire-resistance.png`,
  },
  armor: {
    title: "Železné Brnění",
    desc: "Láva ti teď ubere jen půl srdíčka!",
    img: `${ASSET_BASE}/armor.png`,
  },
  ironpick: {
    title: "Železný Krumpáč",
    desc: "Těžení je teď mnohem snazší!",
    img: `${ASSET_BASE}/iron-pickaxe.png`,
  },
  diamondpick: {
    title: "Diamantový Krumpáč",
    desc: "Rozbiješ úplně cokoliv na jedno kliknutí!",
    img: `${ASSET_BASE}/diamond-pickaxe.png`,
  },
  tnt: {
    title: "TNT",
    desc: "Nyní můžeš odpálit celý level!",
    img: `${ASSET_BASE}/tnt.png`,
  },
  enchantbook: {
    title: "Kniha Očarování",
    desc: "Tvoje těžení teď ničí i bloky v okolí 1 bloku od kliknutí!",
    img: `${ASSET_BASE}/enchant-book.png`,
  },
};

const SONGS: Record<
  "disc1" | "disc2" | "disc3",
  { title: string; audio: string; cover: string }
> = {
  disc1: {
    title: "BEZ TEBE",
    audio: `${ASSET_BASE}/disc1.wav`,
    cover: `${ASSET_BASE}/disc1.png`,
  },
  disc2: {
    title: "jsem do tebe blázen",
    audio: `${ASSET_BASE}/disc2.wav`,
    cover: `${ASSET_BASE}/disc2.png`,
  },
  disc3: {
    title: "look of love",
    audio: `${ASSET_BASE}/disc3.wav`,
    cover: `${ASSET_BASE}/disc3.png`,
  },
};

// Originální 4 stupně praskání bloků ze style.css
const CRACK_SVGS: Record<number, string> = {
  1: `url('data:image/svg+xml;utf8,<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><path fill="black" d="M0,4h1v1h1v2h1v-1h-1v-1h-1v-1H0 M12,0v1h1v1h1v1h2v-1h-1v-1h-1v-1 M5,16v-1h1v-1h-1v-2h-1v2h-1v2 M16,11h-1v-1h-1v-1h-1v2h1v1h1v1h1"/></svg>')`,
  2: `url('data:image/svg+xml;utf8,<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><path fill="black" d="M0,4h1v1h1v2h1v1h1v1h-1v-1h-1v-2h-1v-1h-1v-1H0 M12,0v1h1v1h1v1h1v1h1v-1h-1v-1h-1v-1h-1v-1 M5,16v-1h1v-1h1v-1h-1v-1h-1v-1h-1v2h1v2h-1v1 M16,11h-1v-1h-1v-1h-1v-1h-1v1h1v1h1v1h1v1h1 M8,8h1v1h-1"/></svg>')`,
  3: `url('data:image/svg+xml;utf8,<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><path fill="black" d="M0,4h1v1h1v2h1v1h1v1h1v-1h-1v-1h-1v-2h-1v-1h-1v-1H0 M12,0v1h1v1h1v1h1v1h1v-1h-1v-1h-1v-1h-1v-1 M5,16v-1h1v-1h1v-1h1v-1h-1v-1h-1v-1h-1v2h1v2h-1v1 M16,11h-1v-1h-1v-1h-1v-1h-1v-1h-1v1h1v1h1v1h1v1h1v1h1 M8,8h1v1h1v1h-1v1h-1v-1h-1v-1h1v-1"/></svg>')`,
  4: `url('data:image/svg+xml;utf8,<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><path fill="black" d="M0,4h1v1h1v2h1v1h1v1h1v1h1v1h-1v-1h-1v-1h-1v-2h-1v-1h-1v-1H0 M12,0v1h1v1h1v1h1v1h1v1h1v-1h-1v-1h-1v-1h-1v-1h-1v-1 M5,16v-1h1v-1h1v-1h1v-1h1v-1h-1v-1h-1v-1h-1v2h1v2h-1v1 M16,11h-1v-1h-1v-1h-1v-1h-1v-1h-1v-1h-1v1h1v1h1v1h1v1h1v1h1v1h1 M8,7h1v1h1v1h1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h1v-1h1v-1 M2,2h1v1h-1 M13,14h1v1h-1"/></svg>')`,
};

const HEART_CLIP_PATH =
  "polygon(0% 20%, 20% 20%, 20% 0%, 40% 0%, 40% 20%, 60% 20%, 60% 0%, 80% 0%, 80% 20%, 100% 20%, 100% 60%, 80% 60%, 80% 80%, 60% 80%, 60% 100%, 40% 100%, 40% 80%, 20% 80%, 20% 60%, 0% 60%)";

const BOSS_LOCK_TEXT: Record<BossLevelId, string> = {
  boss: "Poraz bosse!",
  skeleton: "Poraz kostlivce!",
  creeper: "Poraz Creepera!",
  witch: "Poraz Čarodějnici!",
  enderman: "Poraz Endermana!",
};

interface BlockCell {
  hits: number;
  maxHits: number;
  mined: boolean;
  item?: ItemId;
  tntHidden?: boolean;
}

interface InfoModalEntry {
  title: string;
  desc: string;
  img?: string;
}

function createLevelCells(lvl: MiningLevelId): BlockCell[] {
  const maxHits = BLOCK_DURABILITY[lvl];
  const items = GRID_CONFIGS[lvl];
  return Array.from({ length: 100 }, (_, i) => ({
    hits: 0,
    maxHits,
    mined: false,
    item: items[i],
  }));
}

function buildAllGrids(): Record<MiningLevelId, BlockCell[]> {
  return {
    dirt: createLevelCells("dirt"),
    stone: createLevelCells("stone"),
    coal: createLevelCells("coal"),
    iron: createLevelCells("iron"),
    diamond: createLevelCells("diamond"),
    deepslate: createLevelCells("deepslate"),
  };
}

function isMiningLevel(id: LevelId): id is MiningLevelId {
  return id in GRID_CONFIGS;
}

function isBossLevel(id: LevelId): id is BossLevelId {
  return (
    id === "boss" ||
    id === "skeleton" ||
    id === "creeper" ||
    id === "witch" ||
    id === "enderman"
  );
}

function playSound(file: string, volume = 0.7) {
  if (typeof window === "undefined") return;
  try {
    const sound = new window.Audio(`${ASSET_BASE}/${file}`);
    sound.volume = volume;
    sound.play().catch(() => {});
  } catch {
    // Ignorovat blokované audio
  }
}

function PixelHeartsBar({
  hp,
  maxHp,
  poisoned = false,
  size = 20,
}: {
  hp: number;
  maxHp: number;
  poisoned?: boolean;
  size?: number;
}) {
  const count = Math.ceil(maxHp / 2);
  const fullHearts = Math.floor(Math.max(0, hp) / 2);
  const halfHeart = Math.max(0, hp) % 2 !== 0;

  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {Array.from({ length: count }, (_, i) => {
        const isFull = i < fullHearts;
        const isHalf = !isFull && halfHeart && i === fullHearts;
        const activeFill = poisoned ? "#63c74d" : "#F44336";
        const bg = isFull
          ? activeFill
          : isHalf
            ? `linear-gradient(to right, ${activeFill} 50%, #444 50%)`
            : "#444";

        return (
          <span
            key={i}
            style={{
              width: `${size}px`,
              height: `${size}px`,
              background: bg,
              clipPath: HEART_CLIP_PATH,
              filter:
                isFull || isHalf
                  ? poisoned
                    ? "drop-shadow(2px 2px 0px #0b3306)"
                    : "drop-shadow(2px 2px 0px #3E1310)"
                  : "drop-shadow(2px 2px 0px #000)",
            }}
            className="inline-block shrink-0"
          />
        );
      })}
    </div>
  );
}

// Minecraft šipka nahoru / dolů přesně podle originálního style.css
function McArrowButton({
  dir,
  onClick,
  disabled = false,
}: {
  dir: "up" | "down";
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={dir === "up" ? "O patro výš" : "O patro níž"}
      className="touch-manipulation inline-flex h-10 w-10 items-center justify-center border-2 border-[#373737] bg-[#8b8b8b] text-sm font-bold text-white shadow-[inset_2px_2px_0_#c6c6c6,inset_-2px_-2px_0_#555555] active:bg-[#737373] disabled:opacity-35"
    >
      <span className="drop-shadow-[2px_2px_0_#373737]">
        {dir === "up" ? "▲" : "▼"}
      </span>
    </button>
  );
}

export default function OctoberGame({ month }: { month: MonthData }) {
  const [showOctoberIntro, setShowOctoberIntro] = useState(true);
  const [welcomeModal, setWelcomeModal] = useState<
    "welcome" | "tutorial" | "closed"
  >("welcome");

  // Stav 12 pater (synchronizovaný i přes refs, aby nikdy nevznikla race-condition!)
  const [currentLevel, setCurrentLevel] = useState(0);
  const [unlockedLevelIndex, setUnlockedLevelIndex] = useState(1);
  const unlockedRef = useRef(1);

  const [grids, setGrids] = useState<Record<MiningLevelId, BlockCell[]>>(() =>
    buildAllGrids()
  );
  const gridsRef = useRef<Record<MiningLevelId, BlockCell[]>>(grids);

  // Životy, buffy a inventář
  const [maxHealth, setMaxHealth] = useState(6);
  const maxHealthRef = useRef(6);
  const [health, setHealth] = useState(6);
  const healthRef = useRef(6);

  const [hasArmor, setHasArmor] = useState(false);
  const hasArmorRef = useRef(false);
  const [fireResTime, setFireResTime] = useState(0);
  const fireResRef = useRef(0);
  const [pickaxePower, setPickaxePower] = useState(1);
  const pickaxeRef = useRef(1);
  const [hasEnchant, setHasEnchant] = useState(false);
  const enchantRef = useRef(false);
  const [isPoisoned, setIsPoisoned] = useState(false);

  const [inventory, setInventory] = useState<Exclude<ItemId, "lava">[]>([]);
  const inventoryRef = useRef<Exclude<ItemId, "lava">[]>([]);

  // Modály přesně podle originálního script.js
  const [activeItemModal, setActiveItemModal] = useState<
    Exclude<ItemId, "lava"> | null
  >(null);
  const [activeInfoModal, setActiveInfoModal] =
    useState<InfoModalEntry | null>(null);
  const infoQueueRef = useRef<InfoModalEntry[]>([]);
  const isMainGiftPendingUnlockRef = useRef(false);
  const hasShownFirstUnlockMessageRef = useRef(false);
  const hasEncounteredLavaRef = useRef(false);

  const [hasWon, setHasWon] = useState(false);
  const hasWonRef = useRef(false);
  const [winModalOpen, setWinModalOpen] = useState(false);

  // Jukebox & přehrávání hudebních disků
  const [jukeboxVisible, setJukeboxVisible] = useState(false);
  const [jukeboxOpen, setJukeboxOpen] = useState(false);
  const [selectedJukeboxDisc, setSelectedJukeboxDisc] = useState<
    "disc1" | "disc2" | "disc3" | null
  >(null);
  const [playingDisc, setPlayingDisc] = useState<
    "disc1" | "disc2" | "disc3" | null
  >(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Bossové (Zombie=20, Skeleton=30, Creeper=25, Witch=35, Enderman=40)
  const [bossHp, setBossHp] = useState<Record<BossLevelId, number>>({
    boss: 20,
    skeleton: 30,
    creeper: 25,
    witch: 35,
    enderman: 40,
  });
  const bossHpRef = useRef<Record<BossLevelId, number>>({
    boss: 20,
    skeleton: 30,
    creeper: 25,
    witch: 35,
    enderman: 40,
  });

  const [bossTutorialModal, setBossTutorialModal] =
    useState<BossLevelId | null>(null);
  const shownTutorialsRef = useRef<Set<BossLevelId>>(new Set());

  const [bossFightStarted, setBossFightStarted] = useState(false);
  const [bossTimer, setBossTimer] = useState(3.0);
  const [isBlocking, setIsBlocking] = useState(false);
  const isBlockingRef = useRef(false);
  const [swordAttacking, setSwordAttacking] = useState(false);
  const [bossVisualState, setBossVisualState] = useState<
    "idle" | "attacking" | "hurt" | "charging" | "swelling" | "teleport"
  >("idle");
  const [arrowFlying, setArrowFlying] = useState(false);

  const setHealthSync = useCallback((next: number) => {
    const clamped = Math.max(0, next);
    healthRef.current = clamped;
    setHealth(clamped);
  }, []);

  const showOrQueueInfo = useCallback(
    (
      entry: InfoModalEntry,
      immediate = false,
      itemModalCurrentlyOpen = false
    ) => {
      if (itemModalCurrentlyOpen || !immediate) {
        infoQueueRef.current.push(entry);
        return;
      }
      setActiveInfoModal((cur) => {
        if (cur) {
          infoQueueRef.current.push(entry);
          return cur;
        }
        return entry;
      });
    },
    []
  );

  const popNextInfoModal = useCallback(() => {
    const next = infoQueueRef.current.shift() ?? null;
    setActiveInfoModal(next);
  }, []);

  // Odpočet lektvaru ohnivzdornosti (120 s)
  useEffect(() => {
    if (fireResTime <= 0) {
      fireResRef.current = 0;
      return;
    }
    const timer = setInterval(() => {
      setFireResTime((prev) => {
        const next = Math.max(0, prev - 1);
        fireResRef.current = next;
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [fireResTime]);

  // Otrava od čarodějnice (3 tiky po 1 vteřině)
  useEffect(() => {
    if (!isPoisoned) return;
    let ticks = 0;
    const id = setInterval(() => {
      if (healthRef.current <= 0) {
        setIsPoisoned(false);
        clearInterval(id);
        return;
      }
      setHealthSync(healthRef.current - 1);
      ticks += 1;
      if (ticks >= 3 || healthRef.current <= 0) {
        setIsPoisoned(false);
        clearInterval(id);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [isPoisoned, setHealthSync]);

  // Synchronizace přehrávače disků s playingDisc a úklid audia při odchodu
  useEffect(() => {
    const player = audioRef.current;
    if (!player) return;
    if (!playingDisc) {
      player.pause();
      return;
    }
    const targetSrc = SONGS[playingDisc].audio;
    if (!player.src.endsWith(targetSrc)) {
      player.src = targetSrc;
    }
    player.play().catch(() => {});
  }, [playingDisc]);

  useEffect(() => {
    const player = audioRef.current;
    return () => {
      if (player) {
        player.pause();
      }
    };
  }, []);

  const currentLevelName = LEVEL_NAMES[currentLevel];

  // Přechod na jiné patro + inicializace bosse a jeho tutoriálu
  const goToLevel = (index: number) => {
    if (index < 0 || index >= LEVEL_NAMES.length) return;
    if (index > currentLevel && index > unlockedRef.current) {
      const curName = LEVEL_NAMES[currentLevel];
      showOrQueueInfo(
        {
          title: "Cesta je zablokovaná!",
          desc: isBossLevel(curName)
            ? "Musíš nejdřív porazit bosse v tomto patře, abys mohla jít hlouběji!"
            : "Musíš najít hlavní dárek v tomto levelu, abys mohla jít hlouběji!",
        },
        true
      );
      return;
    }

    setIsBlocking(false);
    isBlockingRef.current = false;
    setBossFightStarted(false);
    setArrowFlying(false);
    setBossVisualState("idle");
    setCurrentLevel(index);

    const targetName = LEVEL_NAMES[index];
    if (isBossLevel(targetName)) {
      const startTimers: Record<BossLevelId, number> = {
        boss: 3.0,
        skeleton: 2.5,
        creeper: 5.0,
        witch: 3.5,
        enderman: 2.5,
      };
      const maxHps: Record<BossLevelId, number> = {
        boss: 20,
        skeleton: 30,
        creeper: 25,
        witch: 35,
        enderman: 40,
      };

      if (bossHpRef.current[targetName] > 0) {
        // Reset bosse při vstupu do arény (přesně jako startBossFight() v originále)
        bossHpRef.current = {
          ...bossHpRef.current,
          [targetName]: maxHps[targetName],
        };
        setBossHp({ ...bossHpRef.current });
        setBossTimer(startTimers[targetName]);

        if (!shownTutorialsRef.current.has(targetName)) {
          shownTutorialsRef.current.add(targetName);
          setBossTutorialModal(targetName);
        }
      }
    }
  };

  const goToLevelRef = useRef(goToLevel);
  useEffect(() => {
    goToLevelRef.current = goToLevel;
  });

  // Podpora šipek nahoru a dolů na klávesnici (stejně jako v originále)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        showOctoberIntro ||
        welcomeModal !== "closed" ||
        activeItemModal ||
        activeInfoModal ||
        bossTutorialModal ||
        jukeboxOpen ||
        winModalOpen ||
        health <= 0
      ) {
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        goToLevelRef.current(currentLevel - 1);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        goToLevelRef.current(currentLevel + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    activeInfoModal,
    activeItemModal,
    bossTutorialModal,
    currentLevel,
    health,
    jukeboxOpen,
    showOctoberIntro,
    welcomeModal,
    winModalOpen,
  ]);

  // Časovač aktivního boss fightu (běží jen po prvním tahu hráčky!)
  useEffect(() => {
    if (
      !isBossLevel(currentLevelName) ||
      !bossFightStarted ||
      bossHp[currentLevelName] <= 0 ||
      health <= 0 ||
      bossTutorialModal
    ) {
      return;
    }

    const bossId = currentLevelName;
    const interval = setInterval(() => {
      setBossTimer((prev) => {
        const next = prev - 0.1;

        if (bossId === "skeleton" && next <= 1.0 && next > 0) {
          setBossVisualState("charging");
        }

        if (next > 0) return next;

        // Odpočet vypršel -> akce bosse
        if (bossId === "boss") {
          setBossVisualState("attacking");
          setTimeout(() => setBossVisualState("idle"), 300);
          if (!isBlockingRef.current) {
            setHealthSync(healthRef.current - 1);
          }
          return 3.0;
        }

        if (bossId === "skeleton") {
          setBossVisualState("attacking");
          setTimeout(() => setBossVisualState("idle"), 300);
          setArrowFlying(true);
          setTimeout(() => {
            setArrowFlying(false);
            if (!isBlockingRef.current && healthRef.current > 0) {
              setHealthSync(healthRef.current - 1);
            }
          }, 600);
          return Math.random() * 2.0 + 2.5;
        }

        if (bossId === "creeper") {
          setBossVisualState("swelling");
          setTimeout(() => setBossVisualState("idle"), 300);
          const dmg = isBlockingRef.current ? 1 : 4;
          setHealthSync(healthRef.current - dmg);
          const healed = Math.min(25, bossHpRef.current.creeper + 4);
          bossHpRef.current = { ...bossHpRef.current, creeper: healed };
          setBossHp({ ...bossHpRef.current });
          return 5.0;
        }

        if (bossId === "witch") {
          if (Math.random() < 0.3) {
            setBossVisualState("swelling");
            setTimeout(() => setBossVisualState("idle"), 300);
            const healed = Math.min(35, bossHpRef.current.witch + 4);
            bossHpRef.current = { ...bossHpRef.current, witch: healed };
            setBossHp({ ...bossHpRef.current });
          } else {
            setBossVisualState("attacking");
            setTimeout(() => setBossVisualState("idle"), 300);
            if (!isBlockingRef.current) {
              setHealthSync(healthRef.current - 1);
              setIsPoisoned(true);
            }
          }
          return 3.5;
        }

        // Enderman
        setBossVisualState("attacking");
        setTimeout(() => setBossVisualState("idle"), 300);
        if (!isBlockingRef.current) {
          setHealthSync(healthRef.current - 1);
        }
        return 2.0;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [
    bossFightStarted,
    bossHp,
    bossTutorialModal,
    currentLevelName,
    health,
    setHealthSync,
  ]);

  /* ----- SYNCHRONNÍ ZPRACOVÁNÍ VYKOPANÉHO PŘEDMĚTU (100% SPOLEHLIVÁ PROGRESE!) ----- */
  const processItem = useCallback(
    (item: Exclude<ItemId, "lava">, levelName: MiningLevelId) => {
      setActiveItemModal(item);

      if (item === "extraheart") {
        const nextMax = maxHealthRef.current + 2;
        maxHealthRef.current = nextMax;
        setMaxHealth(nextMax);
        setHealthSync(nextMax);
      } else if (item === "armor") {
        hasArmorRef.current = true;
        setHasArmor(true);
      } else if (item === "fireres") {
        fireResRef.current = 120;
        setFireResTime(120);
      } else if (item === "ironpick") {
        pickaxeRef.current = 3;
        setPickaxePower(3);
      } else if (item === "diamondpick") {
        pickaxeRef.current = 99;
        setPickaxePower(99);
      } else if (item === "enchantbook") {
        enchantRef.current = true;
        setHasEnchant(true);
      } else if (item !== "tnt") {
        if (!inventoryRef.current.includes(item)) {
          const nextInv = [...inventoryRef.current, item];
          inventoryRef.current = nextInv;
          setInventory(nextInv);

          const discsCount = nextInv.filter((i) => i.startsWith("disc")).length;
          if (item.startsWith("disc") && discsCount === 1) {
            setJukeboxVisible(true);
            showOrQueueInfo(
              {
                title: "Jukebox odemčen!",
                desc: "Našla jsi hudební disk! Vrať se na povrch, kde se objevil Jukebox. Tam si můžeš svou novou písničku přehrát.",
                img: `${ASSET_BASE}/jukebox.png`,
              },
              false,
              true
            );
          }

          if (item === "disc3") {
            unlockAchievement(month.slug);
          }
        }
      }

      // Odemčení dalšího patra po nalezení hlavního dárku v tomto patře!
      if (LEVEL_MAIN_GIFTS[levelName] === item) {
        const levelNum = LEVEL_NAMES.indexOf(levelName);
        if (unlockedRef.current <= levelNum) {
          isMainGiftPendingUnlockRef.current = true;
          unlockedRef.current = levelNum + 1;
          setUnlockedLevelIndex(levelNum + 1);
        }
      }
    },
    [month.slug, setHealthSync, showOrQueueInfo]
  );

  const handleCloseItemModal = () => {
    setActiveItemModal(null);

    if (inventoryRef.current.includes("disc3") && !hasWonRef.current) {
      hasWonRef.current = true;
      setHasWon(true);
      unlockAchievement(month.slug);
      setTimeout(() => setWinModalOpen(true), 250);
      return;
    }

    if (isMainGiftPendingUnlockRef.current) {
      if (!hasShownFirstUnlockMessageRef.current) {
        hasShownFirstUnlockMessageRef.current = true;
        infoQueueRef.current.push({
          title: "Level odemčen!",
          desc: "Super! Našla jsi hlavní dárek a můžeš jít o level níž. Ale pozor, v tomto levelu se mohou skrývat i další užitečné věci pro tvou cestu!",
        });
      }
      isMainGiftPendingUnlockRef.current = false;
    }

    popNextInfoModal();
  };

  /* ----- SYNCHRONNÍ TĚŽBA BLOKŮ A VÝBUCH TNT ----- */
  const applyMining = (
    levelId: MiningLevelId,
    indices: number[],
    power: number,
    isExplosion = false
  ) => {
    const currentCells = gridsRef.current[levelId];
    if (!currentCells) return;

    const nextCells = currentCells.map((c) => ({ ...c }));
    let anyBroke = false;
    let lavaHits = 0;
    const foundItems: Exclude<ItemId, "lava">[] = [];

    for (const idx of indices) {
      const cell = nextCells[idx];
      if (!cell || cell.mined) continue;
      cell.hits += power;
      if (cell.hits >= cell.maxHits) {
        cell.mined = true;
        anyBroke = true;
        if (cell.item === "lava") {
          if (!isExplosion) lavaHits += 1;
        } else if (cell.item && cell.item !== "tnt") {
          foundItems.push(cell.item);
        }
      }
    }

    const updatedGrids = { ...gridsRef.current, [levelId]: nextCells };
    gridsRef.current = updatedGrids;
    setGrids(updatedGrids);

    if (anyBroke && !isExplosion) {
      playSound(levelId === "dirt" ? "dirt.mp3" : "stone.mp3");
    }

    if (lavaHits > 0 && fireResRef.current <= 0 && !isExplosion) {
      const dmg = (hasArmorRef.current ? 1 : 2) * lavaHits;
      const nextHp = Math.max(0, healthRef.current - dmg);
      setHealthSync(nextHp);
      if (nextHp > 0 && !hasEncounteredLavaRef.current) {
        hasEncounteredLavaRef.current = true;
        showOrQueueInfo(
          {
            title: "Au! Láva!",
            desc: "Narazila jsi na lávu a ztratila život. Buď opatrná! Možná existuje způsob, jak se proti ní chránit...",
          },
          true,
          foundItems.length > 0
        );
      }
    }

    for (const item of foundItems) {
      processItem(item, levelId);
    }
  };

  const handleCellClick = (levelId: MiningLevelId, index: number) => {
    const cell = gridsRef.current[levelId][index];
    if (!cell) return;

    // Kliknutí na už vykopané TNT odpálí celé patro!
    if (cell.mined) {
      if (cell.item === "tnt" && !cell.tntHidden) {
        const hiddenTntCells = gridsRef.current[levelId].map((c, i) =>
          i === index ? { ...c, tntHidden: true } : c
        );
        gridsRef.current = { ...gridsRef.current, [levelId]: hiddenTntCells };
        setGrids(gridsRef.current);

        const allIndices = Array.from({ length: 100 }, (_, i) => i);
        applyMining(levelId, allIndices, 999, true);
      }
      return;
    }

    const targets = [index];
    if (enchantRef.current) {
      const row = Math.floor(index / 10);
      const col = index % 10;
      for (let r = -1; r <= 1; r++) {
        for (let c = -1; c <= 1; c++) {
          if (r === 0 && c === 0) continue;
          const nr = row + r;
          const nc = col + c;
          if (nr >= 0 && nr < 10 && nc >= 0 && nc < 10) {
            targets.push(nr * 10 + nc);
          }
        }
      }
    }

    applyMining(levelId, targets, pickaxeRef.current, false);
  };

  /* ----- OVLÁDÁNÍ BOSS FIGHTU (ÚTOK A KRYTÍ ŠTÍTEM) ----- */
  const startBlocking = (bossId: BossLevelId) => {
    if (bossHpRef.current[bossId] <= 0) return;
    if (!bossFightStarted) setBossFightStarted(true);
    isBlockingRef.current = true;
    setIsBlocking(true);
  };

  const stopBlocking = () => {
    isBlockingRef.current = false;
    setIsBlocking(false);
  };

  const attackBoss = (bossId: BossLevelId) => {
    if (isBlockingRef.current || bossHpRef.current[bossId] <= 0) return;
    if (!bossFightStarted) setBossFightStarted(true);

    setSwordAttacking(true);
    setTimeout(() => setSwordAttacking(false), 150);

    // Enderman 35% šance na teleport
    if (bossId === "enderman" && Math.random() < 0.35) {
      setBossVisualState("teleport");
      setTimeout(() => setBossVisualState("idle"), 300);
      return;
    }

    playSound("damage.mp3");
    setBossVisualState("hurt");
    setTimeout(() => setBossVisualState("idle"), 200);

    const nextHp = Math.max(0, bossHpRef.current[bossId] - 1);
    bossHpRef.current = { ...bossHpRef.current, [bossId]: nextHp };
    setBossHp({ ...bossHpRef.current });

    if (nextHp <= 0) {
      setBossFightStarted(false);
      setArrowFlying(false);
      const winConfigs: Record<
        BossLevelId,
        { unlock: number; msg: string }
      > = {
        boss: {
          unlock: 3,
          msg: "Porazila jsi zombíka! Nyní můžeš sestoupit hlouběji.",
        },
        skeleton: {
          unlock: 5,
          msg: "Porazila jsi Skeletona! Odemkl se ti přístup ke coal levelu.",
        },
        creeper: {
          unlock: 7,
          msg: "Porazila jsi Creepera, teď můžeš do dalšího levelu",
        },
        witch: {
          unlock: 9,
          msg: "Čarodějnice poražena! Vstupuješ do diamantového levelu.",
        },
        enderman: {
          unlock: 11,
          msg: "Porazila jsi Endermana, teď můžeš pokračovat dál!",
        },
      };

      const cfg = winConfigs[bossId];
      if (unlockedRef.current < cfg.unlock) {
        unlockedRef.current = cfg.unlock;
        setUnlockedLevelIndex(cfg.unlock);
      }
      showOrQueueInfo({ title: "Vítězství!", desc: cfg.msg }, true);
    }
  };

  const handleRespawn = () => {
    playSound("click.mp3");
    setIsPoisoned(false);
    setHealthSync(maxHealthRef.current);

    if (isMiningLevel(currentLevelName)) {
      const fresh = createLevelCells(currentLevelName);
      gridsRef.current = { ...gridsRef.current, [currentLevelName]: fresh };
      setGrids(gridsRef.current);
    } else if (isBossLevel(currentLevelName)) {
      const maxHps: Record<BossLevelId, number> = {
        boss: 20,
        skeleton: 30,
        creeper: 25,
        witch: 35,
        enderman: 40,
      };
      const startTimers: Record<BossLevelId, number> = {
        boss: 3.0,
        skeleton: 2.5,
        creeper: 5.0,
        witch: 3.5,
        enderman: 2.5,
      };
      bossHpRef.current = {
        ...bossHpRef.current,
        [currentLevelName]: maxHps[currentLevelName],
      };
      setBossHp({ ...bossHpRef.current });
      setBossTimer(startTimers[currentLevelName]);
      setBossFightStarted(false);
      setArrowFlying(false);
    }
  };

  const togglePlaySong = (disc: "disc1" | "disc2" | "disc3") => {
    setSelectedJukeboxDisc(disc);
    setPlayingDisc((cur) => (cur === disc ? null : disc));
  };

  const handleDevSkip = () => {
    if (showOctoberIntro) {
      setShowOctoberIntro(false);
      return;
    }
    if (welcomeModal === "welcome") {
      setWelcomeModal("tutorial");
      return;
    }
    if (welcomeModal === "tutorial") {
      setWelcomeModal("closed");
      return;
    }
    if (healthRef.current <= 0) {
      handleRespawn();
      return;
    }
    if (activeItemModal) {
      handleCloseItemModal();
      return;
    }
    if (activeInfoModal) {
      popNextInfoModal();
      return;
    }
    if (bossTutorialModal) {
      setBossTutorialModal(null);
      return;
    }

    const lvl = LEVEL_NAMES[currentLevel];
    if (lvl === "sky") {
      goToLevel(1);
      return;
    }

    if (isMiningLevel(lvl)) {
      // Vytěžit celé patro, posbírat hlavní dárek i vylepšení a posunout se dál
      const cells = gridsRef.current[lvl].map((c) => ({
        ...c,
        hits: c.maxHits,
        mined: true,
      }));
      gridsRef.current = { ...gridsRef.current, [lvl]: cells };
      setGrids(gridsRef.current);

      const levelItems = Object.values(GRID_CONFIGS[lvl]);
      let nextInv = [...inventoryRef.current];
      for (const item of levelItems) {
        if (item === "lava" || item === "tnt") continue;
        if (item === "extraheart") {
          const nextMax = Math.max(maxHealthRef.current, 8);
          maxHealthRef.current = nextMax;
          setMaxHealth(nextMax);
          setHealthSync(nextMax);
        } else if (item === "armor") {
          hasArmorRef.current = true;
          setHasArmor(true);
        } else if (item === "fireres") {
          fireResRef.current = 120;
          setFireResTime(120);
        } else if (item === "ironpick" && pickaxeRef.current < 3) {
          pickaxeRef.current = 3;
          setPickaxePower(3);
        } else if (item === "diamondpick") {
          pickaxeRef.current = 99;
          setPickaxePower(99);
        } else if (item === "enchantbook") {
          enchantRef.current = true;
          setHasEnchant(true);
        } else if (!nextInv.includes(item)) {
          nextInv = [...nextInv, item];
          if (item.startsWith("disc")) {
            setJukeboxVisible(true);
          }
        }
      }
      inventoryRef.current = nextInv;
      setInventory(nextInv);

      const nextUnlock = Math.min(LEVEL_NAMES.length - 1, currentLevel + 1);
      if (unlockedRef.current < nextUnlock) {
        unlockedRef.current = nextUnlock;
        setUnlockedLevelIndex(nextUnlock);
      }

      if (lvl === "deepslate") {
        hasWonRef.current = true;
        setHasWon(true);
        unlockAchievement(month.slug);
        setWinModalOpen(true);
      } else {
        goToLevel(currentLevel + 1);
      }
      return;
    }

    if (isBossLevel(lvl)) {
      bossHpRef.current = { ...bossHpRef.current, [lvl]: 0 };
      setBossHp({ ...bossHpRef.current });
      setBossFightStarted(false);
      setArrowFlying(false);
      setIsBlocking(false);
      isBlockingRef.current = false;

      const nextUnlock = Math.min(LEVEL_NAMES.length - 1, currentLevel + 1);
      if (unlockedRef.current < nextUnlock) {
        unlockedRef.current = nextUnlock;
        setUnlockedLevelIndex(nextUnlock);
      }
      goToLevel(currentLevel + 1);
    }
  };

  // Aktuální úkol vpravo/nahoře
  const objectiveInfo = (() => {
    if (currentLevel === 0) return null;
    if (currentLevelName === "boss")
      return { text: "Zabij zombíka", done: bossHp.boss <= 0 };
    if (currentLevelName === "skeleton")
      return { text: "Zabij kostlivce", done: bossHp.skeleton <= 0 };
    if (currentLevelName === "creeper")
      return { text: "Zabij Creepera", done: bossHp.creeper <= 0 };
    if (currentLevelName === "witch")
      return { text: "Zabij čarodějnici", done: bossHp.witch <= 0 };
    if (currentLevelName === "enderman")
      return { text: "Zabij Endermana", done: bossHp.enderman <= 0 };
    if (isMiningLevel(currentLevelName)) {
      return {
        text: "Najít hlavní dárek",
        done: inventory.includes(LEVEL_MAIN_GIFTS[currentLevelName]),
      };
    }
    return null;
  })();

  const foundDiscs = (["disc1", "disc2", "disc3"] as const).filter((d) =>
    inventory.includes(d)
  );

  const mcBtnClass =
    "touch-manipulation inline-block border-t-[3px] border-l-[3px] border-r-[3px] border-b-[3px] border-t-white border-l-white border-r-[#555555] border-b-[#555555] bg-[#c6c6c6] px-3.5 py-2 font-bold text-[#373737] shadow-[0_0_0_2px_#000000] [text-shadow:1px_1px_0_#fff] active:bg-[#b0b0b0] active:border-t-[#555555] active:border-l-[#555555] active:border-r-white active:border-b-white";

  const isModalOverlayOpen =
    showOctoberIntro ||
    welcomeModal !== "closed" ||
    Boolean(activeItemModal) ||
    Boolean(activeInfoModal) ||
    Boolean(bossTutorialModal) ||
    jukeboxOpen ||
    health <= 0;

  const activeBossForControls =
    isBossLevel(currentLevelName) && bossHp[currentLevelName] > 0
      ? currentLevelName
      : null;

  return (
    <main className="fixed inset-0 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#111111] select-none">
      <audio
        ref={audioRef}
        onEnded={() => setPlayingDisc(null)}
        className="hidden"
      />

      {isModalOverlayOpen && (
        <DevSkipButton
          onSkip={handleDevSkip}
          hidden={winModalOpen}
          className="font-pixel-title touch-manipulation pointer-events-auto fixed top-[calc(env(safe-area-inset-top)+0.6rem)] right-3 z-[60] border-2 border-[#211109] bg-[#ffd86b]/95 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#24130b] shadow-[2px_2px_0_#140a05] active:translate-x-[1px] active:translate-y-[1px]"
        />
      )}

      {/* 0) ÚVODNÍ ŘÍJNOVÝ VZKAZ PŘED SPUŠTĚNÍM PŘEKVAPENÍ */}
      {showOctoberIntro && (
        <div className="wood-desk-bg absolute inset-0 z-50 flex justify-center">
          <div className="relative h-full w-full max-w-[480px]">
            <GameIntroCard
              month={month}
              title="Říjnové překvapení 🎁⛏️"
              introText={
                <p className="font-medium">
                  V říjnu se toho moc zajímavýho nestalo, tak mám pro tebe
                  překvapení – hru, kterou bys asi nečekala...
                </p>
              }
              bullets={[
                "🎂 Připomeneš si svůj narozeninový Minecraft svět se všemi dárečky i písničkami!",
                "🎮 A jelikož jsi do teď měla hru přístupnou jen na počítači, tak teď si ji budeš moct zahrát odkudkoliv a kdykoliv na mobilu!",
                "⛏️ Vysvětlivky jsou již implementované v samotné hře",
              ]}
              startLabel="Jdeme kopat!"
              onStart={() => setShowOctoberIntro(false)}
            />
          </div>
        </div>
      )}

      {/* HORNÍ NEPŘEKRÝVAJÍCÍ SE HUD BLOK (ŘÁDKY 1, 2, 3 V PEVNÉM FLEX SLOUPEČKU) */}
      <header className="z-30 w-full shrink-0 border-b-2 border-black bg-[#1c1919] px-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <div className="mx-auto flex max-w-[680px] flex-col gap-1.5">
          {/* Řádek 1: Zpět (←), srdíčka hráčky, Level: ... */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                href={`/${month.slug}/`}
                onClick={() => setPlayingDisc(null)}
                aria-label="Zpět ke kalendáři"
                className={`${mcBtnClass} shrink-0 px-2.5 py-1 text-xs`}
              >
                ←
              </Link>
              <PixelHeartsBar
                hp={health}
                maxHp={maxHealth}
                poisoned={isPoisoned}
                size={17}
              />
            </div>

            <div className="shrink-0 border-t-[3px] border-r-[3px] border-b-[3px] border-l-[3px] border-t-white border-r-[#555555] border-b-[#555555] border-l-white bg-[#c6c6c6] px-2.5 py-1 text-xs font-bold text-[#373737] shadow-[0_0_0_2px_#000] [text-shadow:1px_1px_0_#fff]">
              Level: {currentLevelName}
            </div>
          </div>

          {/* Řádek 2: Krumpáč & aktivní buffy + 6-slotový Minecraft inventář */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
              {pickaxePower > 1 && (
                <div className="border-2 border-[#555] bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  Krumpáč: {pickaxePower >= 99 ? "Diamantový" : "Železný"}
                </div>
              )}
              {fireResTime > 0 && (
                <div className="border-2 border-[#555] bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  Odolnost proti ohni: 0{Math.floor(fireResTime / 60)}:
                  {String(fireResTime % 60).padStart(2, "0")}
                </div>
              )}
              {hasArmor && (
                <div className="border-2 border-[#555] bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  Brnění aktivní
                </div>
              )}
              {hasEnchant && (
                <div className="border-2 border-[#555] bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  Oblastní těžení
                </div>
              )}
            </div>

            {/* Minecraft 6-slotový inventář */}
            <div className="ml-auto flex shrink-0 gap-1 border-t-[3px] border-r-[3px] border-b-[3px] border-l-[3px] border-t-white border-r-[#555555] border-b-[#555555] border-l-white bg-[#c6c6c6] p-1 shadow-[0_0_0_2px_#000]">
              {(
                [
                  "bounty",
                  "eiskaffee",
                  "aperol",
                  "disc1",
                  "disc2",
                  "disc3",
                ] as const
              ).map((slot) => {
                const has = inventory.includes(slot);
                return (
                  <div
                    key={slot}
                    className="flex h-7 w-7 items-center justify-center border-t-[2px] border-r-[2px] border-b-[2px] border-l-[2px] border-t-[#373737] border-r-white border-b-white border-l-[#373737] bg-[#8b8b8b] sm:h-8 sm:w-8"
                  >
                    {has && ITEM_DICTIONARY[slot].img && (
                      <img
                        src={ITEM_DICTIONARY[slot].img}
                        alt={ITEM_DICTIONARY[slot].title}
                        className="h-5 w-5 object-contain sm:h-6 sm:w-6"
                        style={{ imageRendering: "pixelated" }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Řádek 3: Úkol aktuálního patra s originálním checkboxem (+ DEV skip v případě aktivního DEV módu) */}
          {(objectiveInfo || !isModalOverlayOpen) && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {objectiveInfo && (
                <div className="flex items-center gap-2 border-t-[3px] border-r-[3px] border-b-[3px] border-l-[3px] border-t-white border-r-[#555555] border-b-[#555555] border-l-white bg-[#cccccc] px-3 py-1 text-xs font-bold text-[#222] shadow-[0_0_0_2px_#000]">
                  <div className="flex h-4 w-4 items-center justify-center border-t-2 border-r-2 border-b-2 border-l-2 border-t-[#373737] border-r-white border-b-white border-l-[#373737] bg-[#8b8b8b]">
                    {objectiveInfo.done && (
                      <span className="text-xs leading-none font-black text-[#55FF55] drop-shadow-[1px_1px_0_#146914]">
                        ✓
                      </span>
                    )}
                  </div>
                  <span>{objectiveInfo.text}</span>
                </div>
              )}

              {!isModalOverlayOpen && (
                <DevSkipButton
                  onSkip={handleDevSkip}
                  hidden={winModalOpen}
                  className="font-pixel-title touch-manipulation border-2 border-[#211109] bg-[#ffd86b] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#24130b] shadow-[2px_2px_0_#000] active:translate-x-[1px] active:translate-y-[1px]"
                />
              )}
            </div>
          )}
        </div>
      </header>

      {/* STŘEDNÍ HERNÍ PROSTOR (12 PATER S PLYNULÝM VERTIKÁLNÍM POSUVEM BEZ KOLIZE S HORNÍM HUDEM A SPODNÍ LIŠTOU) */}
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <div
          style={{
            transform: `translate3d(0, -${currentLevel * 100}%, 0)`,
            transition: "transform 0.8s cubic-bezier(0.4, 0, 0.2, 1)",
          }}
          className="h-full w-full"
        >
          {LEVEL_NAMES.map((lvlName, lvlIdx) => {
            const nextLevelUnlocked = unlockedLevelIndex > lvlIdx;

            /* --- PATRO 0: SKY (POVRCH S MRAKY, TRÁVOU A JUKEBOXEM) --- */
            if (lvlName === "sky") {
              return (
                <section
                  key="sky"
                  className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#87CEEB]"
                >
                  {/* Mraky */}
                  <div className="pointer-events-none absolute top-[12%] left-[8%] h-8 w-28 bg-white/90 shadow-[4px_4px_0_rgba(0,0,0,0.1)]" />
                  <div className="pointer-events-none absolute top-[26%] right-[10%] h-10 w-40 bg-white/90 shadow-[4px_4px_0_rgba(0,0,0,0.1)]" />
                  <div className="pointer-events-none absolute top-[8%] right-[35%] h-6 w-20 bg-white/90 shadow-[4px_4px_0_rgba(0,0,0,0.1)]" />

                  {/* Jukebox na zemi (zobrazí se po 1. hudebním disku) */}
                  {jukeboxVisible && (
                    <button
                      type="button"
                      onClick={() => {
                        playSound("click.mp3");
                        setJukeboxOpen(true);
                      }}
                      aria-label="Otevřít Jukebox"
                      className="touch-manipulation absolute bottom-[18%] left-[10%] z-20 flex flex-col items-center"
                    >
                      <span className="mb-1 border-2 border-black bg-[#2b2b2b] px-2 py-0.5 text-[11px] font-bold text-[#55FF55]">
                        🎵 Jukebox
                      </span>
                      <img
                        src={`${ASSET_BASE}/jukebox.png`}
                        alt="Jukebox"
                        className="h-16 w-16 object-contain sm:h-20 sm:w-20"
                        style={{ imageRendering: "pixelated" }}
                      />
                    </button>
                  )}

                  {/* Výzva "jdi pod zem" uprostřed nad trávou */}
                  <div className="absolute bottom-[20%] z-20 flex flex-col items-center text-white drop-shadow-[2px_2px_0_#000]">
                    <button
                      type="button"
                      onClick={() => {
                        playSound("click.mp3");
                        goToLevel(1);
                      }}
                      className={`${mcBtnClass} text-xs`}
                    >
                      ▼ jdi pod zem
                    </button>
                  </div>

                  {/* Minecraft tráva */}
                  <div
                    className="absolute inset-x-0 bottom-0 h-[17%] border-t-4 border-[#5E8A3F]"
                    style={{
                      backgroundImage: `url('${ASSET_BASE}/grass.jpg')`,
                      backgroundSize: "auto 100%",
                      backgroundRepeat: "repeat-x",
                      imageRendering: "pixelated",
                    }}
                  />
                </section>
              );
            }

            /* --- TĚŽEBNÍ PATRA (10×10 MŘÍŽKA BLOKŮ) --- */
            if (isMiningLevel(lvlName)) {
              return (
                <section
                  key={lvlName}
                  className="relative flex h-full w-full flex-col items-center justify-between bg-[#111111] px-3 pt-2 pb-1"
                >
                  <div className="my-auto flex w-full items-center justify-center">
                    <div className="grid aspect-square w-full max-w-[min(88vw,48dvh)] grid-cols-10 grid-rows-10 gap-[2px]">
                      {grids[lvlName].map((cell, cellIdx) => {
                        const damageStage =
                          !cell.mined && cell.hits > 0
                            ? Math.min(
                                4,
                                Math.ceil((cell.hits / cell.maxHits) * 4)
                              )
                            : 0;

                        return (
                          <button
                            key={cellIdx}
                            type="button"
                            onClick={() => handleCellClick(lvlName, cellIdx)}
                            aria-label={`Blok ${cellIdx + 1}`}
                            style={
                              !cell.mined
                                ? {
                                    backgroundImage: `url('${BLOCK_TEXTURES[lvlName]}')`,
                                    backgroundSize: "cover",
                                    backgroundPosition: "center",
                                    imageRendering: "pixelated",
                                  }
                                : undefined
                            }
                            className={`touch-manipulation relative h-full w-full transition-transform duration-75 active:scale-95 ${
                              cell.mined ? "bg-transparent" : ""
                            }`}
                          >
                            {/* Originální SVG pixelové praskliny při těžení */}
                            {damageStage > 0 && (
                              <span
                                aria-hidden="true"
                                style={{
                                  backgroundImage: CRACK_SVGS[damageStage],
                                  backgroundSize: "100% 100%",
                                  imageRendering: "pixelated",
                                  opacity:
                                    damageStage === 1
                                      ? 0.6
                                      : damageStage === 2
                                        ? 0.75
                                        : damageStage === 3
                                          ? 0.85
                                          : 0.95,
                                  backgroundColor:
                                    damageStage === 3
                                      ? "rgba(0,0,0,0.2)"
                                      : damageStage === 4
                                        ? "rgba(0,0,0,0.5)"
                                        : "transparent",
                                }}
                                className="pointer-events-none absolute inset-0"
                              />
                            )}

                            {/* Vykopaný předmět uvnitř bloku */}
                            {cell.mined && cell.item && !cell.tntHidden && (
                              <span className="absolute top-[18%] left-[18%] flex h-[64%] w-[64%] items-center justify-center">
                                {cell.item === "lava" ? (
                                  <span className="h-full w-full animate-pulse bg-[#ff8c00] shadow-[0_0_12px_#ff4500]" />
                                ) : cell.item === "extraheart" ? (
                                  <span
                                    style={{
                                      width: "100%",
                                      height: "100%",
                                      background: "#F44336",
                                      clipPath: HEART_CLIP_PATH,
                                    }}
                                    className="block"
                                  />
                                ) : (
                                  ITEM_DICTIONARY[cell.item].img && (
                                    <img
                                      src={ITEM_DICTIONARY[cell.item].img}
                                      alt={ITEM_DICTIONARY[cell.item].title}
                                      className={`h-full w-full object-contain ${
                                        cell.item === "tnt"
                                          ? "animate-bounce"
                                          : ""
                                      }`}
                                      style={{ imageRendering: "pixelated" }}
                                    />
                                  )
                                )}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Stavový řádek uzamčení dalšího patra (nikdy nepřekrytý tlačítky) */}
                  <div
                    className={`w-full shrink-0 py-1 text-center text-white transition-opacity duration-300 ${
                      nextLevelUnlocked ? "opacity-0" : "opacity-100"
                    }`}
                  >
                    <span className="text-xs font-bold drop-shadow-[2px_2px_0_#000]">
                      🔒 další level uzamčen
                    </span>
                  </div>
                </section>
              );
            }

            /* --- BOSS ARÉNY (ZOMBIE, SKELETON, CREEPER, WITCH, ENDERMAN) --- */
            if (isBossLevel(lvlName)) {
              const hp = bossHp[lvlName];
              const maxB =
                lvlName === "boss"
                  ? 20
                  : lvlName === "skeleton"
                    ? 30
                    : lvlName === "creeper"
                      ? 25
                      : lvlName === "witch"
                        ? 35
                        : 40;
              const spriteMap: Record<BossLevelId, string> = {
                boss: `${ASSET_BASE}/zombie.png`,
                skeleton: `${ASSET_BASE}/skeleton.png`,
                creeper: `${ASSET_BASE}/creeper.png`,
                witch: `${ASSET_BASE}/witch.png`,
                enderman: `${ASSET_BASE}/enderman.png`,
              };
              const isCurrent = lvlIdx === currentLevel;
              const timerLabel =
                lvlName === "creeper"
                  ? "Výbuch za"
                  : lvlName === "skeleton"
                    ? "Další šíp"
                    : lvlName === "witch"
                      ? "Útok/Léčba za"
                      : "Útok za";

              return (
                <section
                  key={lvlName}
                  className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden bg-[#3a2f2f] pt-2.5 pb-1"
                >
                  {hp > 0 ? (
                    <>
                      {/* Řádek 4 & Řádek 5: Odpočet útoku bosse + 100% viditelná řada srdíček bosse */}
                      <div className="z-10 flex w-full shrink-0 flex-col items-center gap-1.5 px-3">
                        <div
                          className={`text-base leading-tight font-bold drop-shadow-[2px_2px_0_#000] sm:text-lg ${
                            isCurrent && bossTimer <= 1.0
                              ? "text-[#ff4444]"
                              : lvlName === "creeper"
                                ? "text-[#55FF55]"
                                : "text-white"
                          }`}
                        >
                          {timerLabel}:{" "}
                          <span>
                            {isCurrent
                              ? Math.max(0, bossTimer).toFixed(1)
                              : "3.0"}
                          </span>
                          s
                        </div>
                        <div className="w-full max-w-[400px]">
                          <PixelHeartsBar hp={hp} maxHp={maxB} size={15} />
                        </div>
                      </div>

                      {/* Střed: Sprite bosse + letící šíp kostlivce */}
                      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center py-1">
                        <img
                          src={spriteMap[lvlName]}
                          alt={lvlName}
                          style={{ imageRendering: "pixelated" }}
                          className={`max-h-[24dvh] w-auto object-contain transition-all duration-200 sm:max-h-[28dvh] ${
                            isCurrent && bossVisualState === "attacking"
                              ? "scale-125 drop-shadow-[0_0_15px_#ff4444]"
                              : isCurrent && bossVisualState === "hurt"
                                ? "brightness-50 hue-rotate-[-50deg] saturate-[5] sepia"
                                : isCurrent && bossVisualState === "charging"
                                  ? "animate-pulse drop-shadow-[0_0_10px_#fff]"
                                  : isCurrent && bossVisualState === "swelling"
                                    ? "scale-125 brightness-150 drop-shadow-[0_0_20px_#fff]"
                                    : isCurrent &&
                                        bossVisualState === "teleport"
                                      ? "translate-x-12 scale-75 opacity-0"
                                      : ""
                          }`}
                        />

                        {/* Letící šíp Skeletona */}
                        {lvlName === "skeleton" && isCurrent && (
                          <img
                            src={`${ASSET_BASE}/arrow.png`}
                            alt=""
                            style={{
                              imageRendering: "pixelated",
                              transition: arrowFlying
                                ? "transform 0.6s cubic-bezier(0.4, 0, 1, 1), opacity 0.15s"
                                : "none",
                              opacity: arrowFlying ? 1 : 0,
                              transform: arrowFlying
                                ? "scale(1.5) translateY(45px) rotate(135deg)"
                                : "scale(0.2) translateY(-110px) rotate(135deg)",
                            }}
                            className="pointer-events-none absolute z-20 w-14"
                          />
                        )}
                      </div>

                      {/* Oddělené zbraně hráčky: dřevěný štít čistě vlevo, diamantový meč čistě vpravo */}
                      <div className="pointer-events-none relative z-10 mx-auto flex h-[13dvh] max-h-[96px] w-full max-w-[430px] shrink-0 items-end justify-between px-4">
                        <img
                          src={`${ASSET_BASE}/shield.png`}
                          alt=""
                          style={{ imageRendering: "pixelated" }}
                          className={`h-full max-w-[33%] origin-bottom-left object-contain object-left-bottom transition-transform duration-200 ${
                            isCurrent && isBlocking
                              ? "translate-x-4 -translate-y-1 scale-110 rotate-6"
                              : ""
                          }`}
                        />
                        <img
                          src={`${ASSET_BASE}/sword.png`}
                          alt=""
                          style={{ imageRendering: "pixelated" }}
                          className={`h-full max-w-[35%] origin-bottom-right object-contain object-right-bottom transition-transform duration-150 ${
                            isCurrent && swordAttacking
                              ? "-translate-x-3 -translate-y-4 -rotate-45"
                              : ""
                          }`}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="my-auto border-4 border-black bg-[#c6c6c6] p-5 text-center text-[#242424] shadow-[inset_4px_4px_0_#fff,inset_-4px_-4px_0_#555]">
                      <p className="text-base font-bold text-[#146914]">
                        ✓ Boss poražen!
                      </p>
                      <p className="mt-1 text-xs">
                        Můžeš pokračovat šipkou dolů ▼
                      </p>
                    </div>
                  )}

                  {/* Stavový text uzamčení arény čistě nad spodním ovládacím panelem */}
                  <div
                    className={`w-full shrink-0 bg-black/45 py-1 text-center text-white transition-opacity duration-300 ${
                      nextLevelUnlocked ? "opacity-0" : "opacity-100"
                    }`}
                  >
                    <span className="text-xs font-bold drop-shadow-[2px_2px_0_#000]">
                      🔒 {BOSS_LOCK_TEXT[lvlName]}
                    </span>
                  </div>
                </section>
              );
            }

            return null;
          })}
        </div>
      </div>

      {/* VYHRAZENÝ SPODNÍ OVLÁDACÍ PANEL (KRÝT SE, ÚTOK A ŠIPKY ▲ / ▼ BEZ PŘEKRYVU TEXTŮ A ZBRANÍ) */}
      <footer className="z-30 w-full shrink-0 border-t-2 border-black bg-[#1c1919] px-3 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-[480px] items-center justify-between gap-2.5">
          {activeBossForControls ? (
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  startBlocking(activeBossForControls);
                }}
                onPointerUp={stopBlocking}
                onPointerCancel={stopBlocking}
                className={`${mcBtnClass} flex-1 min-h-[44px] px-2 py-2 text-center text-xs sm:text-sm ${
                  isBlocking ? "!bg-[#9e9e9e]" : ""
                }`}
              >
                Krýt se
              </button>
              <button
                type="button"
                disabled={isBlocking}
                onClick={() => attackBoss(activeBossForControls)}
                className={`${mcBtnClass} flex-1 min-h-[44px] px-2 py-2 text-center text-xs sm:text-sm disabled:opacity-50`}
              >
                Útok
              </button>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 items-center">
              {hasWon && !winModalOpen && (
                <button
                  type="button"
                  onClick={() => setWinModalOpen(true)}
                  className={`${mcBtnClass} text-xs`}
                >
                  🎁 Otevřít dárky
                </button>
              )}
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            <McArrowButton
              dir="up"
              disabled={currentLevel === 0}
              onClick={() => {
                playSound("click.mp3");
                goToLevel(currentLevel - 1);
              }}
            />
            <McArrowButton
              dir="down"
              disabled={currentLevel >= LEVEL_NAMES.length - 1}
              onClick={() => {
                playSound("click.mp3");
                goToLevel(currentLevel + 1);
              }}
            />
          </div>
        </div>
      </footer>

      {/* ================= MODÁLNÍ OKNA PŘESNĚ PODLE ORIGINÁLU ================= */}

      {/* 1) Uvítací okno "Ahoj Láskoo!" */}
      {!showOctoberIntro && welcomeModal === "welcome" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm border-4 border-black bg-[#c6c6c6] p-5 text-center text-[#222] shadow-[inset_4px_4px_0_#fff,inset_-4px_-4px_0_#555]">
            <img
              src={`${ASSET_BASE}/gift.webp`}
              alt="Dárek"
              className="mx-auto mb-4 w-28 object-contain"
              style={{ imageRendering: "pixelated" }}
            />
            <h2 className="text-xl font-bold">Ahoj Láskoo!</h2>
            <p className="mt-2 text-xs leading-relaxed">
              Vítej v tvém narozeninovém Minecraft světě.
              <br />
              Tvým úkolem je si vykopat své dárečky,
              <br />
              které se ukrývají hluboko pod zemí.
              <br />
              Ale nebude to tak jednoduché!
              <br />
              Čekají tě i překážky, takže buď opatrná
            </p>
            <button
              type="button"
              onClick={() => {
                playSound("click.mp3");
                setWelcomeModal("tutorial");
              }}
              className={`${mcBtnClass} mt-5 text-sm`}
            >
              Začít hrát
            </button>
          </div>
        </div>
      )}

      {/* 2) Jak hrát? */}
      {!showOctoberIntro && welcomeModal === "tutorial" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md border-4 border-black bg-[#c6c6c6] p-5 text-left text-[#222] shadow-[inset_4px_4px_0_#fff,inset_-4px_-4px_0_#555]">
            <h2 className="mb-4 text-center text-lg font-bold">Jak hrát?</h2>

            <div className="mb-3.5 flex items-center gap-3.5 text-xs">
              <img
                src={`${ASSET_BASE}/dirt.jpg`}
                alt=""
                className="h-12 w-12 shrink-0 border-2 border-[#373737]"
                style={{ imageRendering: "pixelated" }}
              />
              <div>
                <p className="font-bold">1. Těžení bloků</p>
                <p>
                  Klikej na bloky a vykopej si cestu dolů. V blocích se mohou
                  skrývat dárečky a jiné užitečné věci!
                </p>
              </div>
            </div>

            <div className="mb-3.5 flex items-center gap-3.5 text-xs">
              <img
                src={`${ASSET_BASE}/gift.webp`}
                alt=""
                className="h-12 w-12 shrink-0 border-2 border-[#373737] object-contain"
                style={{ imageRendering: "pixelated" }}
              />
              <div>
                <p className="font-bold">2. Postup do dalšího levelu</p>
                <p>
                  V každém levelu najdi <b>hlavní dárek</b>, abys odemkla další,
                  hlubší patro.
                </p>
              </div>
            </div>

            <div className="mb-4 flex items-center gap-3.5 text-xs">
              <div className="flex shrink-0 gap-1">
                <span className="inline-flex h-8 w-8 items-center justify-center border-2 border-[#373737] bg-[#8b8b8b] text-white">
                  ▲
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center border-2 border-[#373737] bg-[#8b8b8b] text-white">
                  ▼
                </span>
              </div>
              <p>
                Mezi odemčenými levely se pohybuj pomocí{" "}
                <b>šipek nahoru a dolů</b>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                playSound("click.mp3");
                setWelcomeModal("closed");
              }}
              className={`${mcBtnClass} w-full text-sm`}
            >
              Rozumím
            </button>
          </div>
        </div>
      )}

      {/* 3) Modál vykopaného předmětu */}
      {activeItemModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-xs border-4 border-black bg-[#c6c6c6] p-5 text-center text-[#222] shadow-[inset_4px_4px_0_#fff,inset_-4px_-4px_0_#555]">
            {activeItemModal === "extraheart" ? (
              <div
                style={{
                  width: "56px",
                  height: "56px",
                  background: "#F44336",
                  clipPath: HEART_CLIP_PATH,
                }}
                className="mx-auto mb-3"
              />
            ) : (
              ITEM_DICTIONARY[activeItemModal].img && (
                <img
                  src={ITEM_DICTIONARY[activeItemModal].img}
                  alt={ITEM_DICTIONARY[activeItemModal].title}
                  className="mx-auto mb-3 h-20 w-20 object-contain"
                  style={{ imageRendering: "pixelated" }}
                />
              )
            )}
            <h2 className="text-lg font-bold">
              {ITEM_DICTIONARY[activeItemModal].title}
            </h2>
            <p className="mt-1.5 text-xs">
              {ITEM_DICTIONARY[activeItemModal].desc}
            </p>
            <button
              type="button"
              onClick={() => {
                playSound("click.mp3");
                handleCloseItemModal();
              }}
              className={`${mcBtnClass} mt-4 w-full text-sm`}
            >
              Super!
            </button>
          </div>
        </div>
      )}

      {/* 4) Informační modál (Level odemčen / Láva / Vítězství / Jukebox) */}
      {!activeItemModal && activeInfoModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-xs border-4 border-black bg-[#c6c6c6] p-5 text-center text-[#222] shadow-[inset_4px_4px_0_#fff,inset_-4px_-4px_0_#555]">
            {activeInfoModal.img && (
              <img
                src={activeInfoModal.img}
                alt=""
                className="mx-auto mb-3 h-20 w-20 object-contain"
                style={{ imageRendering: "pixelated" }}
              />
            )}
            <h2 className="text-lg font-bold">{activeInfoModal.title}</h2>
            <p className="mt-2 text-xs leading-relaxed">
              {activeInfoModal.desc}
            </p>
            <button
              type="button"
              onClick={() => {
                playSound("click.mp3");
                popNextInfoModal();
              }}
              className={`${mcBtnClass} mt-4 w-full text-sm`}
            >
              Rozumím!
            </button>
          </div>
        </div>
      )}

      {/* 5) Tutoriálová okna všech 5 bossů */}
      {bossTutorialModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm border-4 border-black bg-[#c6c6c6] p-5 text-center text-[#222] shadow-[inset_4px_4px_0_#fff,inset_-4px_-4px_0_#555]">
            {bossTutorialModal === "boss" && (
              <>
                <h2 className="text-lg font-bold">Boss Fight!</h2>
                <div className="my-4 flex items-center justify-center gap-4">
                  <div className="text-center text-xs">
                    <img
                      src={`${ASSET_BASE}/sword.png`}
                      alt=""
                      className="mx-auto h-12 w-12 -rotate-45 object-contain"
                      style={{ imageRendering: "pixelated" }}
                    />
                    <p>
                      <b>Útok</b>
                      <br />
                      Klikej!
                    </p>
                  </div>
                  <img
                    src={`${ASSET_BASE}/zombie.png`}
                    alt=""
                    className="h-24 object-contain"
                    style={{ imageRendering: "pixelated" }}
                  />
                  <div className="text-center text-xs">
                    <img
                      src={`${ASSET_BASE}/shield.png`}
                      alt=""
                      className="mx-auto h-12 w-12 object-contain"
                      style={{ imageRendering: "pixelated" }}
                    />
                    <p>
                      <b>Krytí</b>
                      <br />
                      Drž!
                    </p>
                  </div>
                </div>
                <p className="text-xs">
                  Odpočet útoku zombíka začne,
                  <br />
                  až když uděláš první tah.
                </p>
              </>
            )}

            {bossTutorialModal === "skeleton" && (
              <>
                <h2 className="text-lg font-bold">Skeleton Boss!</h2>
                <img
                  src={`${ASSET_BASE}/skeleton.png`}
                  alt=""
                  className="mx-auto my-3 h-24 object-contain"
                  style={{ imageRendering: "pixelated" }}
                />
                <p className="text-xs leading-relaxed">
                  Tenhle boss je těžší! <b>Kostlivec střílí šípy.</b>
                  <br />
                  Nezraní tě ihned po odpočtu, ale vystřelí šíp, který k tobě
                  chvíli poletí.{" "}
                  <b>
                    Štít musíš aktivovat přesně ve chvíli, kdy tě šíp zasahuje!
                  </b>
                </p>
              </>
            )}

            {bossTutorialModal === "creeper" && (
              <>
                <h2 className="text-lg font-bold">Creeper Boss!</h2>
                <img
                  src={`${ASSET_BASE}/creeper.png`}
                  alt=""
                  className="mx-auto my-3 h-24 object-contain"
                  style={{ imageRendering: "pixelated" }}
                />
                <p className="text-xs leading-relaxed">
                  Tenhle boss je test rychlosti!
                  <br />
                  <b>Creeper neútočí, ale nabíjí masivní výbuch (5 vteřin).</b>{" "}
                  Pokud ho nezabiješ včas, vybouchne, ubere ti rovnou 2 srdíčka
                  a trochu se vyléčí!
                </p>
              </>
            )}

            {bossTutorialModal === "witch" && (
              <>
                <h2 className="text-lg font-bold">Witch Boss!</h2>
                <img
                  src={`${ASSET_BASE}/witch.png`}
                  alt=""
                  className="mx-auto my-3 h-24 object-contain"
                  style={{ imageRendering: "pixelated" }}
                />
                <p className="text-xs leading-relaxed">
                  Čarodějnice je zákeřná! Hází lektvary.{" "}
                  <b>Když její útok nevykryješ, dostaneš Otravu</b> a budeš dál
                  ztrácet životy! Navíc má šanci, že se místo útoku vyléčí.
                </p>
              </>
            )}

            {bossTutorialModal === "enderman" && (
              <>
                <h2 className="text-lg font-bold">Enderman Boss!</h2>
                <img
                  src={`${ASSET_BASE}/enderman.png`}
                  alt=""
                  className="mx-auto my-3 h-24 object-contain"
                  style={{ imageRendering: "pixelated" }}
                />
                <p className="text-xs leading-relaxed">
                  Poslední překážka! Enderman je neuvěřitelně rychlý (útočí
                  každých 2.5s). Má{" "}
                  <b>šanci 35 %, že se teleportuje pryč</b>, takže tvůj útok
                  mine a ty mu nic neubereš!
                </p>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                playSound("click.mp3");
                setBossTutorialModal(null);
              }}
              className={`${mcBtnClass} mt-4 w-full text-sm`}
            >
              {bossTutorialModal === "creeper"
                ? "Rozumím, rychle klikat!"
                : bossTutorialModal === "enderman"
                  ? "To zvládnu!"
                  : "Jdeme na to!"}
            </button>
          </div>
        </div>
      )}

      {/* 6) Jukebox Spotify přehrávač na povrchu */}
      {jukeboxOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-xs border-t-4 border-r-4 border-b-4 border-l-4 border-t-[#555] border-r-black border-b-black border-l-[#555] bg-[#2b2b2b] p-4 text-center text-white">
            <h2 className="text-lg font-bold text-[#55FF55] drop-shadow-[2px_2px_0_#000]">
              Jukebox
            </h2>

            <div className="my-3 flex flex-col items-center border-4 border-black bg-[#111] p-3">
              {selectedJukeboxDisc && (
                <img
                  src={SONGS[selectedJukeboxDisc].cover}
                  alt=""
                  className="mb-2 h-16 w-16 object-contain"
                  style={{ imageRendering: "pixelated" }}
                />
              )}
              <h3 className="text-sm font-bold text-[#55FF55]">
                {selectedJukeboxDisc
                  ? SONGS[selectedJukeboxDisc].title
                  : "Vyber disk..."}
              </h3>
              {selectedJukeboxDisc && (
                <div className="mt-2.5 flex w-full gap-2">
                  <button
                    type="button"
                    onClick={() => togglePlaySong(selectedJukeboxDisc)}
                    className={`${mcBtnClass} flex-1 text-xs`}
                  >
                    {playingDisc === selectedJukeboxDisc ? "Pause" : "Play"}
                  </button>
                  <a
                    href={SONGS[selectedJukeboxDisc].audio}
                    download={`${SONGS[selectedJukeboxDisc].title}.wav`}
                    className={`${mcBtnClass} flex-1 text-xs no-underline`}
                  >
                    Stáhnout
                  </a>
                </div>
              )}
            </div>

            <p className="mb-2 text-xs font-bold text-[#55FF55]">Tvé Disky:</p>
            <div className="space-y-2">
              {foundDiscs.length === 0 ? (
                <p className="text-xs text-[#ccc]">
                  Zatím nemáš disky. Najdi je v hlubinách!
                </p>
              ) : (
                foundDiscs.map((disc) => (
                  <button
                    key={disc}
                    type="button"
                    onClick={() => togglePlaySong(disc)}
                    className={`${mcBtnClass} w-full text-xs`}
                  >
                    {SONGS[disc].title}
                  </button>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                playSound("click.mp3");
                setJukeboxOpen(false);
              }}
              className={`${mcBtnClass} mt-4 w-full text-xs`}
            >
              Zavřít
            </button>
          </div>
        </div>
      )}

      {/* 7) Smrt -> "To nevadí lásko, zkus to znovu!" */}
      {health <= 0 && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#ff0000]/55 p-6 text-center">
          <h1 className="mb-6 text-2xl font-bold text-white drop-shadow-[3px_3px_0_#000] sm:text-4xl">
            To nevadí lásko, zkus to znovu!
          </h1>
          <button
            type="button"
            onClick={handleRespawn}
            className={`${mcBtnClass} px-6 py-3 text-base`}
          >
            Respawn
          </button>
        </div>
      )}

      {/* 8) Výherní obrazovka -> "Všechno nejlepší láskoo!" */}
      {winModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto border-t-[6px] border-r-[6px] border-b-[6px] border-l-[6px] border-t-[#55FF55] border-r-[#146914] border-b-[#146914] border-l-[#55FF55] bg-[#2b2b2b] p-5 text-center text-white shadow-[0_0_40px_rgba(85,255,85,0.45)]">
            <h1 className="text-2xl font-bold text-[#55FF55] drop-shadow-[3px_3px_0_#000] sm:text-3xl">
              Všechno nejlepší láskoo!
            </h1>
            <p className="mt-2 text-sm">Našla jsi úplně všechny dárečky!</p>

            <h3 className="mt-4 text-sm font-bold text-[#55FF55]">
              Tvé dárky:
            </h3>
            <div className="my-3 flex justify-center gap-3">
              {(["bounty", "eiskaffee", "aperol"] as const).map((g) => (
                <div
                  key={g}
                  className="flex h-12 w-12 items-center justify-center border-t-4 border-r-4 border-b-4 border-l-4 border-t-[#373737] border-r-white border-b-white border-l-[#373737] bg-[#8b8b8b]"
                >
                  <img
                    src={ITEM_DICTIONARY[g].img}
                    alt={ITEM_DICTIONARY[g].title}
                    className="h-9 w-9 object-contain"
                    style={{ imageRendering: "pixelated" }}
                  />
                </div>
              ))}
            </div>

            <hr className="my-4 border-2 border-[#55FF55]" />

            <h3 className="mb-2.5 text-sm font-bold text-[#55FF55]">
              Tvé Disky:
            </h3>
            <div className="space-y-2.5">
              {(["disc1", "disc2", "disc3"] as const).map((disc) => (
                <div
                  key={disc}
                  className="flex items-center justify-between gap-2 border-t-[3px] border-r-[3px] border-b-[3px] border-l-[3px] border-t-[#555] border-r-black border-b-black border-l-[#555] bg-[#111] px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <img
                      src={SONGS[disc].cover}
                      alt=""
                      className="h-9 w-9 shrink-0 object-contain"
                      style={{ imageRendering: "pixelated" }}
                    />
                    <span className="text-xs font-bold text-[#55FF55] drop-shadow-[2px_2px_0_#000]">
                      {SONGS[disc].title}
                    </span>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      type="button"
                      onClick={() => togglePlaySong(disc)}
                      className={`${mcBtnClass} px-2.5 py-1 text-xs`}
                    >
                      {playingDisc === disc ? "Pause" : "Play"}
                    </button>
                    <a
                      href={SONGS[disc].audio}
                      download={`${SONGS[disc].title}.wav`}
                      className={`${mcBtnClass} px-2.5 py-1 text-xs no-underline`}
                    >
                      Stáhnout
                    </a>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  playSound("click.mp3");
                  setPlayingDisc(null);
                  setWinModalOpen(false);
                }}
                className={`${mcBtnClass} flex-1 py-3 text-xs`}
              >
                Zavřít a kochat se světem
              </button>
              <Link
                href={`/${month.slug}/`}
                onClick={() => setPlayingDisc(null)}
                className={`${mcBtnClass} flex flex-1 items-center justify-center !bg-[#55FF55] py-3 text-xs !text-black no-underline`}
              >
                Zpátky ke kalendáři ♥
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
