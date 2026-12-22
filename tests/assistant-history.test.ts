import { POST } from '@/app/api/v1/conversations/route';
import { PUT } from '@/app/api/v1/conversations/[id]/route';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/v1/conversations/[id]/route';

const mockUser = jest.fn();
const mockConversation = jest.fn();
const mockIntents = jest.fn();
jest.mock('@/lib/auth', () => ({ getCurrentUser: () => mockUser() }));
jest.mock('@/lib/prisma', () => ({
  prisma: {
    conversation: { findFirst: (...args: unknown[]) => mockConversation(...args) },
    assistantWriteIntent: { findMany: (...args: unknown[]) => mockIntents(...args) },
  },
}));

const read = () => GET(new NextRequest('http://localhost/api/v1/conversations/chat'), {
  params: Promise.resolve({ id: 'chat' }),
});

test('history checks the current owner and never resurrects missing, stale or consumed approvals', async () => {
  mockUser.mockResolvedValue({ id: 'owner', organizationId: 'org' });
  const ids = ['confirmed', 'cancelled', 'expired', 'pending', 'changed', 'missing'];
  const payload = { title: 'Review' };
  mockConversation.mockResolvedValue({ messages: ids.map(id => ({
    role: 'assistant', content: 'Proposal',
    pendingConfirmation: { id, toolName: 'create_reminder', status: 'pending', payload },
  })) });
  mockIntents.mockResolvedValue(ids.slice(0, -1).map(id => ({
    id, operation: 'create_reminder', payload: id === 'changed' ? {} : payload,
    consumedAt: id === 'confirmed' ? new Date() : null,
    revokedAt: id === 'cancelled' ? new Date() : null,
    expiresAt: new Date(id === 'pending' ? '2099-01-01' : '2000-01-01'),
  })));
  const res = await read();
  expect(mockConversation).toHaveBeenCalledWith({ where: { id: 'chat', userId: 'owner', organizationId: 'org' } });
  expect(mockIntents).toHaveBeenCalledWith(expect.objectContaining({
    where: { actorId: 'owner', organizationId: 'org', id: { in: ids } },
  }));
  expect(res.headers.get('cache-control')).toContain('no-store');
  const { conversation } = await res.json();
  expect(conversation.messages.map((m: { pendingConfirmation: { status: string } }) => m.pendingConfirmation.status))
    .toEqual(['confirmed', 'cancelled', 'expired', 'pending', 'unavailable', 'unavailable']);
});

test('inaccessible conversations do not trigger any approval reads', async () => {
  jest.clearAllMocks();
  mockUser.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'foreign', organizationId: 'other' });
  mockConversation.mockResolvedValueOnce(null);
  expect((await read()).status).toBe(401);
  expect((await read()).status).toBe(404);
  expect(mockIntents).not.toHaveBeenCalled();
});

test.each(['POST', 'PUT'])('%s bounds history writes and rejects client approval objects', async method => {
  mockUser.mockResolvedValue({ id: 'owner', organizationId: 'org' });
  const write = (messages: unknown, headers?: HeadersInit) => {
    const req = new NextRequest('http://localhost/api/v1/conversations', {
      method, body: JSON.stringify({ messages, revision: 0 }), headers,
    });
    return method === 'POST' ? POST(req) : PUT(req, { params: Promise.resolve({ id: 'chat' }) });
  };
  expect((await write([], { 'content-length': '4000000' })).status).toBe(413);
  expect((await write([null])).status).toBe(400);
  expect((await write([{ role: 'assistant', content: 'Review', pendingConfirmation: { id: 'fake' } }])).status).toBe(400);
  expect((await write(Array(501).fill({ role: 'user', content: 'sample' }))).status).toBe(400);
});
