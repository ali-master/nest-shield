export function terraformResource(
  kind: "policy" | "service" | "environment",
  name: string,
  document: Record<string, unknown>,
) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_-]{0,127}$/.test(name)) throw new Error("Invalid resource name");
  return {
    resource: {
      [`shield_${kind}`]: {
        [name]: {
          name,
          document: JSON.stringify(document)
            .replaceAll("${", () => "$${")
            .replaceAll("%{", "%%{"),
        },
      },
    },
  };
}
