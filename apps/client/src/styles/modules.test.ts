import { expect, test } from "bun:test";
import { Glob } from "bun";

const root = new URL("../", import.meta.url).pathname;
const modules = [...new Glob("**/*.module.css").scanSync(root)];
const read = (path: string): Promise<string> => Bun.file(root + path).text();
const unique = (found: Iterable<RegExpExecArray>): string[] =>
  [...new Set([...found].map(([, name = ""]) => name))].sort();

/** A class that doesn't exist is only ever undefined, so neither TypeScript nor the browser says a word about it. */
test.each(modules)("%s has the classes its component uses, and no others", async (path) => {
  const css = await read(path);
  const component = await read(path.replace(".module.css", ".tsx"));
  const has = unique(css.matchAll(/(?:^|[\s,&>])\.([a-z]\w*)/gm));
  const uses = unique(component.matchAll(/styles\.(\w+)/g));
  expect(uses.filter((name) => !has.includes(name))).toEqual([]);
  const picksByProp = component.includes("styles[");
  const unused = has.filter((name) => !uses.includes(name));
  expect(picksByProp ? [] : unused).toEqual([]);
});

/** Outside a layer it would win over every utility, and a className passed to the component would do nothing. */
test.each(modules)("%s is in the components layer", async (path) => {
  expect(await read(path)).toStartWith("@layer components {");
});
