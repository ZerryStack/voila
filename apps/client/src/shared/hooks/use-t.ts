import { useTranslation } from "react-i18next";
import { i18next, type Strings } from "#shared/i18n";

/** A feature's strings, in a component that renders again when the language changes. */
export const useT = <T>(strings: Strings<T>): Strings<T>["t"] => {
  useTranslation(undefined, { i18n: i18next });
  return strings.t;
};
