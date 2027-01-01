const UNRESOLVED = Symbol("UNRESOLVED");
const RESOLVING = Symbol("RESOLVING");

const registeredProviders = new Map<string | symbol, [() => unknown, unknown]>();

// biome-ignore lint/correctness/noUnusedVariables: T is the type of what the token provides, read by inject().
export class InjectionToken<T> {
  readonly id: symbol;
  constructor(public readonly desc: string) {
    this.id = Symbol(desc);
  }
}

export function provide<ProviderInstance>(
  injectionToken: InjectionToken<ProviderInstance>,
  factory: () => ProviderInstance,
): void {
  const isRegistered = registeredProviders.has(injectionToken.id);
  if (isRegistered) {
    throw new Error(`DI: token "${injectionToken.desc}" is already registered. Call reset() before re-registering.`);
  }
  registeredProviders.set(injectionToken.id, [factory, UNRESOLVED]);
}

type Provided<T> = T extends InjectionToken<infer ProviderInstance> ? ProviderInstance : never;

export function inject<T extends InjectionToken<unknown>>(instanceToken: T): Provided<T> {
  const isRegistered = registeredProviders.has(instanceToken.id);
  if (!isRegistered) {
    throw new Error(`No provider registered for token: "${instanceToken.desc}"`);
  }

  let [factory, instance] = registeredProviders.get(instanceToken.id) as [() => unknown, unknown];

  if (instance === RESOLVING) {
    throw new Error(`DI: circular dependency detected for token: "${instanceToken.desc}"`);
  }

  if (instance === UNRESOLVED) {
    registeredProviders.set(instanceToken.id, [factory, RESOLVING]);
    try {
      instance = factory();
    } catch (err) {
      registeredProviders.set(instanceToken.id, [factory, UNRESOLVED]);
      throw new Error(`DI: factory for token "${instanceToken.desc}" threw during initialization`, {
        cause: err,
      });
    }
    registeredProviders.set(instanceToken.id, [factory, instance]);
  }

  return instance as Provided<T>;
}

export function reset(): void {
  registeredProviders.clear();
}
