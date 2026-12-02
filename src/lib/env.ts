export type AppEnvironment = "development" | "staging" | "production";

export function getAppEnvironment(): AppEnvironment {
  const explicit = process.env.NEXT_PUBLIC_APP_ENV?.toLowerCase();
  if (explicit === "staging" || explicit === "production" || explicit === "development") {
    return explicit;
  }
  const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV?.toLowerCase();
  if (vercelEnv === "preview") return "staging";
  if (vercelEnv === "production") return "production";
  return process.env.NODE_ENV === "production" ? "production" : "development";
}

export function isProductionEnv(): boolean {
  return getAppEnvironment() === "production";
}
