import i18next, { type TOptions } from "i18next";

void i18next.init({
  lng: "en",
  fallbackLng: "en",
  resources: {},
  interpolation: { escapeValue: false },
  initAsync: false,
});

interface Tree {
  [key: string]: string | Tree;
}
/** Every dotted path to a string. `days_one` and `days_other` are both reached as `days`. */
type Path<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K extends `${infer Base}_${"one" | "other"}`
      ? Base
      : K
    : `${K}.${Path<T[K]>}`;
}[keyof T & string];

/** The shape another language has to fill in, key for key. */
export type Translation<T> = { [K in keyof T]: T[K] extends string ? string : Translation<T[K]> };

export interface Strings<T> {
  t: (key: Path<T>, options?: TOptions) => string;
}

/** Registers a feature's strings under its name. To add a language, add its file and pass it here beside `en`. */
export const defineTranslations = <const T extends Tree>(name: string, languages: { en: T }): Strings<T> => {
  for (const [language, tree] of Object.entries(languages)) i18next.addResourceBundle(language, name, tree, true, true);
  return { t: (key, options) => i18next.t(key as string, { ...options, ns: name }) };
};

export { i18next };
