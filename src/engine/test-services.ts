interface RunningContainer {
  getHost(): string;
  getMappedPort(port: number): number;
  stop(): Promise<unknown>;
}
interface ContainerBuilder {
  withEnvironment(env: Record<string, string>): ContainerBuilder;
  withExposedPorts(...ports: number[]): ContainerBuilder;
  start(): Promise<RunningContainer>;
}
const services = {
  redis: ["redis:8-alpine", 6379],
  postgres: ["postgres:17-alpine", 5432],
  rabbitmq: ["rabbitmq:4-alpine", 5672],
  nats: ["nats:2-alpine", 4222],
} as const;
export async function startTestService(
  Container: new (image: string) => ContainerBuilder,
  kind: keyof typeof services,
) {
  const [image, port] = services[kind],
    password = crypto.randomUUID();
  const builder = new Container(image).withExposedPorts(port);
  const instance = await (
    kind === "postgres" ? builder.withEnvironment({ POSTGRES_PASSWORD: password }) : builder
  ).start();
  try {
    return {
      host: instance.getHost(),
      port: instance.getMappedPort(port),
      password: kind === "postgres" ? password : undefined,
      stop: () => instance.stop(),
    };
  } catch (e) {
    await instance.stop();
    throw e;
  }
}
