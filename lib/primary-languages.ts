export const PRIMARY_LANGUAGE_OPTIONS = [
  "English",
  "Spanish",
  "French",
] as const;

export type PrimaryLanguage = (typeof PRIMARY_LANGUAGE_OPTIONS)[number];

export function isPrimaryLanguage(value: string): value is PrimaryLanguage {
  return (PRIMARY_LANGUAGE_OPTIONS as readonly string[]).includes(value);
}
