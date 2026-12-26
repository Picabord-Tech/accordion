export type Row = Record<string, string | number>
const t = <K extends string>(keys: readonly K[], rows: (string | number)[][]): Row[] =>
  rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]])))

const people = ["Maya Chen", "Arjun Rao", "Sofia Alvarez", "Liam O'Connor", "Priya Nair", "Tomás Silva", "Hana Kim", "Ben Okafor"]
export const cust = ["Halcyon Labs", "Brightpath", "Ironleaf Foods", "Cobalt Freight", "Mosaic Health", "Tidewater Co.", "Quanta Systems", "Larkspur Studio", "Redwood Supply", "Pinecrest Group", "Orbit Analytics", "Foxglove Retail"]

const plans: [string, number, string, number, string][] = [
  ["Starter", 49, "Up to 5", 100, "Active"],
  ["Growth", 199, "Up to 25", 150, "Active"],
  ["Scale", 499, "Up to 100", 50, "Active"],
  ["Enterprise", 1999, "Unlimited", 5, "Active"],
  ["Legacy Pro", 35, "Up to 10", 9, "Retired"],
]
/** Assumed fully-loaded monthly cost per employee, used by the cash forecast. */
export const SALARY_MONTHLY = 6500
/** The round being raised: target amount in dollars. Committed money is derived from the investors table. */
export const ROUND_TARGET = 2500000
export const PLANS_MRR = plans.reduce((a, p) => a + p[1] * p[3], 0)

export const SEED: Record<string, Row[]> = {
  customers: t(["name", "contact", "email", "owner", "status", "value", "since"], [
    [cust[0], "Dana Whitfield", "dana@halcyon.example", people[0], "Active", 84000, "2025-02-11"],
    [cust[1], "Ravi Menon", "ravi@brightpath.example", people[1], "Active", 52000, "2025-05-03"],
    [cust[2], "Elena Rossi", "elena@ironleaf.example", people[2], "Active", 131000, "2024-11-20"],
    [cust[3], "Marcus Bell", "marcus@cobalt.example", people[3], "At risk", 67000, "2025-01-08"],
    [cust[4], "Aisha Khan", "aisha@mosaic.example", people[0], "Active", 98000, "2025-07-14"],
    [cust[5], "Jonas Berg", "jonas@tidewater.example", people[4], "Lead", 0, "2026-11-02"],
    [cust[6], "Wei Zhang", "wei@quanta.example", people[1], "Active", 176000, "2024-08-29"],
    [cust[7], "Camille Laurent", "camille@larkspur.example", people[5], "Lead", 0, "2026-12-01"],
    [cust[8], "Omar Haddad", "omar@redwood.example", people[2], "Churned", 21000, "2025-03-17"],
    [cust[9], "Grace Lee", "grace@pinecrest.example", people[6], "Active", 44000, "2025-09-09"],
    [cust[10], "Noah Fischer", "noah@orbit.example", people[7], "Active", 73000, "2025-10-21"],
    [cust[11], "Lucia Moretti", "lucia@foxglove.example", people[3], "Lead", 0, "2026-12-15"],
  ]),
  deals: t(["name", "customer", "stage", "value", "owner", "close"], [
    ["Platform rollout", cust[0], "Negotiation", 48000, people[0], "2027-01-15"],
    ["Annual renewal", cust[1], "Proposal", 26000, people[1], "2027-01-31"],
    ["Expansion, 3 sites", cust[2], "Negotiation", 92000, people[2], "2027-02-10"],
    ["Pilot programme", cust[5], "Qualified", 18000, people[4], "2027-02-28"],
    ["Data migration", cust[6], "Won", 64000, people[1], "2026-12-10"],
    ["Starter package", cust[7], "New", 9000, people[5], "2027-03-05"],
    ["Seasonal supply", cust[11], "New", 31000, people[3], "2027-03-20"],
    ["Support upgrade", cust[3], "Proposal", 22000, people[3], "2027-01-22"],
    ["Compliance add-on", cust[4], "Qualified", 37000, people[0], "2027-02-14"],
    ["Team seats +20", cust[10], "Won", 28000, people[7], "2026-12-18"],
    ["Regional launch", cust[9], "Proposal", 41000, people[6], "2027-02-02"],
    ["Reseller deal", cust[8], "Lost", 15000, people[2], "2026-11-30"],
    ["Custom integration", cust[0], "Qualified", 33000, people[0], "2027-03-12"],
    ["Training bundle", cust[1], "New", 7500, people[1], "2027-03-30"],
  ]),
  activities: t(["subject", "kind", "customer", "owner", "due", "status"], [
    ["Send revised proposal", "Email", cust[1], people[1], "2026-12-28", "Open"],
    ["Contract review call", "Call", cust[2], people[2], "2026-12-29", "Open"],
    ["Onboarding kickoff", "Meeting", cust[6], people[1], "2026-12-30", "Open"],
    ["Follow up on pilot", "Email", cust[5], people[4], "2026-12-24", "Overdue"],
    ["Renewal check-in", "Call", cust[3], people[3], "2026-12-23", "Overdue"],
    ["Share case study", "Email", cust[7], people[5], "2027-01-04", "Open"],
    ["QBR prep", "Task", cust[0], people[0], "2027-01-08", "Open"],
    ["Intro call", "Call", cust[11], people[3], "2026-12-22", "Done"],
  ]),
  quotes: t(["id", "customer", "total", "valid", "status", "owner"], [
    ["Q-1041", cust[0], 48000, "2027-01-20", "Sent", people[0]],
    ["Q-1042", cust[1], 26000, "2027-01-15", "Draft", people[1]],
    ["Q-1043", cust[2], 92000, "2027-02-01", "Sent", people[2]],
    ["Q-1044", cust[9], 41000, "2027-01-25", "Accepted", people[6]],
    ["Q-1045", cust[3], 22000, "2026-12-20", "Expired", people[3]],
    ["Q-1046", cust[4], 37000, "2027-02-05", "Sent", people[0]],
  ]),
  orders: t(["id", "customer", "total", "date", "status", "owner"], [
    ["SO-2201", cust[6], 64000, "2026-12-10", "Confirmed", people[1]],
    ["SO-2202", cust[10], 28000, "2026-12-18", "Confirmed", people[7]],
    ["SO-2203", cust[2], 41500, "2026-12-05", "Fulfilled", people[2]],
    ["SO-2204", cust[0], 18200, "2026-11-28", "Fulfilled", people[0]],
    ["SO-2205", cust[4], 12600, "2026-12-21", "Pending", people[0]],
    ["SO-2206", cust[9], 9800, "2026-12-22", "Pending", people[6]],
    ["SO-2207", cust[1], 15400, "2026-11-19", "Fulfilled", people[1]],
  ]),
  invoices: t(["id", "customer", "amount", "issued", "due", "status"], [
    ["INV-3301", cust[6], 32000, "2026-12-10", "2027-01-09", "Open"],
    ["INV-3302", cust[2], 41500, "2026-12-05", "2027-01-04", "Open"],
    ["INV-3303", cust[0], 18200, "2026-11-28", "2026-12-28", "Open"],
    ["INV-3304", cust[3], 11000, "2026-10-30", "2026-11-29", "Overdue"],
    ["INV-3305", cust[1], 15400, "2026-11-19", "2026-12-19", "Overdue"],
    ["INV-3306", cust[4], 24500, "2026-11-02", "2026-12-02", "Paid"],
    ["INV-3307", cust[10], 28000, "2026-12-18", "2027-01-17", "Draft"],
    ["INV-3308", cust[9], 9800, "2026-10-15", "2026-11-14", "Paid"],
    ["INV-3309", cust[6], 32000, "2026-11-10", "2026-12-10", "Paid"],
    ["INV-3310", cust[2], 27000, "2026-10-22", "2026-11-21", "Paid"],
  ]),
  bills: t(["id", "vendor", "amount", "due", "category", "status"], [
    ["B-771", "Cloudline Hosting", 4200, "2027-01-05", "Infrastructure", "Open"],
    ["B-772", "Northgate Offices", 9500, "2027-01-01", "Rent", "Open"],
    ["B-773", "Ledgerly Accounting", 1800, "2026-12-20", "Professional", "Overdue"],
    ["B-774", "Pulse Insurance", 2600, "2027-01-15", "Insurance", "Open"],
    ["B-775", "Stackwise Tools", 3100, "2026-12-12", "Software", "Paid"],
    ["B-776", "AdLantern", 5400, "2026-12-08", "Marketing", "Paid"],
  ]),
  expenses: t(["date", "who", "category", "note", "amount", "status"], [
    ["2026-12-22", people[0], "Travel", "Client visit, Halcyon", 640, "Approved"],
    ["2026-12-21", people[3], "Meals", "Team dinner", 212, "Pending"],
    ["2026-12-19", people[1], "Software", "Design plugin licence", 99, "Approved"],
    ["2026-12-18", people[5], "Travel", "Conference flights", 1180, "Pending"],
    ["2026-12-15", people[2], "Equipment", "External monitor", 349, "Approved"],
    ["2026-12-14", people[6], "Meals", "Client lunch", 128, "Reimbursed"],
    ["2026-12-09", people[4], "Training", "Course fee", 450, "Reimbursed"],
    ["2026-12-03", people[7], "Travel", "Rail tickets", 86, "Rejected"],
  ]),
  employees: t(["name", "role", "team", "email", "started", "status"], [
    [people[0], "Head of Sales", "Sales", "maya@acme.example", "2024-03-04", "Active"],
    [people[1], "Account Executive", "Sales", "arjun@acme.example", "2024-06-17", "Active"],
    [people[2], "Customer Success Lead", "Success", "sofia@acme.example", "2024-01-22", "Active"],
    [people[3], "Operations Manager", "Operations", "liam@acme.example", "2023-09-11", "Active"],
    [people[4], "Engineer", "Product", "priya@acme.example", "2025-02-03", "Active"],
    [people[5], "Designer", "Product", "tomas@acme.example", "2025-04-14", "On leave"],
    [people[6], "Finance Manager", "Finance", "hana@acme.example", "2024-10-01", "Active"],
    [people[7], "Support Engineer", "Success", "ben@acme.example", "2025-08-25", "Active"],
  ]),
  leave: t(["who", "kind", "from", "to", "days", "status"], [
    [people[5], "Parental", "2026-12-15", "2027-02-15", 40, "Approved"],
    [people[1], "Annual", "2027-01-05", "2027-01-09", 5, "Pending"],
    [people[4], "Sick", "2026-12-17", "2026-12-18", 2, "Approved"],
    [people[2], "Annual", "2027-02-01", "2027-02-05", 5, "Pending"],
    [people[7], "Annual", "2026-12-29", "2026-12-31", 3, "Approved"],
  ]),
  products: t(["sku", "name", "category", "stock", "reorder", "price", "bin"], [
    ["SKU-1001", "Control board v3", "Electronics", 142, 60, 48, "A-01-2"],
    ["SKU-1002", "Aluminium housing", "Enclosures", 38, 50, 22, "B-03-1"],
    ["SKU-1003", "Li-ion cell 18650", "Power", 920, 400, 3.4, "C-02-4"],
    ["SKU-1004", "Sensor module", "Electronics", 12, 40, 17.5, "A-01-5"],
    ["SKU-1005", "Cable harness, 1m", "Cabling", 260, 100, 6.2, "D-04-3"],
    ["SKU-1006", "Display 4.3in", "Electronics", 74, 30, 31, "A-02-1"],
    ["SKU-1007", "Gasket kit", "Enclosures", 18, 25, 4.8, "B-03-3"],
    ["SKU-1008", "Charger 30W", "Power", 310, 120, 12.5, "C-01-1"],
    ["SKU-1009", "Packaging carton", "Packaging", 1450, 500, 0.9, "E-01-1"],
    ["SKU-1010", "Firmware flash jig", "Tooling", 6, 4, 220, "F-01-1"],
  ]),
  purchase: t(["id", "supplier", "items", "total", "eta", "status"], [
    ["PO-501", "Voltaic Components", 6, 12400, "2027-01-08", "Ordered"],
    ["PO-502", "Alloy & Co.", 2, 3800, "2026-12-30", "In transit"],
    ["PO-503", "Sentinel Sensors", 1, 2100, "2027-01-14", "Draft"],
    ["PO-504", "Packwell", 3, 1250, "2026-12-20", "Received"],
    ["PO-505", "Voltaic Components", 4, 8900, "2026-12-12", "Received"],
  ]),
  projects: t(["name", "client", "owner", "budget", "spent", "progress", "status", "due"], [
    ["Website rebuild", cust[7], people[5], 42000, 31000, 74, "In progress", "2027-01-31"],
    ["Mobile app v2", cust[0], people[4], 96000, 52000, 55, "In progress", "2027-03-15"],
    ["Brand refresh", cust[11], people[5], 18000, 18900, 100, "Done", "2026-12-12"],
    ["Data warehouse", cust[6], people[4], 120000, 88000, 68, "At risk", "2027-02-20"],
    ["Onboarding portal", cust[2], people[7], 36000, 9000, 22, "In progress", "2027-04-10"],
    ["Compliance audit", cust[4], people[6], 24000, 4000, 15, "Planned", "2027-05-01"],
  ]),
  timesheets: t(["date", "who", "project", "hours", "billable", "note"], [
    ["2026-12-22", people[4], "Mobile app v2", 7.5, "Yes", "Offline sync"],
    ["2026-12-22", people[5], "Website rebuild", 6, "Yes", "Landing templates"],
    ["2026-12-22", people[7], "Onboarding portal", 5, "Yes", "Auth flow"],
    ["2026-12-21", people[4], "Data warehouse", 8, "Yes", "Pipeline tuning"],
    ["2026-12-21", people[3], "Internal", 3, "No", "Planning"],
    ["2026-12-21", people[5], "Brand refresh", 4.5, "Yes", "Final assets"],
    ["2026-12-19", people[4], "Mobile app v2", 7, "Yes", "Push notifications"],
    ["2026-12-19", people[7], "Internal", 2, "No", "Docs"],
  ]),
  tickets: t(["id", "subject", "customer", "priority", "assignee", "opened", "status"], [
    ["T-881", "Checkout page returns 500", cust[11], "Urgent", "Unassigned", "2026-12-25", "Open"],
    ["T-880", "Cannot export report", cust[0], "High", people[7], "2026-12-23", "Open"],
    ["T-879", "SSO login loop", cust[6], "Urgent", people[4], "2026-12-23", "In progress"],
    ["T-878", "Invoice PDF missing logo", cust[2], "Low", people[7], "2026-12-22", "Open"],
    ["T-877", "Webhook retries failing", cust[10], "High", people[4], "2026-12-21", "In progress"],
    ["T-876", "Add seats to plan", cust[9], "Normal", people[2], "2026-12-20", "Resolved"],
    ["T-875", "Slow dashboard load", cust[1], "Normal", people[7], "2026-12-18", "Open"],
    ["T-874", "Data import question", cust[4], "Low", people[2], "2026-12-16", "Resolved"],
  ]),
  documents: t(["name", "kind", "owner", "updated", "size"], [
    ["Master services agreement.pdf", "Contract", people[6], "2026-12-18", "412 KB"],
    ["Q4 board update.pptx", "Presentation", people[0], "2026-12-15", "3.1 MB"],
    ["Employee handbook.pdf", "Policy", people[3], "2026-11-02", "1.2 MB"],
    ["Pricing sheet 2027.xlsx", "Spreadsheet", people[0], "2026-12-20", "88 KB"],
    ["Security questionnaire.docx", "Compliance", people[4], "2026-12-09", "230 KB"],
  ]),
  // SaaS pack
  subscriptions: t(["account", "plan", "seats", "mrr", "status", "renews"], [
    [cust[0], "Scale", 40, 3200, "Active", "2027-02-11"],
    [cust[1], "Growth", 18, 1440, "Active", "2027-05-03"],
    [cust[2], "Scale", 65, 5200, "Active", "2027-01-20"],
    [cust[3], "Growth", 22, 1760, "Past due", "2027-01-08"],
    [cust[4], "Scale", 38, 3040, "Active", "2027-07-14"],
    [cust[5], "Starter", 5, 245, "Trial", "2027-01-09"],
    [cust[6], "Enterprise", 120, 9600, "Active", "2027-08-29"],
    [cust[8], "Growth", 9, 720, "Cancelled", "2026-11-17"],
    [cust[9], "Growth", 14, 1120, "Active", "2027-09-09"],
    [cust[10], "Scale", 31, 2480, "Active", "2027-10-21"],
  ]),
  plans: plans.map(([plan, price, seats, subscribers, status]) => ({ plan, price, seats, subscribers, mrr: price * subscribers, status })),
  // Services pack
  retainers: t(["client", "scope", "hours", "used", "monthly", "status"], [
    [cust[7], "Design & brand support", 40, 31, 6400, "Active"],
    [cust[0], "Product engineering", 120, 126, 18000, "Over"],
    [cust[11], "Marketing site care", 20, 8, 2800, "Active"],
    [cust[4], "Compliance advisory", 30, 29, 5400, "Active"],
    [cust[9], "Analytics support", 16, 4, 2400, "Paused"],
  ]),
  utilisation: t(["name", "role", "capacity", "booked", "billable", "rate"], [
    [people[4], "Engineer", 160, 152, 140, 150],
    [people[5], "Designer", 160, 96, 84, 130],
    [people[7], "Support Engineer", 160, 120, 70, 95],
    [people[1], "Account Executive", 160, 60, 20, 110],
    [people[6], "Finance Manager", 160, 48, 12, 120],
  ]),
  // Manufacturing pack
  boms: t(["code", "product", "components", "revision", "cost", "status"], [
    ["BOM-100", "Sensor hub", 14, "C", 71.4, "Released"],
    ["BOM-101", "Gateway unit", 22, "B", 118.9, "Released"],
    ["BOM-102", "Handheld scanner", 31, "A", 164.2, "In review"],
    ["BOM-103", "Charging dock", 9, "D", 28.6, "Released"],
    ["BOM-104", "Sensor hub lite", 11, "A", 52.1, "Draft"],
  ]),
  workorders: t(["id", "product", "qty", "line", "start", "due", "progress", "status"], [
    ["WO-3101", "Sensor hub", 500, "Line 1", "2026-12-15", "2026-12-30", 82, "In progress"],
    ["WO-3102", "Gateway unit", 200, "Line 2", "2026-12-20", "2027-01-10", 35, "In progress"],
    ["WO-3103", "Charging dock", 800, "Line 3", "2026-12-08", "2026-12-23", 100, "Done"],
    ["WO-3104", "Handheld scanner", 150, "Line 2", "2027-01-11", "2027-01-30", 0, "Scheduled"],
    ["WO-3105", "Sensor hub", 300, "Line 1", "2027-01-02", "2027-01-14", 0, "Scheduled"],
    ["WO-3106", "Gateway unit", 100, "Line 2", "2026-12-18", "2026-12-24", 60, "Delayed"],
  ]),
  quality: t(["id", "workorder", "check", "sample", "defects", "inspector", "status"], [
    ["QC-901", "WO-3101", "Solder joints", 50, 1, people[3], "Passed"],
    ["QC-902", "WO-3101", "Burn-in 24h", 20, 0, people[3], "Passed"],
    ["QC-903", "WO-3103", "Final inspection", 80, 0, people[3], "Passed"],
    ["QC-904", "WO-3102", "Enclosure fit", 30, 4, people[7], "Failed"],
    ["QC-905", "WO-3106", "Firmware flash", 25, 0, people[7], "Pending"],
  ]),
  // Startup pack
  holders: t(["holder", "kind", "shares", "invested"], [
    ["Maya Chen", "Founder", 4200000, 0],
    ["Arjun Rao", "Founder", 3600000, 0],
    ["Employee option pool", "Pool", 1000000, 0],
    ["Northfield Ventures", "Investor", 1200000, 1800000],
    ["Angel syndicate", "Investor", 600000, 900000],
  ]),
  investors: t(["firm", "partner", "cheque", "stage", "notes"], [
    ["Lumen Capital", "Ines Duarte", 500000, "Closed", "Signed, wire expected in January"],
    ["Harbor Angels", "Tom Wicks", 250000, "Closed", "Existing angel, pro-rata"],
    ["Keystone Partners", "Dana Ocampo", 1000000, "Term sheet", "Wants a board observer seat"],
    ["Atlas Growth", "Ravi Shah", 600000, "Diligence", "Asked for cohort and churn data"],
    ["Fernhill VC", "Lena Holm", 400000, "Meeting", "Second meeting with both founders"],
    ["Quarry Fund", "Mo Adeyemi", 250000, "Meeting", "Likes the retention numbers"],
    ["Sable Ventures", "Priya Kapoor", 500000, "Intro", "Warm intro via Northfield"],
    ["Polar Seed", "Jonas Lind", 300000, "Intro", "Waiting on deck feedback"],
    ["Vantage Labs", "Cora Bell", 250000, "Researching", "Thesis fit: vertical SaaS"],
    ["Meridian Angels", "Sam Ortiz", 150000, "Researching", "Check for conflicts with a competitor"],
  ]),
  hires: t(["role", "team", "start", "multiplier", "status"], [
    ["Senior engineer", "Product", "2027-01-15", 1.3, "Offer out"],
    ["Account executive", "Sales", "2027-02-01", 1.1, "Interviewing"],
    ["Customer success manager", "Success", "2027-02-15", 0.9, "Interviewing"],
    ["Product designer", "Product", "2027-03-01", 1, "Sourcing"],
    ["Senior engineer", "Product", "2027-03-15", 1.3, "Sourcing"],
    ["Head of product", "Product", "2027-04-01", 1.8, "Sourcing"],
    ["Account executive", "Sales", "2027-05-01", 1.1, "Planned"],
    ["Growth marketer", "Marketing", "2027-06-01", 1, "Planned"],
    ["Data engineer", "Product", "2027-07-01", 1.3, "Planned"],
  ]),
}

const k = (a: number[]) => a.map((v) => v * 1000)
/** Twelve months of history, Jan to Dec. The last point of any series that also has a live figure is replaced by it (see trend()). */
export const SERIES = {
  months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  revenue: k([118, 126, 131, 129, 142, 151, 149, 163, 171, 178, 186, 197]),
  expenses: k([96, 99, 104, 107, 108, 114, 118, 121, 125, 129, 131, 138]),
  cash: k([238, 251, 266, 279, 296, 318, 331, 349, 366, 381, 398, 412]),
  ar: k([61, 66, 72, 70, 78, 84, 91, 88, 97, 104, 111, 118]),
  pipeline: k([210, 232, 225, 248, 270, 262, 291, 305, 322, 340, 352, 365]),
  customers: [3, 3, 4, 4, 5, 5, 5, 6, 6, 7, 7, 7],
  tickets: [9, 7, 8, 6, 7, 9, 8, 6, 5, 6, 5, 5],
  mrr: [...[41, 43, 44, 47, 50, 52, 55, 57, 61, 64, 66].map((v) => v * 1000), PLANS_MRR],
  churn: [3.1, 2.8, 3.4, 2.6, 2.9, 2.4, 2.7, 2.2, 2.5, 2.1, 2.3, 1.9],
  // Hub series: history that has no table behind it. Hubs replace the latest months with live figures where rows exist.
  orders: k([61, 58, 72, 69, 80, 77, 91, 88, 96, 104, 0, 0]),
  resolveHrs: [31, 29, 33, 27, 26, 28, 24, 25, 22, 21, 22, 19],
  csat: [88, 87, 89, 90, 88, 91, 92, 91, 93, 92, 94, 94],
  defects: [3.4, 3.1, 3.6, 2.9, 3.0, 2.6, 2.8, 2.4, 2.5, 2.2, 2.3, 2.1],
  /** project cost of one working day, in dollars: a project's start is its due date minus budget / rate days */
  projectRate: 600,
  storageGb: 5,
  storageBaseMb: 2400,
}
/** Deterministic 0..1 pseudo-noise so seeded grids look organic but never change between loads. */
export const wave = (i: number, j: number) => ((i * 7 + j * 13 + i * j * 3) % 11) / 10
/** Retention by monthly signup cohort (rows) over months since signup (columns), in percent. */
export const COHORTS = {
  labels: ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  rows: Array.from({ length: 6 }, (_, c) => Array.from({ length: 6 - c }, (_, m) => Math.round(100 * Math.pow(0.955 + wave(c, 1) * 0.02, m)))),
}
/** A series' history ending in today's live value, so a card's sparkline and its figure always agree. */
export const trend = (hist: number[], now: number) => [...hist.slice(0, 11), now]
export const pctChange = (a: number[]) => { const p = a.at(-2) ?? 0; return p ? ((a.at(-1)! - p) / p) * 100 : 0 }
