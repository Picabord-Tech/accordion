import { cust } from "@/lib/seed"

/**
 * Simulated external systems. Each connector carries a seeded sample payload in the vendor's own field names;
 * `alias` says which of our columns each vendor field usually means (the mapping screen starts from it, and the user can change it).
 * Demo only: nothing is fetched.
 */
type Rec = Record<string, string | number>
export interface Obj { table: string; label: string; alias: Record<string, string>; records: Rec[]; scale?: Record<string, number> }
export interface Connector { id: string; name: string; blurb: string; scopes: string[]; hue: string; objects: Obj[] }

/** The payload as a header row plus string rows, the shape CSV parsing also produces. */
export function toTable(o: Obj) {
  const head = Object.keys(o.records[0] ?? {})
  return { head, body: o.records.map((r) => head.map((h) => String(o.scale?.[h] ? Number(r[h]) * o.scale[h] : r[h] ?? ""))) }
}

const people = ["Maya Chen", "Arjun Rao", "Sofia Alvarez", "Liam O'Connor"]

export const CONNECTORS: Connector[] = [
  {
    id: "quickbooks", name: "QuickBooks", hue: "var(--chart-2)", blurb: "Customers, invoices, bills and items from your books.",
    scopes: ["com.intuit.quickbooks.accounting (read)"],
    objects: [
      { table: "customers", label: "Customers", alias: { DisplayName: "name", GivenName: "contact", SalesRep: "owner", Active: "status", Balance: "value", CreateTime: "since" },
        records: [
          { DisplayName: cust[0], GivenName: "Dana Whitfield", SalesRep: people[0], Active: "Active", Balance: 84000, CreateTime: "2025-02-11" },
          { DisplayName: "Juniper Mills", GivenName: "Tom Reyes", SalesRep: people[1], Active: "Active", Balance: 23500, CreateTime: "2026-03-02" },
          { DisplayName: "Saltmarsh Dental", GivenName: "Iris Bloom", SalesRep: people[2], Active: "At risk", Balance: 9100, CreateTime: "2026-06-19" },
          { DisplayName: "Kestrel Logistics", GivenName: "Omar Haddad", SalesRep: people[3], Active: "Active", Balance: "n/a", CreateTime: "2026-08-30" },
          { DisplayName: "", GivenName: "No Name", SalesRep: people[0], Active: "Active", Balance: 500, CreateTime: "2026-09-01" },
          { DisplayName: "Harbor & Pine", GivenName: "Lena Ortiz", SalesRep: people[1], Active: "Active", Balance: 41200, CreateTime: "2026-10-12" },
        ] },
      { table: "invoices", label: "Invoices", alias: { DocNumber: "id", CustomerRef: "customer", TotalAmt: "amount", TxnDate: "issued", DueDate: "due", PaymentState: "status" },
        records: [
          { DocNumber: "INV-3301", CustomerRef: cust[6], TotalAmt: 32000, TxnDate: "2026-12-10", DueDate: "2027-01-09", PaymentState: "Open" },
          { DocNumber: "QB-4101", CustomerRef: "Juniper Mills", TotalAmt: 8800, TxnDate: "2026-12-14", DueDate: "2027-01-13", PaymentState: "Open" },
          { DocNumber: "QB-4102", CustomerRef: "Harbor & Pine", TotalAmt: 15250, TxnDate: "2026-11-20", DueDate: "2026-12-20", PaymentState: "Overdue" },
          { DocNumber: "QB-4103", CustomerRef: cust[2], TotalAmt: 6400, TxnDate: "2026-12-01", DueDate: "not a date", PaymentState: "Paid" },
          { DocNumber: "QB-4104", CustomerRef: cust[5], TotalAmt: 12000, TxnDate: "2026-12-18", DueDate: "2027-01-17", PaymentState: "Draft" },
        ] },
      { table: "bills", label: "Bills", alias: { DocNumber: "id", VendorRef: "vendor", Account: "category", TotalAmt: "amount", DueDate: "due", BillStatus: "status" },
        records: [
          { DocNumber: "B-771", VendorRef: "Cloudline Hosting", Account: "Infrastructure", TotalAmt: 4200, DueDate: "2027-01-05", BillStatus: "Open" },
          { DocNumber: "QB-B-90", VendorRef: "Brightside Cleaning", Account: "Office", TotalAmt: 640, DueDate: "2027-01-08", BillStatus: "Open" },
          { DocNumber: "QB-B-91", VendorRef: "Gridworks Energy", Account: "Utilities", TotalAmt: 1980, DueDate: "2026-12-30", BillStatus: "Open" },
          { DocNumber: "QB-B-92", VendorRef: "Paperplane Print", Account: "Marketing", TotalAmt: -50, DueDate: "2027-01-12", BillStatus: "Open" },
        ] },
      { table: "products", label: "Items", alias: { Sku: "sku", Name: "name", Type: "category", QtyOnHand: "stock", ReorderPoint: "reorder", UnitPrice: "price" },
        records: [
          { Sku: "SKU-1001", Name: "Control board v3", Type: "Electronics", QtyOnHand: 142, ReorderPoint: 60, UnitPrice: 48 },
          { Sku: "SKU-2001", Name: "Mounting bracket", Type: "Hardware", QtyOnHand: 500, ReorderPoint: 150, UnitPrice: 1.9 },
          { Sku: "SKU-2002", Name: "Thermal pad", Type: "Hardware", QtyOnHand: 85, ReorderPoint: 100, UnitPrice: 0.75 },
          { Sku: "SKU-2003", Name: "Fan 40mm", Type: "Cooling", QtyOnHand: 64, ReorderPoint: 30, UnitPrice: 5.2 },
        ] },
    ],
  },
  {
    id: "xero", name: "Xero", hue: "var(--chart-1)", blurb: "Contacts, sales invoices and supplier bills.",
    scopes: ["accounting.contacts.read", "accounting.transactions.read"],
    objects: [
      { table: "customers", label: "Contacts", alias: { Name: "name", FirstName: "contact", Owner: "owner", ContactStatus: "status", Outstanding: "value", UpdatedDate: "since" },
        records: [
          { Name: cust[1], FirstName: "Ravi Menon", Owner: people[1], ContactStatus: "Active", Outstanding: 52000, UpdatedDate: "2025-05-03" },
          { Name: "Bluefin Marine", FirstName: "Greta Lund", Owner: people[0], ContactStatus: "Active", Outstanding: 18300, UpdatedDate: "2026-02-14" },
          { Name: "Nimbus Bakery", FirstName: "Paolo Greco", Owner: people[2], ContactStatus: "Active", Outstanding: 7600, UpdatedDate: "2026-07-07" },
          { Name: "Tallow & Wick", FirstName: "Ines Barros", Owner: people[3], ContactStatus: "At risk", Outstanding: 3300, UpdatedDate: "2026-09-25" },
          { Name: "Orchard Row", FirstName: "Sam Patel", Owner: people[1], ContactStatus: "Active", Outstanding: "twelve", UpdatedDate: "2026-11-03" },
        ] },
      { table: "invoices", label: "Sales invoices", alias: { InvoiceNumber: "id", Contact: "customer", Total: "amount", Date: "issued", DueDate: "due", Status: "status" },
        records: [
          { InvoiceNumber: "XRO-0201", Contact: "Bluefin Marine", Total: 9400, Date: "2026-12-02", DueDate: "2027-01-01", Status: "Open" },
          { InvoiceNumber: "XRO-0202", Contact: "Nimbus Bakery", Total: 2150, Date: "2026-11-15", DueDate: "2026-12-15", Status: "Overdue" },
          { InvoiceNumber: "INV-3302", Contact: cust[2], Total: 41500, Date: "2026-12-05", DueDate: "2027-01-04", Status: "Open" },
          { InvoiceNumber: "XRO-0203", Contact: "Tallow & Wick", Total: 780, Date: "2026-12-20", DueDate: "2027-01-19", Status: "Draft" },
          { InvoiceNumber: "XRO-0204", Contact: cust[1], Total: 26000, Date: "2026-10-30", DueDate: "2026-11-29", Status: "Paid" },
        ] },
      { table: "bills", label: "Supplier bills", alias: { Reference: "id", Supplier: "vendor", AccountCode: "category", AmountDue: "amount", DueDate: "due", Status: "status" },
        records: [
          { Reference: "XB-301", Supplier: "Northgate Offices", AccountCode: "Rent", AmountDue: 9500, DueDate: "2027-02-01", Status: "Open" },
          { Reference: "XB-302", Supplier: "Fernhill Legal", AccountCode: "Professional", AmountDue: 3200, DueDate: "2027-01-10", Status: "Open" },
          { Reference: "XB-303", Supplier: "Datastream Telecom", AccountCode: "Utilities", AmountDue: 540, DueDate: "2026-12-29", Status: "Open" },
          { Reference: "B-775", Supplier: "Stackwise Tools", AccountCode: "Software", AmountDue: 3100, DueDate: "2026-12-12", Status: "Paid" },
        ] },
    ],
  },
  {
    id: "sheets", name: "Google Sheets", hue: "var(--chart-3)", blurb: "Any spreadsheet tab with a header row.",
    scopes: ["spreadsheets.readonly"],
    objects: [
      { table: "customers", label: "Sheet: Clients", alias: { Company: "name", "Contact person": "contact", "Account owner": "owner", Stage: "status", "Yearly value": "value", Joined: "since" },
        records: [
          { Company: "Wavelength Audio", "Contact person": "Kai Moreno", "Account owner": people[0], Stage: "Active", "Yearly value": "$18,000", Joined: "Mar 4, 2026" },
          { Company: "Foxglove Retail", "Contact person": "Nia Okoro", "Account owner": people[1], Stage: "Active", "Yearly value": "$22,500", Joined: "Jan 19, 2026" },
          { Company: "Marrow Kitchens", "Contact person": "Eli Stone", "Account owner": people[2], Stage: "At risk", "Yearly value": "$4,200", Joined: "Aug 8, 2026" },
          { Company: "Pelican Print", "Contact person": "Zoe Hart", "Account owner": people[3], Stage: "Active", "Yearly value": "$9,750", Joined: "Oct 21, 2026" },
          { Company: "Lumen Optics", "Contact person": "Ravi Shah", "Account owner": people[0], Stage: "Active", "Yearly value": "$31,000", Joined: "Nov 30, 2026" },
        ] },
      { table: "products", label: "Sheet: Stock", alias: { "Part no": "sku", Description: "name", Group: "category", "On hand": "stock", "Min level": "reorder", "Unit cost": "price" },
        records: [
          { "Part no": "SKU-3001", Description: "Rubber foot, set of 4", Group: "Enclosures", "On hand": 410, "Min level": 100, "Unit cost": 0.9 },
          { "Part no": "SKU-3002", Description: "Screw M3 x 8, box 100", Group: "Hardware", "On hand": 55, "Min level": 40, "Unit cost": 2.4 },
          { "Part no": "SKU-1003", Description: "Li-ion cell 18650", Group: "Power", "On hand": 920, "Min level": 400, "Unit cost": 3.4 },
          { "Part no": "SKU-3003", Description: "USB-C port", Group: "Electronics", "On hand": "many", "Min level": 20, "Unit cost": 1.1 },
        ] },
    ],
  },
  {
    id: "stripe", name: "Stripe", hue: "var(--chart-4)", blurb: "Customers and invoices from your payment account.",
    scopes: ["read_only (customers, invoices)"],
    objects: [
      { table: "customers", label: "Customers", alias: { name: "name", description: "contact", metadata_owner: "owner", delinquent: "status", balance: "value", created: "since" },
        records: [
          { name: "Drift Studio", description: "Mina Park", metadata_owner: people[1], delinquent: "Active", balance: 12400, created: "2026-04-02" },
          { name: "Ridgeline Coffee", description: "Cal Ford", metadata_owner: people[2], delinquent: "Active", balance: 5800, created: "2026-05-18" },
          { name: cust[3], description: "Marcus Bell", metadata_owner: people[3], delinquent: "At risk", balance: 67000, created: "2025-01-08" },
          { name: "Sparrow Health", description: "Ada Lim", metadata_owner: people[0], delinquent: "Active", balance: 21900, created: "2026-09-09" },
          { name: "Basil & Brine", description: "Noor Aziz", metadata_owner: people[1], delinquent: "Active", balance: 2750, created: "2026-12-01" },
        ] },
      { table: "invoices", label: "Invoices", scale: { amount_due: 0.01 }, alias: { number: "id", customer_name: "customer", amount_due: "amount", created: "issued", due_date: "due", status: "status" },
        records: [
          { number: "ST-1001", customer_name: "Drift Studio", amount_due: 240000, created: "2026-12-03", due_date: "2027-01-02", status: "Open" },
          { number: "ST-1002", customer_name: "Ridgeline Coffee", amount_due: 58000, created: "2026-12-09", due_date: "2027-01-08", status: "Paid" },
          { number: "ST-1003", customer_name: "Sparrow Health", amount_due: 410000, created: "2026-11-11", due_date: "2026-12-11", status: "Overdue" },
          { number: "INV-3301", customer_name: cust[6], amount_due: 3200000, created: "2026-12-10", due_date: "2027-01-09", status: "Open" },
          { number: "ST-1004", customer_name: "Basil & Brine", amount_due: "oops", created: "2026-12-22", due_date: "2027-01-21", status: "Draft" },
        ] },
    ],
  },
]

if (import.meta.env.DEV) {
  CONNECTORS.forEach((c) => c.objects.forEach((o) => {
    const { head } = toTable(o)
    console.assert(Object.keys(o.alias).every((k) => head.includes(k)), `connector ${c.id}/${o.table}: alias names a field missing from the payload`)
  }))
}
