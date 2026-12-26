import { identity } from "./window.js";
export interface ShieldExtensions {
  adapter: {
    read(key: string): Promise<unknown>;
    write(key: string, value: unknown): Promise<void>;
  };
  detector: { score(value: number): number };
  policy: { allow(input: unknown): boolean | Promise<boolean> };
  integration: { emit(event: Readonly<Record<string, unknown>>): Promise<void> };
}
export interface ShieldPlugin<K extends keyof ShieldExtensions> {
  apiVersion: 1;
  name: string;
  kind: K;
  implementation: ShieldExtensions[K];
  dispose?: () => Promise<void>;
}
export class PluginRegistry {
  private readonly active = new Map<string, ShieldPlugin<keyof ShieldExtensions>>();
  register<K extends keyof ShieldExtensions>(plugin: ShieldPlugin<K>) {
    const methods = {
      adapter: ["read", "write"],
      detector: ["score"],
      policy: ["allow"],
      integration: ["emit"],
    };
    const key = identity(plugin.name);
    if (
      plugin.apiVersion !== 1 ||
      !Object.hasOwn(methods, plugin.kind) ||
      !methods[plugin.kind].every((k) => typeof plugin.implementation?.[k] === "function")
    )
      throw new TypeError("Invalid plugin");
    if (this.active.has(key)) throw new Error("Duplicate plugin");
    this.active.set(key, plugin);
  }
  resolve<K extends keyof ShieldExtensions>(kind: K, name: string): ShieldExtensions[K] {
    const plugin = this.active.get(name);
    if (!plugin || plugin.kind !== kind) throw new Error("Unknown plugin");
    return plugin.implementation as ShieldExtensions[K];
  }
  async unregister(name: string) {
    const plugin = this.active.get(name);
    if (!plugin) return false;
    this.active.delete(name);
    await plugin.dispose?.();
    return true;
  }
}
