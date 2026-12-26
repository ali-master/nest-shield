import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { parsedAddress } from "./trusted-proxy.js";
export async function outboundTarget(
  input: string,
  hosts: readonly string[],
  resolve = async (host: string) => (await lookup(host, { all: true })).map((x) => x.address),
  base?: URL,
) {
  const url = new URL(input, base),
    host = url.hostname.replace(/^\[|\]$/g, "");
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !hosts.includes(host)
  )
    throw new Error("Destination denied");
  const addresses = isIP(host) ? [host] : await resolve(host);
  if (!addresses.length || addresses.some((a) => parsedAddress(a).range() !== "unicast"))
    throw new Error("Address denied");
  return { url, address: addresses[0], servername: host };
}
