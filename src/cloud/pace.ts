// How often an open tab asks Supabase, all in one place. One request is about 1 KB of the free plan's 5 GB a month.
// Fast values for a small number of students. Around 300-500 active students, move to the slow ones:
// pulse 5 min, boards 15 min, room 15 s (28 requests an hour instead of 76, and 388 instead of 924 in a study room).
const second = 1000, minute = 60 * second;
/** The bell's lists and "last active". A friend's action does not wait for it (poke.ts). */
export const PULSE = 1 * minute;
/** Team boards, for "someone passed you": one request per team. */
export const BOARDS = 5 * minute;
/** The study room page. Timer, status and theme changes do not wait for it (poke.ts). */
export const ROOM = 5 * second;
/** A friend is shown as online this long after their last pulse. */
export const ONLINE = PULSE + 2 * minute;
