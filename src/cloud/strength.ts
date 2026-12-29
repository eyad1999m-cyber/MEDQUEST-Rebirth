/** How hard a password is to guess, 1 (weak) to 4 (strong); 0 while empty. Advice only: sign-up still needs 8 characters and the leak check. */
export function strength(password: string) {
  if (!password) return 0;
  if (password.length < 8 || new Set(password).size < 5 || /passw[o0]rd|qwerty|12345|medquest/i.test(password)) return 1;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((k) => k.test(password)).length;
  return Math.min(4, kinds + Number(password.length >= 12) + Number(password.length >= 16));
}
