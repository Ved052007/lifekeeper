import Link from "next/link"
import { ArrowUpRight, ListChecks, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"

export function DashboardWelcome({ greeting, pendingCount, totalDocuments, onUploadClick }: {
  greeting?: string
  pendingCount?: number
  totalDocuments?: number
  onUploadClick: () => void
}) {
  return (
    <div className="archive-page-heading">
      <div className="min-w-0 space-y-2">
        <h1>Overview</h1>
        {greeting && totalDocuments !== undefined && (
          <p className="text-sm text-muted-foreground">
            {greeting}. {totalDocuments === 0
              ? "Your document vault is empty."
              : `${totalDocuments} ${totalDocuments === 1 ? "document" : "documents"} in the vault.`}
            {typeof pendingCount === "number" && pendingCount > 0 && (
              <> <Link href="/reminders" className="font-medium text-primary underline underline-offset-4">{pendingCount} pending {pendingCount === 1 ? "reminder" : "reminders"}</Link></>
            )}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" className="min-h-10 shadow-none">
          <Link href="/records/actions"><ListChecks aria-hidden="true" /> Open Action Center</Link>
        </Button>
        <Button asChild variant="outline" className="min-h-10 shadow-none">
          <Link href="/chat">Ask assistant <ArrowUpRight aria-hidden="true" /></Link>
        </Button>
        <Button onClick={onUploadClick} className="min-h-10 shadow-none">
          <Plus aria-hidden="true" /> Upload document
        </Button>
      </div>
    </div>
  )
}
