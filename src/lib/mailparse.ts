/** Deterministic email triage: regex and keyword heuristics, no network, no model. Pure, so it is easy to test. */
export type Kind = "Bill" | "Expense" | "Order" | "Ignore" | "Unclear"
export interface Mail { id: string; from: string; subject: string; body: string; received: string }
export type Field = "vendor" | "amount" | "due" | "number" | "category" | "date"
export interface Parsed {
  kind: Kind
  /** 0 to 100 */
  confidence: number
  vendor: string; amount: number; currency: string; due: string; date: string; number: string; category: string
  /** where each found value sits in `mailText(mail)`, for highlighting */
  spans: { field: Field; start: number; end: number }[]
  reasons: string[]
}

export const DEMO_TODAY = "2026-12-26"
export const mailText = (m: Pick<Mail, "subject" | "body">) => `${m.subject}\n\n${m.body}`

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
const SYMBOL: Record<string, string> = { "$": "USD", "€": "EUR", "£": "GBP", "₹": "INR" }
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
const addDays = (s: string, n: number) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10)

const CATEGORIES: [RegExp, string][] = [
  [/hosting|cloud|server|domain|bandwidth/i, "Infrastructure"], [/\brent\b|\bleases?\b|office space/i, "Rent"], [/software|licen[cs]e|subscription|saas|plugin/i, "Software"],
  [/flight|airline|hotel|taxi|uber|train|travel|booking/i, "Travel"], [/lunch|dinner|restaurant|coffee|catering|meal/i, "Meals"], [/advert|\bads?\b|campaign|marketing|sponsor/i, "Marketing"],
  [/insurance|premium|policy/i, "Insurance"], [/accounting|legal|consult|audit|retainer/i, "Professional"], [/stationery|printer|office suppl|furniture/i, "Office"],
]

function money(text: string) {
  const out: { cur: string; value: number; start: number; end: number }[] = []
  const re = /(USD|EUR|GBP|INR|AUD|JPY|[$€£₹])\s?(\d[\d,]*(?:\.\d{1,2})?)|(\d[\d,]*(?:\.\d{1,2})?)\s?(USD|EUR|GBP|INR|AUD|JPY)\b/g
  for (const m of text.matchAll(re)) {
    const cur = m[1] ?? m[4], num = m[2] ?? m[3]
    out.push({ cur: SYMBOL[cur] ?? cur, value: Number(num.replace(/,/g, "")), start: m.index!, end: m.index! + m[0].length })
  }
  return out
}

function dates(text: string) {
  const out: { iso: string; start: number; end: number }[] = []
  const add = (m: RegExpMatchArray, v: string) => out.push({ iso: v, start: m.index!, end: m.index! + m[0].length })
  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) add(m, m[0])
  for (const m of text.matchAll(/\b(\d{1,2})\s(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s(\d{4})\b/gi)) add(m, iso(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]))
  for (const m of text.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s(\d{1,2})(?:st|nd|rd|th)?,?\s(\d{4})\b/gi)) add(m, iso(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]))
  return out.sort((a, b) => a.start - b.start)
}

const vendorOf = (from: string) => {
  const name = /^\s*"?([^"<]+?)"?\s*</.exec(from)?.[1]
  if (name) return name.replace(/\b(billing|accounts?|receipts?|team|support|procurement|noreply|no-reply)\b/gi, "").replace(/\s+/g, " ").trim() || name.trim()
  const dom = /@([\w-]+)\./.exec(from)?.[1] ?? from
  return dom.charAt(0).toUpperCase() + dom.slice(1)
}

export function parseMail(m: Mail, today = DEMO_TODAY): Parsed {
  const text = mailText(m), spans: Parsed["spans"] = [], reasons: string[] = []
  const hit = (re: RegExp, n = 1) => { const f = text.match(re); if (f) reasons.push(`${f[0].trim().slice(0, 28)}`); return f ? n : 0 }
  const score = {
    bill: hit(/\binvoice\b/i, 3) + hit(/amount due|balance due|payment due|due date|please pay|remit|payment terms|\bnet\s?\d+/i, 2),
    statement: hit(/statement of account|\bstatement\b|closing balance|opening balance/i, 4),
    expense: hit(/\breceipt\b|thank you for your purchase|card ending|\bcharged\b|you paid|transaction/i, 3),
    order: hit(/purchase order|\bPO[- ]?\d|please supply|please deliver|deliver by|\bquantity\b|ship to/i, 3),
    ignore: hit(/unsubscribe|view in browser|newsletter|manage preferences|webinar/i, 3),
  }
  // amount: a labelled figure beats the largest figure
  const cands = money(text)
  const LABELS = [/total due|amount due|balance due|closing balance|order total|grand total/i, /total|charged|amount|balance|paid/i]
  const labelled = LABELS.map((re) => cands.find((c) => re.test(text.slice(Math.max(0, c.start - 24), c.start)))).find(Boolean)
  const amt = labelled ?? [...cands].sort((a, b) => b.value - a.value)[0]
  if (amt) spans.push({ field: "amount", start: amt.start, end: amt.end })

  const ds = dates(text)
  const dueD = ds.find((d) => /(due(?: date)?|pay(?:ment)? by|deliver(?:y)? by|by)\W{0,12}$/i.test(text.slice(Math.max(0, d.start - 24), d.start)))
  const otherD = ds.find((d) => d !== dueD)
  let due = dueD?.iso ?? ""
  if (dueD) spans.push({ field: "due", start: dueD.start, end: dueD.end })
  const date = otherD?.iso ?? today
  if (otherD) spans.push({ field: "date", start: otherD.start, end: otherD.end })
  const net = /\bnet\s?(\d+)\b/i.exec(text)
  if (!due && net) due = addDays(date, Number(net[1]))

  const num = /\b(?:invoice|inv|bill|purchase order|po|order|ref(?:erence)?)\s*(?:no\.?|number|#|:)?\s*([A-Z]{1,4}[- ]?\d[\w-]{2,}|\d{4,})/i.exec(text)
  if (num) spans.push({ field: "number", start: num.index + num[0].lastIndexOf(num[1]), end: num.index + num[0].length })

  const vendor = vendorOf(m.from)
  const vi = vendor ? text.toLowerCase().indexOf(vendor.toLowerCase()) : -1
  if (vi >= 0) spans.push({ field: "vendor", start: vi, end: vi + vendor.length })
  const cat = CATEGORIES.map(([re, name]) => ({ name, f: re.exec(text) })).find((x) => x.f)
  if (cat?.f) spans.push({ field: "category", start: cat.f.index, end: cat.f.index + cat.f[0].length })

  const best = Math.max(score.bill + score.statement, score.expense, score.order)
  let kind: Kind, base: number
  if (score.ignore >= 3 && best < 5 && !amt) { kind = "Ignore"; base = 55 + score.ignore * 8 }
  else if (best < 2) { kind = "Unclear"; base = 15 + (amt ? 10 : 0) }
  else {
    const rank: [Kind, number][] = [["Bill", score.bill + score.statement], ["Expense", score.expense], ["Order", score.order]]
    rank.sort((a, b) => b[1] - a[1])
    kind = rank[0][0]
    base = 25 + Math.min(35, (rank[0][1] - rank[1][1]) * 8) + (amt ? 15 : 0) + (vendor ? 5 : 0) + (due || num ? 10 : 0)
  }
  return {
    kind, confidence: Math.min(98, base), vendor, amount: amt?.value ?? 0, currency: amt?.cur ?? "USD", due, date, number: num?.[1] ?? "", category: cat?.name ?? (kind === "Expense" ? "Other" : "General"),
    spans: spans.sort((a, b) => a.start - b.start), reasons,
  }
}

export const SAMPLE_MAILS: Mail[] = [
  { id: "m1", received: "2026-12-24T09:12:00Z", from: "Cloudline Hosting <billing@cloudline.example>", subject: "Invoice CL-20931 for December",
    body: "Hi Acme team,\n\nYour invoice CL-20931 is ready.\nAmount due: $4,860.00 USD\nDue date: January 9, 2027\nPayment terms: Net 14\n\nServices: cloud hosting and server capacity for December.\n\nThanks,\nCloudline Hosting" },
  { id: "m2", received: "2026-12-22T18:40:00Z", from: "Skyline Air <receipts@skyline.example>", subject: "Your receipt for flight SK 204",
    body: "Thank you for your purchase.\n\nCard ending 4411 was charged EUR 312.50 on 2026-12-22.\nBooking reference: SK7Q2L9\nPassenger: Liam O'Connor, Lisbon to Berlin.\n\nSkyline Air" },
  { id: "m3", received: "2026-12-23T07:55:00Z", from: "Halcyon Labs <procurement@halcyon.example>", subject: "Purchase Order PO-77120",
    body: "Hello,\n\nPlease supply the items on the attached purchase order PO-77120.\nQuantity: 120 control boards\nOrder total: $18,400.00\nDeliver by 2027-01-20.\n\nRegards,\nHalcyon Labs Procurement" },
  { id: "m4", received: "2026-12-20T12:00:00Z", from: "Northgate Offices <accounts@northgate.example>", subject: "Statement of account, December 2026",
    body: "Dear tenant,\n\nOpening balance: $0.00\nClosing balance: $9,500.00\nPayment due: 1 Feb 2027\n\nOpen item: office rent for January.\n\nNorthgate Offices Accounts" },
  { id: "m5", received: "2026-12-25T06:00:00Z", from: "Product Weekly <news@productweekly.example>", subject: "This week: five ways to speed up your quarter close",
    body: "Hi there,\n\nThis week we look at closing the books faster, plus a webinar on cash forecasting.\n\nView in browser | Unsubscribe | Manage preferences" },
  { id: "m6", received: "2026-12-25T15:30:00Z", from: "Sam Ortiz <sam@fernhill.example>", subject: "Quick question about last month",
    body: "Hey,\n\nFollowing up on the thing we talked about. £1,200 might cover it? Let me know what works.\n\nSam" },
]

if (import.meta.env.DEV) {
  const got = SAMPLE_MAILS.map((m) => parseMail(m))
  const eq = (a: unknown, b: unknown, msg: string) => console.assert(JSON.stringify(a) === JSON.stringify(b), `mailparse self-check failed: ${msg}`, a, b)
  eq(got.map((p) => p.kind), ["Bill", "Expense", "Order", "Bill", "Ignore", "Unclear"], "kinds")
  eq([got[0].amount, got[0].due, got[0].number, got[0].vendor, got[0].category], [4860, "2027-01-09", "CL-20931", "Cloudline Hosting", "Infrastructure"], "supplier invoice")
  eq([got[1].amount, got[1].currency, got[1].category], [312.5, "EUR", "Travel"], "receipt")
  eq([got[2].amount, got[2].number, got[2].due], [18400, "PO-77120", "2027-01-20"], "purchase order")
  eq([got[3].amount, got[3].due], [9500, "2027-02-01"], "statement")
  eq([got[5].currency, got[5].confidence < 40], ["GBP", true], "ambiguous stays low")
  eq(parseMail({ id: "x", from: "a@b.co", subject: "Invoice 4410", received: "", body: "Total due $10.00. Payment terms net 30." }, "2026-12-26").due, "2027-01-25", "net terms")
}
