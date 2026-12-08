import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { processingTransaction } from '@/lib/documents/processing-state';
import { relationAllowed, type GraphChange, type GraphItem, type GraphKey, type GraphKind, type RelationType } from './contracts';
import { assetSuggestions, ensureNode, findGraphItems, nodeFor, nodeItem, nodeSelect, visibleNode } from './entities';

export class GraphError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export function searchGraph(organizationId: string, kind: GraphKind, search: string) {
  return findGraphItems(prisma, organizationId, kind, { search });
}

async function requireItem(db: Prisma.TransactionClient, organizationId: string, key: GraphKey) {
  const [item] = await findGraphItems(db, organizationId, key.kind, { id: key.id });
  if (!item) throw new GraphError('Record is unavailable.', 404);
  return item;
}

const keyString = ({ kind, id }: GraphKey) => `${kind}:${id}`;

export async function readGraph(organizationId: string, key: GraphKey, after?: string) {
  const [item, node, evidencePack] = await Promise.all([
    requireItem(prisma, organizationId, key),
    prisma.lifeGraphNode.findFirst({ where: nodeFor(organizationId, key), select: { id: true } }),
    key.kind === 'EVIDENCE_COLLECTION' ? prisma.lifeEvidencePack.findUnique({
      where: { organizationId_collectionId: { organizationId, collectionId: key.id } }, select: { collectionId: true },
    }) : null,
  ]);
  const neighbors: Prisma.LifeGraphEdgeWhereInput = {
    organizationId, OR: [{ fromId: node?.id }, { toId: node?.id }],
  };
  const [connections, suggestions] = await Promise.all([
    node ? prisma.lifeGraphEdge.findMany({
      where: { ...neighbors, removedAt: null, id: after ? { gt: after } : undefined, from: visibleNode, to: visibleNode },
      select: { id: true, type: true, fromId: true, from: { select: nodeSelect }, to: { select: nodeSelect } },
      orderBy: { id: 'asc' }, take: 31,
    }) : [],
    key.kind === 'ASSET' && !after ? assetSuggestions(prisma, organizationId, key.id) : [],
  ]);

  // Check only candidate endpoints. A removed link suppresses the original suggestion even after reload.
  const existing = new Set<string>();
  if (node && suggestions.length) {
    const candidateNodes = await prisma.lifeGraphNode.findMany({
      where: { organizationId, OR: suggestions.map(({ item }) => nodeFor(organizationId, item)) },
      select: { id: true },
    });
    if (candidateNodes.length) {
      const ids = candidateNodes.map(candidate => candidate.id);
      const rows = await prisma.lifeGraphEdge.findMany({ where: { ...neighbors, AND: [{ OR: [{ fromId: { in: ids } }, { toId: { in: ids } }] }] },
        select: { fromId: true, from: { select: nodeSelect }, to: { select: nodeSelect } },
      });
      for (const row of rows) existing.add(keyString(nodeItem(row.fromId === node.id ? row.to : row.from)));
    }
  }
  return {
    item,
    evidencePackId: evidencePack?.collectionId ?? null,
    connections: connections.slice(0, 30).map(edge => ({ id: edge.id, type: edge.type, item: nodeItem(edge.fromId === node?.id ? edge.to : edge.from) })),
    suggestions: suggestions.filter(suggestion => !existing.has(keyString(suggestion.item))),
    next: connections.length > 30 ? connections[29].id : null,
  };
}

function validateType(type: RelationType, source: GraphKey, target: GraphKey) {
  if (keyString(source) === keyString(target)) throw new GraphError('Choose a different record.', 400);
  if (!relationAllowed(type, source.kind, target.kind)) throw new GraphError('This relationship type does not fit the selected records.', 400);
}

export async function connectGraphItems(db: Prisma.TransactionClient, organizationId: string, source: GraphItem, target: GraphItem, type: RelationType) {
  validateType(type, source, target);
  const sourceId = await ensureNode(db, organizationId, source);
  const targetId = await ensureNode(db, organizationId, target);
  const [fromId, toId] = [sourceId, targetId].sort();
  const pair = { organizationId, fromId, toId };
  await db.lifeGraphEdge.createMany({ data: { ...pair, type }, skipDuplicates: true });
  const edge = await db.lifeGraphEdge.findUniqueOrThrow({ where: { organizationId_fromId_toId: pair } });
  if (edge.removedAt) {
    return db.lifeGraphEdge.update({ where: { id: edge.id, organizationId }, data: { removedAt: null, type }, select: { id: true, type: true } });
  }
  if (edge.type !== type) throw new GraphError('These records are already connected. Edit the existing connection to change its type.', 409);
  return { id: edge.id, type: edge.type };
}

export function changeGraph(organizationId: string, input: GraphChange) {
  return processingTransaction(prisma, async (db: Prisma.TransactionClient) => {
    const source = await requireItem(db, organizationId, input.source);
    if (input.action === 'connect' || input.action === 'create-reference') {
      const target = input.action === 'connect' ? await requireItem(db, organizationId, input.target) :
        { id: input.referenceId, kind: input.kind, label: input.label };
      validateType(input.type, source, target);
      if (input.action === 'create-reference') {
        const reference = { id: input.referenceId, organizationId, kind: input.kind, label: input.label };
        await db.lifeGraphNode.createMany({ data: reference, skipDuplicates: true });
        if (!await db.lifeGraphNode.findFirst({ where: reference, select: { id: true } })) {
          throw new GraphError('The reference changed. Reopen the picker and try again.', 409);
        }
      }
      return connectGraphItems(db, organizationId, source, target, input.type);
    }

    const node = await db.lifeGraphNode.findFirst({ where: nodeFor(organizationId, source), select: { id: true } });
    if (!node) throw new GraphError('Connection is unavailable.', 404);
    const edge = await db.lifeGraphEdge.findFirst({
      where: { id: input.edgeId, organizationId, OR: [{ fromId: node.id }, { toId: node.id }], from: visibleNode, to: visibleNode },
      select: { id: true, fromId: true, removedAt: true, from: { select: nodeSelect }, to: { select: nodeSelect } },
    });
    if (!edge || (edge.removedAt && input.action === 'change-type')) throw new GraphError('Connection is unavailable.', 404);
    if (input.action === 'change-type') validateType(input.type, source, nodeItem(edge.fromId === node.id ? edge.to : edge.from));
    if (edge.removedAt) return { id: edge.id };
    return db.lifeGraphEdge.update({
      where: { id: edge.id, organizationId },
      data: input.action === 'remove' ? { removedAt: new Date() } : { type: input.type },
      select: { id: true, type: true },
    });
  });
}
