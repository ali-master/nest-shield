import ip from "ipaddr.js";
import { isIP } from "node:net";
export function parsedAddress(raw: string) {
  if (!isIP(raw) || raw.includes("%")) throw new TypeError("Invalid address");
  return ip.process(raw);
}
export function clientAddress(socket: string, forwarded: string | undefined, trusted: string[]) {
  let current = parsedAddress(socket);
  const ranges = trusted.map((c) => ip.parseCIDR(c));
  for (const hop of forwarded?.split(",").reverse() ?? []) {
    if (!ranges.some(([net, bits]) => net.kind() === current.kind() && current.match(net, bits)))
      break;
    current = parsedAddress(hop.trim());
  }
  return current.toString();
}
