import { Link } from "react-router"
import { useData } from "@/lib/data"

/** A customer name that links to its 360 page when the customers table has that name; plain text otherwise. */
export function CustLink({ name }: { name: string }) {
  const known = useData((s) => s.rows.customers.some((c) => c.name === name))
  return known
    ? <Link to={`/crm/customers/${encodeURIComponent(name)}`} onClick={(e) => e.stopPropagation()} className="font-medium underline-offset-4 hover:underline focus-visible:underline">{name}</Link>
    : <span className="font-medium">{name}</span>
}
