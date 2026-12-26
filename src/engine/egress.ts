export async function outboundGet(
  url: string,
  origins: readonly string[],
  maxRedirects = 0,
  send: typeof fetch = fetch,
) {
  if (!Number.isSafeInteger(maxRedirects) || maxRedirects < 0)
    throw new RangeError("Invalid redirect limit");
  let target = new URL(url);
  for (let n = 0; ; n++) {
    if (
      target.protocol !== "https:" ||
      !origins.includes(target.origin) ||
      target.username ||
      target.password
    )
      throw new Error("Disallowed destination");
    const response = await send(target, { redirect: "manual", credentials: "omit" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    await response.body?.cancel();
    const location = response.headers.get("location");
    if (!location || n >= maxRedirects) throw new Error("Invalid redirect");
    target = new URL(location, target);
  }
}
