import { beforeEach, expect, test } from "bun:test";
import { InjectionToken, inject, provide, reset } from "#di/di";
import { register } from "#di/register";
import { clockToken } from "#shared/domain";

beforeEach(reset);

test("a factory runs on the first inject, and only once", () => {
  const token = new InjectionToken<{ id: number }>("Thing");
  let runs = 0;
  provide(token, () => ({ id: ++runs }));
  expect(runs).toBe(0);
  expect(inject(token)).toBe(inject(token));
  expect(runs).toBe(1);
});

test("a token with no provider is named in the error", () => {
  expect(() => inject(new InjectionToken<string>("Missing"))).toThrow('No provider registered for token: "Missing"');
});

test("a token can't be registered twice without a reset", () => {
  const token = new InjectionToken<string>("Once");
  provide(token, () => "a");
  expect(() => provide(token, () => "b")).toThrow("already registered");
  reset();
  provide(token, () => "b");
  expect(inject(token)).toBe("b");
});

test("a circular dependency is reported, not looped", () => {
  const a = new InjectionToken<string>("A");
  const b = new InjectionToken<string>("B");
  provide(a, () => inject(b));
  provide(b, () => inject(a));
  let error: unknown;
  try {
    inject(a);
  } catch (caught) {
    error = caught;
  }
  const messages: string[] = [];
  for (let e = error; e instanceof Error; e = e.cause) messages.push(e.message);
  expect(messages.at(-1)).toContain('circular dependency detected for token: "A"');
});

test("a factory that threw is tried again on the next inject", () => {
  const token = new InjectionToken<string>("Flaky");
  let runs = 0;
  provide(token, () => {
    runs += 1;
    if (runs === 1) throw new Error("not yet");
    return "ready";
  });
  expect(() => inject(token)).toThrow("threw during initialization");
  expect(inject(token)).toBe("ready");
});

test("register() wires every token it names", () => {
  register();
  expect(inject(clockToken).now()).toBeInstanceOf(Date);
});
