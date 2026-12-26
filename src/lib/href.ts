// Embedded builds (a static host with no rewrites, e.g. picabord.com/demos/accordion/) use hash routes,
// so refresh and deep links work. Build with VITE_HASH_ROUTER=1.
export const HASH_ROUTES = import.meta.env.VITE_HASH_ROUTER === "1"

/** URL for an in-app path ("setup", "print/invoice/INV-3301") that also works outside the router (new tabs, reloads). */
export const appHref = (path: string) => `${import.meta.env.BASE_URL}${HASH_ROUTES ? "#/" : ""}${path}`
