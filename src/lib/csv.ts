/** RFC 4180-ish CSV: quoted fields, "" escapes, commas and newlines inside quotes, CRLF or LF. Blank lines are dropped. */
export function parseCsv(text: string): string[][] {
  const out: string[][] = []
  let row: string[] = [], f = "", q = false
  const endRow = () => { row.push(f); f = ""; if (row.some((x) => x.trim() !== "")) out.push(row); row = [] }
  const s = text.replace(/^﻿/, "")
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c
    } else if (c === '"' && f === "") q = true
    else if (c === ",") { row.push(f); f = "" }
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; endRow() }
    else f += c
  }
  if (f !== "" || row.length) endRow()
  return out
}

export const toCsv = (rows: (string | number)[][]) =>
  rows.map((r) => r.map((v) => { const s = String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }).join(",")).join("\r\n")

export function download(name: string, text: string) {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

if (import.meta.env.DEV) {
  const eq = (a: unknown, b: unknown, m: string) => console.assert(JSON.stringify(a) === JSON.stringify(b), `csv self-check failed: ${m}`, a)
  eq(parseCsv('a,b\n1,2'), [["a", "b"], ["1", "2"]], "plain")
  eq(parseCsv('a,"b,c"\r\n"x ""y""","l1\nl2"\r\n'), [["a", "b,c"], ['x "y"', "l1\nl2"]], "quotes, commas, newlines")
  eq(parseCsv("a,,\n\n1,2,3"), [["a", "", ""], ["1", "2", "3"]], "empty fields and blank lines")
  eq(parseCsv(toCsv([["n", 'q"t'], ["a,b", 1]])), [["n", 'q"t'], ["a,b", "1"]], "round trip")
}
