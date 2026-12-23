export interface UnlockStatus {
  isUnlocked: boolean;
  unlockDateFormatted: string;
  daysRemaining: number;
}

export function checkMonthUnlocked(
  year: number,
  monthIndex: number
): UnlockStatus {
  const now = new Date();
  const unlockDate = new Date(year, monthIndex, 1, 0, 0, 0, 0);

  const unlockDateFormatted = `1. ${monthIndex + 1}. ${year}`;

  const diffMs = unlockDate.getTime() - now.getTime();
  const isUnlocked = diffMs <= 0;
  const daysRemaining = isUnlocked ? 0 : Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  return {
    isUnlocked,
    unlockDateFormatted,
    daysRemaining,
  };
}
