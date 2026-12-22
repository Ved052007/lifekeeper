import Link from "next/link"
import { FileText, CreditCard, Receipt, Clock, BellRing } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"

export interface OverviewStatsData {
  totalDocuments: number
  activeSubscriptions: number
  upcomingPayments: number
  upcomingPaymentsAmount: string
  expiringWarranties: number
  pendingReminders: number
}

export function DashboardStats({ stats, loading = false }: { stats?: OverviewStatsData; loading?: boolean }) {
  const metrics = [
    { label: "Documents", value: stats?.totalDocuments ?? 0, icon: FileText, href: "/documents" },
    { label: "Active recurring plans", value: stats?.activeSubscriptions ?? 0, icon: CreditCard, href: "/subscriptions" },
    { label: "Unpaid bills through 30 days", value: stats?.upcomingPaymentsAmount || "—", icon: Receipt, href: "/records?tab=bills" },
    { label: "Expiring warranties", value: stats?.expiringWarranties ?? 0, icon: Clock, href: "/records?tab=warranties" },
    { label: "Pending reminders", value: stats?.pendingReminders ?? 0, icon: BellRing, href: "/reminders" },
  ] as const

  return (
    <div className="archive-ledger grid-cols-2 xl:grid-cols-5" aria-busy={loading}>
      {metrics.map(({ label, value, icon: Icon, href }) => (
        <Link key={label} href={href} className="group grid content-start gap-3 px-4 py-4 last:max-xl:col-span-2">
          <span className="flex items-center gap-2 text-sm text-muted-foreground group-hover:underline">
            <Icon size={15} aria-hidden="true" className="shrink-0 text-primary" />{label}
          </span>
          {loading ? <Skeleton className="h-8 w-14" /> : <span className="font-serif break-words text-2xl leading-none tabular-nums">{value}</span>}
        </Link>
      ))}
    </div>
  )
}
