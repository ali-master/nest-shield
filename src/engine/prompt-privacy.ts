export function promptPrivacy(secrets: readonly string[] = []) {
  const values = [...secrets].sort((a, b) => b.length - a.length);
  if (values.some((s) => !s)) throw new RangeError("Empty secret");
  return (prompt: string) => {
    let text = prompt;
    for (const s of values) text = text.replaceAll(s, "[secret]");
    return text
      .replace(/\bBearer\s+[^\s,;]+/gi, "[credential]")
      .replace(/[\w.+-]{1,128}@[\w.-]{1,255}\.[a-z]{2,}/gi, "[email]")
      .replace(/\b(?:\d[ -]?){12,18}\d\b/g, "[number]");
  };
}
