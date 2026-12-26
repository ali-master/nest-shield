import "reflect-metadata";

type Operation<Args extends unknown[]> = <T>(run: () => Promise<T>, args: Args) => Promise<T>;

/** Keep state local to the provider instance, even across multiple Nest applications. */
export function protectMethod<Args extends unknown[] = any[]>(create: () => Operation<Args>) {
  return function <T>(
    _target: object,
    _key: string | symbol,
    descriptor: TypedPropertyDescriptor<(...args: Args) => Promise<T>>,
  ) {
    const original = descriptor.value!;
    const policies = new WeakMap<object, Operation<Args>>();
    const wrapped = async function (this: object, ...args: Args) {
      let policy = policies.get(this);
      if (!policy) {
        policy = create();
        policies.set(this, policy);
      }
      return policy(() => original.apply(this, args), args);
    };
    Object.defineProperty(wrapped, "name", { value: original.name });
    for (const key of Reflect.getOwnMetadataKeys(original)) {
      Reflect.defineMetadata(key, Reflect.getOwnMetadata(key, original), wrapped);
    }
    descriptor.value = wrapped;
  };
}
