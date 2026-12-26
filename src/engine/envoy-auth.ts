export function envoyAuthorization(
  allow: (http: {
    method: string;
    path: string;
    headers?: Record<string, string>;
  }) => Promise<boolean>,
) {
  return {
    check(
      call: { request: { attributes?: { request?: { http?: Parameters<typeof allow>[0] } } } },
      done: (
        error: Error | null,
        response?: { status: { code: number }; deniedResponse?: { status: { code: number } } },
      ) => void,
    ) {
      const http = call.request.attributes?.request?.http;
      void Promise.resolve()
        .then(() => (http?.method && http.path ? allow(http) : false))
        .then(
          (ok) =>
            done(
              null,
              ok === true
                ? { status: { code: 0 } }
                : { status: { code: 7 }, deniedResponse: { status: { code: 403 } } },
            ),
          (e) => done(e),
        );
    },
  };
}
