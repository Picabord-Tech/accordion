import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App"
import { applyLook, useConfig } from "@/lib/config"
import "@/lib/display"
import { startAutomations } from "@/lib/automations"

applyLook()
startAutomations()
useConfig.subscribe(applyLook)
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>)

// Offline shell, production only. Resolve sw.js next to the manifest link (Vite already rebased it), so any base works.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  addEventListener("load", () => {
    const m = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    if (m) navigator.serviceWorker.register(m.href.replace("manifest.webmanifest", "sw.js")).catch(() => {})
  })
}
