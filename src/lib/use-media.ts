import { useSyncExternalStore } from "react"

export const useMedia = (q: string) =>
  useSyncExternalStore((cb) => { const m = matchMedia(q); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb) }, () => matchMedia(q).matches, () => false)
/** Phone: below Tailwind's sm breakpoint. */
export const usePhone = () => useMedia("(max-width: 639.98px)")
export const useCoarse = () => useMedia("(pointer: coarse)")
