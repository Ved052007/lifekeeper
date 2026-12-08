import Link from 'next/link';
import { Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { graphHref, type GraphKey } from '@/lib/life-graph/contracts';

export function ConnectionLink({ source }: { source: GraphKey }) {
  return (
    <Button asChild type="button" variant="outline" size="sm" className="min-h-10 gap-2">
      <Link href={graphHref(source)}><Link2 aria-hidden="true" className="size-4" /> Connections</Link>
    </Button>
  );
}
