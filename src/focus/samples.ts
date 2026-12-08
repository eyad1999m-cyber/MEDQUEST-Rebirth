export type StudySession = {
  id: string;
  subject: string;
  topic: string;
  minutes: number;
};
export type Sample = StudySession & { completedAt: number };
const prefix = "medquest.focus.sample.v1.";
export const milestones = [1, 100, 500] as const;
export function storeSample(storage: Storage, sample: Sample) {
  const key = prefix + sample.id;
  if (storage.getItem(key) === null)
    storage.setItem(key, JSON.stringify(sample));
}
export function readSamples(storage: Storage): Sample[] {
  const samples: Sample[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    try {
      const s = JSON.parse(storage.getItem(key) ?? "null");
      if (
        s &&
        key === prefix + s.id &&
        typeof s.subject === "string" &&
        typeof s.topic === "string" &&
        Number.isFinite(s.minutes) &&
        Number.isFinite(s.completedAt)
      )
        samples.push(s);
    } catch {
      /* Ignore a damaged record without losing other samples. */
    }
  }
  return samples.sort((a, b) => b.completedAt - a.completedAt);
}
