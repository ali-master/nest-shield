import { expect, it } from "vite-plus/test";
import { gatewayBinding, resolveGatewayPolicy } from "../../src/index.js";
it("cover gateway binding behavior", async () => {
  const b = gatewayBinding("ns", "HTTPRoute", "r", "p"),
    target = {
      apiVersion: "gateway.networking.k8s.io/v1",
      kind: "HTTPRoute",
      metadata: { name: "r", namespace: "ns" },
    };
  expect(resolveGatewayPolicy(b, target)).toBe("p");
  expect(() => resolveGatewayPolicy(b, { ...target, kind: "Gateway" })).toThrow("mismatch");
});
