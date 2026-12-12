// Coins are earned from completed Focus Lab sessions (owner spec 10.2, plan H2). They are worked
// out from the stored samples, so a session can never be counted twice. Nothing spends coins yet.
export const COINS_PER_MINUTE = 1;

export const earned = (sessions: { minutes: number }[]) =>
  sessions.reduce((sum, s) => sum + Math.max(0, Math.floor(s.minutes)) * COINS_PER_MINUTE, 0);
