import type { PolicyDocument } from "./policies.js";
import { validatePolicy } from "./policies.js";
export interface GeoSignal {
  country?: string;
  region?: string;
  asn?: number;
}
function normalize({ country, region, asn }: GeoSignal) {
  if (country !== undefined && !/^[a-z]{2}$/i.test(country)) throw new TypeError("Invalid country");
  if (region !== undefined && !/^[a-z0-9-]{1,24}$/i.test(region))
    throw new TypeError("Invalid region");
  if (asn !== undefined && (!Number.isInteger(asn) || asn <= 0 || asn > 4294967295))
    throw new TypeError("Invalid ASN");
  return { country: country?.toUpperCase(), region: region?.toUpperCase(), asn };
}

export function geoPolicy(
  fallback: PolicyDocument,
  routes: readonly { match: GeoSignal; policy: PolicyDocument }[],
) {
  const base = validatePolicy(fallback);
  const options = routes.map(({ match, policy }) => {
    const fields = normalize(match);
    if (!fields.country && !fields.region && !fields.asn)
      throw new TypeError("Missing geo condition");
    return { ...fields, policy: validatePolicy(policy) };
  });
  return (signal: GeoSignal) => {
    const source = normalize(signal);
    const selected = options.find(
      (r) =>
        (!r.country || source.country === r.country) &&
        (!r.region || source.region === r.region) &&
        (!r.asn || source.asn === r.asn),
    );
    return structuredClone(selected?.policy ?? base);
  };
}
