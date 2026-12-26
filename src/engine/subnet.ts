import ip from "ipaddr.js";
import { parsedAddress } from "./trusted-proxy.js";
export function subnetKey(address: string, v4 = 24, v6 = 64) {
  const a = parsedAddress(address),
    bytes = a.toByteArray(),
    prefix = bytes.length === 4 ? v4 : v6;
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > bytes.length * 8)
    throw new RangeError("Invalid prefix");
  return `${ip
    .fromByteArray(bytes.map((v, i) => v & (255 << Math.max(0, Math.min(8, 8 * (i + 1) - prefix)))))
    .toString()}/${prefix}`;
}
