const isMissing = (value: string | undefined) =>
  !value || value.startsWith("BURAYA_");

export function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (isMissing(value)) {
    throw new Error(`${name} missing in .env.local`);
  }
  return value!;
}

export function getOptionalEnv(name: string): string | undefined {
  const value = process.env[name];
  if (isMissing(value)) return undefined;
  return value;
}

