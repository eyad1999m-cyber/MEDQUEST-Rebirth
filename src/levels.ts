// Level system: 100 levels, fast at the start and steeper later (about a year of daily study to reach 100).
// Level n needs 200 + 40 * (n - 1) XP to reach n + 1, so 100 needs ~214,000 XP in total.
export const MAX_LEVEL = 100;
const need = (n: number) => 200 + 40 * (n - 1);
/** Total XP at which a level starts. */
export const startXP = (n: number) => 200 * (n - 1) + 20 * (n - 1) * (n - 2);
export function levelOf(xp: number) {
  let n = 1;
  while (n < MAX_LEVEL && xp >= startXP(n + 1)) n++;
  const into = n === MAX_LEVEL ? 0 : xp - startXP(n), size = n === MAX_LEVEL ? 0 : need(n);
  return { level: n, into, size, left: size - into, fraction: size ? into / size : 1 };
}
export const level = (xp: number) => levelOf(xp).level;
/** Rank titles along the way. */
export const ranks = [[1, "Student"], [10, "Intern"], [25, "Resident"], [50, "Specialist"], [75, "Consultant"], [100, "Professor"]] as const;
export const rankAt = (lvl: number) => [...ranks].reverse().find(([from]) => lvl >= from)![1];
/** Things that open at a level. shortcut: only the ID card looks exist so far; Shop and other gates join this list when the owner picks them. */
export const unlocks: { level: number; name: string }[] = [
  { level: 25, name: "Plus ID card" },
  { level: 75, name: "Premium ID card" },
];
/** Everything that opens at a level (rank titles and unlocks), by level. */
export const milestones = new Map<number, string[]>();
for (const [lvl, name] of ranks) if (lvl > 1) milestones.set(lvl, [`Rank: ${name}`]);
for (const u of unlocks) milestones.set(u.level, [...(milestones.get(u.level) ?? []), u.name]);
