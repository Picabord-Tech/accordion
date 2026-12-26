import { useConfig } from "@/lib/config"
import { tpl } from "@/lib/terms"
/** Returns a function that swaps {Customer}-style tokens for the chosen industry's words. */
export const useT = () => { const ind = useConfig((s) => s.industry); return (s: string) => tpl(s, ind) }
