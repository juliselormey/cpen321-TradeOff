/** Fail explicitly when a required test fixture or callback result is missing. */
export function requireValue<T>(value: T | null | undefined, description: string): T {
  if (value === null || value === undefined) throw new Error(`Missing test value: ${description}`);
  return value;
}
