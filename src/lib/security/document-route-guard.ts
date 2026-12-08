import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { canAccessDocument, type AccessPermission } from './access-policy';

export async function guardDocumentMutation(
  documentId: string,
  permission: AccessPermission = 'WRITE'
): Promise<NextResponse | null> {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Account unavailable' }, { status: 403 });
  }
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: { id: true, organizationId: true, uploadedById: true, deletedAt: true, sharing: true },
  });
  if (!document || document.deletedAt) {
    return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  }
  if (!canAccessDocument(user, document, permission)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  return null;
}
