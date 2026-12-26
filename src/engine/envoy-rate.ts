import { identity, positive } from "./window.js";
export function envoyRateService(
  decide: (
    domain: string,
    descriptors: readonly { entries: { key: string; value: string }[] }[],
    hits: number,
  ) => Promise<boolean>,
) {
  return {
    shouldRateLimit(
      call: {
        request: {
          domain: string;
          descriptors: { entries: { key: string; value: string }[] }[];
          hitsAddend?: number;
        };
      },
      done: (error: Error | null, response?: { overallCode: number }) => void,
    ) {
      const { domain, descriptors, hitsAddend } = call.request;
      void Promise.resolve()
        .then(() => {
          if (!descriptors.length || descriptors.some((d) => !d.entries.length))
            throw new Error("Missing descriptors");
          return decide(identity(domain), descriptors, positive(hitsAddend || 1, "hits"));
        })
        .then(
          (ok) => done(null, { overallCode: ok === true ? 1 : 2 }),
          (e) => done(e),
        );
    },
  };
}
