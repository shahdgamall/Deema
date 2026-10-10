import type { Dict } from "./en";

interface IssueLike {
  code: string;
  path: readonly (string | number | symbol)[];
}

/**
 * Translate the first Zod issue into a locale-aware message.
 * `labels` maps field paths to their translated labels.
 */
export function firstFormError(
  issues: readonly IssueLike[],
  t: Dict,
  labels: Record<string, string> = {},
): string {
  const issue = issues[0];
  if (!issue) return t.errors.checkForm;
  const label = labels[String(issue.path[0] ?? "")];
  const prefix = label ? `${label}: ` : "";
  if (issue.code === "too_small") return `${prefix}${t.errors.required}`;
  if (issue.code === "invalid_format") return `${prefix}${t.errors.invalid}`;
  if (issue.code === "too_big") return `${prefix}${t.errors.tooLong}`;
  return t.errors.checkForm;
}
