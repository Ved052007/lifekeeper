/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LifekeeperAssistant } from '@/components/assistant/lifekeeper-assistant';

const mockInvalidate = jest.fn();
jest.mock('@clerk/nextjs', () => ({ useAuth: () => ({ isLoaded: true, userId: 'fixture' }) }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: mockInvalidate }) }));

const load = jest.fn();
const post = jest.fn();
const fetchBefore = global.fetch;
const scrollBefore = HTMLElement.prototype.scrollIntoView;
const response = (data: unknown, ok = true) => ({ ok, json: async () => data });
const message = { id: 'reply', role: 'assistant', content: 'Source found', createdAt: '2026-01-01T12:00:00Z' };
const prompt = 'Where is the invoice?';
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Send query' }));
const request = (index = 0) => JSON.parse(post.mock.calls[index][0].body);

beforeEach(() => {
  mockInvalidate.mockClear();
  post.mockReset();
  global.fetch = jest.fn(async (url, init) => {
    if (url === '/api/v1/conversations') return response({ conversations: [{ id: 'saved', title: 'Saved chat' }] });
    if (url === '/api/v1/conversations/saved') return load(init);
    if (url === '/api/v1/ai/assistant') return post(init);
    throw new Error('Unexpected request');
  });
  HTMLElement.prototype.scrollIntoView = jest.fn();
  render(<LifekeeperAssistant initialDocumentId="doc-one" initialPrompt={prompt} />);
});
afterEach(() => {
  global.fetch = fetchBefore;
  HTMLElement.prototype.scrollIntoView = scrollBefore;
});

test('scopes the request, links to the precise source and distinguishes an unsaved reply', async () => {
  const spanId = 'b'.repeat(64);
  const citation = { type: 'document', documentId: 'doc-one', documentName: 'invoice.pdf', start: 0,
    end: 31, spanId, pageNumber: 7, url: 'https://example.invalid' };
  post.mockResolvedValueOnce(response({ success: true, saved: false, message: { ...message, citations: [citation] } }));
  submit();
  expect(request()).toEqual({ documentId: 'doc-one', messages: [{ role: 'user', content: prompt }] });
  const link = await screen.findByRole('link', { name: /invoice.pdf · p. 7/ });
  expect(link.getAttribute('href')).toBe('/documents/doc-one?span=' + spanId + '&start=0&end=31#source-passage');
  expect(screen.getByText(/reply was not saved/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'New conversation' }));
  expect(screen.queryByText(/reply was not saved/)).toBeNull();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'New request' } });
  post.mockResolvedValueOnce(response({ success: true, saved: true, message }));
  submit();
  await screen.findByText(message.content);
  expect(request(1)).toEqual({ messages: [{ role: 'user', content: 'New request' }] });
});

test('retries the failed turn without duplicating the prompt or losing document scope', async () => {
  post.mockResolvedValueOnce(response({ error: 'Service unavailable' }, false))
    .mockResolvedValueOnce(response({ success: true, saved: true, message }));
  submit();
  await screen.findByText('Service unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText(message.content);
  expect(request(1)).toEqual(request());
  expect(screen.getAllByText(prompt)).toHaveLength(1);
  expect(screen.queryByText('Service unavailable')).toBeNull();
});

test('stop aborts the in-flight request and ignores a late response', async () => {
  let finish!: (result: unknown) => void;
  post.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  submit();
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  expect(post.mock.calls[0][0].signal.aborted).toBe(true);
  await act(async () => finish(response({ success: true, saved: true, message })));
  expect(screen.queryByText(message.content)).toBeNull();
  expect(screen.queryByText('Checking your sources…')).toBeNull();
});

const pendingConfirmation = { id: 'proposal', title: 'Invoice reminder', description: 'Pay in April',
  toolName: 'create_reminder', payload: { title: 'Invoice' }, expiresAt: '2099-04-01T00:00:00Z', status: 'pending' };
const propose = async () => {
  post.mockResolvedValueOnce(response({ success: true, saved: true, conversationId: 'first',
    message: { ...message, pendingConfirmation } }));
  submit();
  const button = await screen.findByRole('button', { name: 'Confirm & Execute' });
  expect(post).toHaveBeenCalledTimes(1);
  return button;
};

test('confirmation needs explicit action and execution evidence', async () => {
  const button = await propose();
  post.mockResolvedValueOnce(response({ error: 'Expired proposal' }, false));
  fireEvent.click(button);
  await screen.findByText('Expired proposal');
  expect(screen.queryByText('confirmed')).toBeNull();
  expect(mockInvalidate).not.toHaveBeenCalled();
  post.mockResolvedValueOnce(response({ success: true, message: { ...message, id: 'done', content: 'Reminder created' } }));
  fireEvent.click(button);
  await screen.findByText('Reminder created');
  expect(request(2)).toMatchObject({ action: 'confirm_tool', confirmationId: 'proposal', conversationId: 'first' });
  expect(screen.getByText('confirmed')).toBeTruthy();
  await waitFor(() => expect(mockInvalidate).toHaveBeenCalled());
});

test('late confirmation cannot insert a previous conversation into a new chat', async () => {
  const button = await propose();
  let finish!: (result: unknown) => void;
  post.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  fireEvent.click(button);
  fireEvent.click(screen.getByRole('button', { name: 'New conversation' }));
  await act(async () => finish(response({ success: true, message: { ...message, id: 'done', content: 'Prior reminder created' } })));
  expect(screen.queryByText('Prior reminder created')).toBeNull();
});

test('a delayed history response cannot replace a new conversation', async () => {
  let finish!: (result: unknown) => void;
  load.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  fireEvent.click(await screen.findByRole('button', { name: 'Saved chat' }));
  fireEvent.click(screen.getByRole('button', { name: 'New conversation' }));
  await act(async () => finish(response({ conversation: { messages: [message] } })));
  expect(screen.queryByText(message.content)).toBeNull();
});

test('history restores document scope and prevents replaying a completed approval', async () => {
  load.mockResolvedValueOnce(response({ conversation: { messages: [
    { ...message, documentId: 'saved-doc', pendingConfirmation: { ...pendingConfirmation, status: 'confirmed' } },
    { ...message, id: 'result', content: 'Action completed' },
  ] } }));
  fireEvent.click(await screen.findByRole('button', { name: 'Saved chat' }));
  await screen.findByText('Action completed');
  expect(screen.queryByRole('button', { name: 'Confirm & Execute' })).toBeNull();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Find my reference' } });
  post.mockResolvedValueOnce(response({ success: true, saved: true, message: { ...message, content: 'Checked' } }));
  submit();
  await screen.findByText('Checked');
  expect(request()).toMatchObject({ documentId: 'saved-doc', conversationId: 'saved' });
});

test('a failed history load is visible even before the first chat turn', async () => {
  load.mockResolvedValueOnce(response({}, false));
  fireEvent.click(await screen.findByRole('button', { name: 'Saved chat' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Failed to load conversation');
  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
});
