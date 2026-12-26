/**
 * supabase-js compares the server's expiry time with this device's clock. On a device whose clock runs an hour or more
 * ahead every new token looks expired at once, so it renews on every request and one refused renewal signs the student out.
 * Counting the lifetime from the device's own clock keeps the session whatever the clock says.
 */
export const deviceClock = (send: typeof fetch = fetch): typeof fetch => async (input, init) => {
  const answer = await send(input, init);
  const at = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!answer.ok || !at.includes("/auth/v1/token")) return answer;
  const body = await answer.json();
  if (body?.expires_in) body.expires_at = Math.round(Date.now() / 1000) + body.expires_in;
  return new Response(JSON.stringify(body), { status: answer.status, headers: { "Content-Type": "application/json" } });
};
