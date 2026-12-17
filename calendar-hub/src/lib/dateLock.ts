import { isDevUnlocked } from "@/lib/devMode";

// Přepni na true, pokud si chceš při vývoji vyzkoušet odemčenou hru ještě před rokem 2027
// (případně použij tlačítko "Dev" dole na úvodní stránce)
export const DEV_UNLOCK_ALL = false;

export interface UnlockStatus {
  isUnlocked: boolean;
  unlockDateFormatted: string;
  daysRemaining: number;
}

export function checkMonthUnlocked(
  year: number,
  monthIndex: number,
  devUnlocked: boolean = isDevUnlocked()
): UnlockStatus {
  const now = new Date();
  const unlockDate = new Date(year, monthIndex, 1, 0, 0, 0, 0);

  const unlockDateFormatted = `1. ${monthIndex + 1}. ${year}`;

  if (DEV_UNLOCK_ALL || devUnlocked) {
    return {
      isUnlocked: true,
      unlockDateFormatted,
      daysRemaining: 0,
    };
  }

  const diffMs = unlockDate.getTime() - now.getTime();
  const isUnlocked = diffMs <= 0;
  const daysRemaining = isUnlocked ? 0 : Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  return {
    isUnlocked,
    unlockDateFormatted,
    daysRemaining,
  };
}
