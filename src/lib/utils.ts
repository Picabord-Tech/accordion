export { cn } from "cn"

/** crypto.randomUUID needs a secure context (https or localhost); a LAN-IP http preview would otherwise blank the whole app at load. */
export const uid = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
