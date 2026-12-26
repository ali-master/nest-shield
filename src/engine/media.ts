export function enforceMediaType(
  header: string | undefined,
  bytes: Uint8Array,
  contracts: Readonly<Record<string, (data: Uint8Array) => boolean>>,
) {
  const type = header?.split(";")[0].trim().toLowerCase();
  if (
    !type ||
    !/^[-a-z0-9.+]+\/[-a-z0-9.+]+$/.test(type) ||
    header?.match(/[,\r\n]/) ||
    !Object.hasOwn(contracts, type) ||
    !contracts[type](bytes)
  )
    throw new TypeError("Unsupported payload");
  return type;
}
export function jsonPayload(bytes: Uint8Array) {
  try {
    JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    return true;
  } catch {
    return false;
  }
}
