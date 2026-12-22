import assert from 'node:assert/strict';

const assistant = '/api/v1/ai/assistant';
const credits = '/api/v1/provider-credits';

export async function replayPhaseOne({ request, database }) {
  const prisma = database.prisma;
  const organizationId = 'phase-zero-alpha';
  const payload = { title: 'Synthetic assistant approval', dueDate: '2034-06-30T12:00:00Z' };
  const prepare = (toolName, values, actor = 'editor', status = 200) =>
    request(assistant, { body: { action: 'prepare_tool', toolName, payload: values }, actor, status });
  const confirm = (intent, actor = 'editor', status = 200, values = intent.payload) =>
    request(assistant, { body: { action: 'confirm_tool', confirmationId: intent.id, toolName: intent.toolName, payload: values }, actor, status });
  const completed = [];
  function pass(check) { completed.push(check); console.log(check); }

  await prepare('create_reminder', payload, null, 401);
  await prepare('create_reminder', payload, 'viewer', 403);
  assert.equal(await prisma.assistantWriteIntent.count(), 0);
  const viewerRead = await request(assistant, { actor: 'viewer', body: { messages: [{ role: 'user', content: 'Show my upcoming reminders' }] } });
  assert.ok(viewerRead.message.content);
  assert.equal(viewerRead.pendingConfirmation, undefined);
  const ambiguous = await request(assistant, { actor: 'editor', body: { messages: [{ role: 'user', content: 'Remind me to check the synthetic policy.' }] } });
  assert.equal(ambiguous.pendingConfirmation, undefined);
  assert.match(ambiguous.message.content, /What date/i);
  assert.equal(await prisma.assistantWriteIntent.count(), 0);
  const generated = await request(assistant, { actor: 'editor', body: {
    messages: [{ role: 'user', content: 'Remind me to check the synthetic policy on 2034-06-30.' }],
  } });
  const intent = generated.pendingConfirmation;
  assert.ok(intent.id && intent.expiresAt);
  assert.equal(await prisma.lifeReminder.count({ where: { organizationId, title: intent.payload.title } }), 0);
  await request(assistant, { body: { action: 'confirm_tool', toolName: intent.toolName, payload: intent.payload }, actor: 'editor', status: 400 });
  await confirm(intent, 'foreign', 404);
  await confirm(intent, 'owner', 404);
  await confirm(intent, 'viewer', 403);
  await confirm(intent, 'editor', 409, { ...intent.payload, title: 'Synthetic changed arguments' });
  const initialRow = await prisma.assistantWriteIntent.findUniqueOrThrow({ where: { id: intent.id } });
  assert.equal(initialRow.consumedAt, null);
  assert.equal(initialRow.actorId, 'phase-zero-editor');
  assert.equal(initialRow.organizationId, organizationId);
  pass('Assistant roles, readable viewer responses, durable proposal and changed-argument denial');

  const replies = await Promise.all([confirm(intent), confirm(intent)]);
  const reminderId = replies[0].executionResult.citation.recordId;
  assert.ok(reminderId);
  assert.equal(replies[1].executionResult.citation.recordId, reminderId);
  assert.equal((await confirm(intent)).executionResult.citation.recordId, reminderId);
  assert.equal(await prisma.lifeReminder.count({ where: { organizationId, title: intent.payload.title } }), 1);
  pass('Simultaneous assistant accepts and a subsequent retry produced one native reminder');

  const cancelled = (await prepare('create_reminder', { ...payload, title: 'Synthetic cancellation' })).pendingConfirmation;
  await request(assistant, { body: { action: 'cancel_tool', confirmationId: cancelled.id }, actor: 'editor' });
  await confirm(cancelled, 'editor', 409);
  const expired = (await prepare('create_reminder', { ...payload, title: 'Synthetic expiration' })).pendingConfirmation;
  await prisma.assistantWriteIntent.update({ where: { id: expired.id }, data: {
    createdAt: new Date(Date.now() - 120_000), expiresAt: new Date(Date.now() - 60_000),
  } });
  await confirm(expired, 'editor', 409);
  const demoted = (await prepare('create_reminder', { ...payload, title: 'Synthetic role revocation' })).pendingConfirmation;
  await prisma.user.update({ where: { id: 'phase-zero-editor' }, data: { role: 'VIEWER' } });
  await confirm(demoted, 'editor', 403);
  await prisma.user.update({ where: { id: 'phase-zero-editor' }, data: { role: 'MEMBER' } });
  assert.equal(await prisma.lifeReminder.count({ where: { organizationId, title: { in: [cancelled.payload.title, expired.payload.title, demoted.payload.title] } } }), 0);
  pass('Cancelled, expired and revoked-role approvals did not mutate records');

  const update = { id: reminderId, recordType: 'reminder', updates: { dueDate: '2034-07-05', reminderLeadDays: 0 } };
  await prepare('update_record', update, 'foreign', 404);
  await prepare('update_record', { ...update, updates: { ...update.updates, organizationId: 'phase-zero-bravo' } }, 'editor', 400);
  const outdated = (await prepare('update_record', update)).pendingConfirmation;
  await request(`/api/v1/reminders/${reminderId}`, { method: 'PATCH', body: { dueDate: '2034-07-04' } });
  await confirm(outdated, 'editor', 409);
  assert.equal((await prisma.lifeReminder.findUniqueOrThrow({ where: { id: reminderId } })).dueDate.toISOString().slice(0, 10), '2034-07-04');
  const fresh = (await prepare('update_record', update)).pendingConfirmation;
  const edits = await Promise.all([confirm(fresh), confirm(fresh)]);
  assert.ok(edits.every(result => result.executionResult.citation.recordId === reminderId));
  const saved = await prisma.lifeReminder.findUniqueOrThrow({ where: { id: reminderId } });
  assert.equal(saved.dueDate.toISOString().slice(0, 10), '2034-07-05');
  assert.equal(saved.reminderLeadDays, 0);
  assert.equal(saved.reminderDate.getTime(), saved.dueDate.getTime());
  pass('Native update rejected stale revisions and preserved zero lead time on fresh approval');

  const now = new Date();
  const test = await prisma.aBTest.create({ data: { name: 'Synthetic experiment', description: 'Phase 1 fixture',
    createdBy: 'phase-zero-platform', variants: { create: { name: 'Synthetic variant', description: 'Fixture', provider: 'traditional', weight: 100 } } },
    include: { variants: true } });
  await prisma.aBTestResult.create({ data: { testId: test.id, variantId: test.variants[0].id, userId: 'phase-zero-editor',
    organizationId, startTime: now, endTime: now, latency: 100, tokensUsed: 10, cost: 0, success: true } });
  const metrics = `/api/v1/ai/ab-testing/metrics?testId=${test.id}`;
  for (const actor of ['owner', 'editor', 'viewer', 'foreign']) {
    await request(metrics, { actor, status: 403 });
    await request(credits, { actor, status: 403 });
  }
  const result = await request(metrics, { actor: 'platform' });
  assert.equal(result.metrics[0]?.totalRequests, 1);
  const accounts = await request(credits, { actor: 'platform' });
  assert.equal(accounts.credits.openai.status, 'unconfigured');
  assert.equal(accounts.credits.imagerouter.status, 'unconfigured');
  pass('Only the platform operator received the seeded global aggregate and provider state');
  return completed;
}
