export interface HunterProgress {
  level: number;
  completedDays: number;
  currentStreak: number;
  bestStreak: number;
}

export interface HunterTitle {
  id: string;
  name: string;
  description: string;
}

export interface HunterFeat {
  id: string;
  name: string;
  description: string;
  earned: boolean;
  progressLabel: string;
}

const TITLES: (HunterTitle & { when: (p: HunterProgress) => boolean })[] = [
  {
    id: "monarch",
    name: "Monarch in Training",
    description: "Reach level 30.",
    when: (p) => p.level >= 30,
  },
  {
    id: "shadow",
    name: "Shadow Hunter",
    description: "Reach level 20.",
    when: (p) => p.level >= 20,
  },
  {
    id: "elite",
    name: "Elite Hunter",
    description: "Reach level 10.",
    when: (p) => p.level >= 10,
  },
  {
    id: "rising",
    name: "Rising Hunter",
    description: "Reach level 5.",
    when: (p) => p.level >= 5,
  },
  {
    id: "awakened",
    name: "Awakened Hunter",
    description: "Begin your training.",
    when: () => true,
  },
];

export function getHunterTitle(progress: HunterProgress): HunterTitle {
  const match = TITLES.find((title) => title.when(progress)) ?? TITLES[TITLES.length - 1];
  return { id: match.id, name: match.name, description: match.description };
}

export function getNextHunterTitle(progress: HunterProgress): HunterTitle | null {
  const current = getHunterTitle(progress);
  const currentIndex = TITLES.findIndex((title) => title.id === current.id);
  if (currentIndex <= 0) return null;
  const next = TITLES[currentIndex - 1];
  return { id: next.id, name: next.name, description: next.description };
}

function streakValue(progress: HunterProgress): number {
  return Math.max(progress.currentStreak, progress.bestStreak);
}

export function getHunterFeats(progress: HunterProgress): HunterFeat[] {
  const streak = streakValue(progress);
  return [
    {
      id: "first-quest",
      name: "First Step",
      description: "Complete your first daily quest.",
      earned: progress.completedDays >= 1,
      progressLabel: progress.completedDays >= 1 ? "Earned" : "0/1 quests",
    },
    {
      id: "streak-3",
      name: "Momentum",
      description: "Reach a 3-day streak.",
      earned: streak >= 3,
      progressLabel: streak >= 3 ? "Earned" : `${streak}/3 days`,
    },
    {
      id: "streak-7",
      name: "Unbroken",
      description: "Reach a 7-day streak.",
      earned: streak >= 7,
      progressLabel: streak >= 7 ? "Earned" : `${streak}/7 days`,
    },
    {
      id: "quests-30",
      name: "Veteran",
      description: "Complete 30 daily quests.",
      earned: progress.completedDays >= 30,
      progressLabel:
        progress.completedDays >= 30 ? "Earned" : `${progress.completedDays}/30 quests`,
    },
    {
      id: "level-10",
      name: "Rank Up",
      description: "Reach level 10.",
      earned: progress.level >= 10,
      progressLabel: progress.level >= 10 ? "Earned" : `Level ${progress.level}/10`,
    },
    {
      id: "level-25",
      name: "Elite Form",
      description: "Reach level 25.",
      earned: progress.level >= 25,
      progressLabel: progress.level >= 25 ? "Earned" : `Level ${progress.level}/25`,
    },
  ];
}
