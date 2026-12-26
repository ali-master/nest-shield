export const starterPolicy = `${JSON.stringify(
  { rules: [{ id: "api", by: ["user"], limit: 100, period: 60000 }] },
  null,
  2,
)}\n`;
