/** @jest-environment jsdom */
import '@testing-library/jest-dom'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { fireEvent, render, screen } from '@testing-library/react'
import { VaultDocumentReview } from '@/components/documents/vault-document-review'

jest.mock('@/components/records/convert-document-dialog', () => ({ ConvertDocumentDialog: () => null }))

const originalFetch = global.fetch
afterEach(() => { global.fetch = originalFetch })

const intelligence = {
  reviewStatus: 'PENDING',
  classification: { value: 'BILL' },
  amount: { value: 650 },
  currency: { value: 'INR' },
  dueDate: { value: '2028-03-01' },
  renewalDate: { value: '2028-04-01' },
  expirationDate: { value: '2028-05-01', confidence: 1, sourceText: 'Expires May 1' },
}

function review() {
  render(<VaultDocumentReview documentId="test-doc"
    initialDocument={{ name: 'Sample.txt', analysis: { intelligence } }} />)
}

test('previews each separate seven-day alert before and after removing a deadline', () => {
  review()
  expect(screen.getByText(/payment due date .*2028-02-23/i)).toBeVisible()
  expect(screen.getByText(/renewal date .*2028-03-25/i)).toBeVisible()
  expect(screen.getByText(/expiration date .*2028-04-24/i)).toBeVisible()
  expect(screen.queryByText(/% confidence/)).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Payment Due Date'), { target: { value: '' } })
  expect(screen.getByText(/renewal date .*2028-03-25/i)).toBeVisible()
  fireEvent.change(screen.getByLabelText('Renewal Date'), { target: { value: '' } })
  expect(screen.getByLabelText('Expiration Date')).toHaveValue('2028-05-01')
  expect(screen.getByText(/expiration date .*2028-04-24/i)).toBeVisible()
})

test('reports only the new reminders when another deadline was already scheduled', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      intelligence: { ...intelligence, reviewStatus: 'APPROVED', linkedReminderId: 'r1' },
      createdReminder: { id: 'r1' }, createdReminders: [{ id: 'r1' }, { id: 'r2' }],
    }),
  })
  review()
  fireEvent.click(screen.getByRole('button', { name: 'Approve & Create Records' }))
  expect(await screen.findByText('Approved. Created 2 reminders.')).toBeVisible()
})

test('approval locks edits, leaves citations and conversion available and reports only created records', async () => {
  const approve = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      intelligence: { ...intelligence, reviewStatus: 'APPROVED', linkedReminderId: 'r1' },
      createdReminder: { id: 'r1' }, createdAsset: null,
    }),
  })
  global.fetch = approve
  review()
  expect(screen.getByLabelText('Currency')).toHaveValue('INR')
  expect(screen.getByLabelText(/Create a purchase asset/)).not.toBeChecked()
  fireEvent.click(screen.getByRole('button', { name: 'Approve & Create Records' }))
  expect(await screen.findByText('Approved. Created a reminder.')).toBeVisible()
  expect(JSON.parse(approve.mock.calls[0][1].body)).toMatchObject({
    expirationDate: '2028-05-01', renewalDate: '2028-04-01', createAsset: false,
  })
  expect(screen.getByLabelText('Expiration Date')).toHaveAttribute('readonly')
  expect(screen.getByLabelText('Currency')).toBeDisabled()
  expect(screen.queryByText('Update Approved Records')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Convert Approved Data' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Source' }))
  expect(screen.getByText(/Expires May 1/)).toBeVisible()
})


test('editing approved details is explicit, cancellable and tied to the saved review', async () => {
  const reviewedAt = '2026-12-18T00:00:00.000Z'
  const saved = { ...intelligence, reviewStatus: 'APPROVED', reviewedAt, summary: 'Original' }
  const send = jest.fn().mockResolvedValue({
    ok: true, json: async () => ({ intelligence: { ...saved, summary: 'Corrected' } }),
  })
  global.fetch = send
  render(<VaultDocumentReview documentId="test-doc" initialDocument={{ name: 'Example.txt', analysis: { intelligence: saved } }} />)
  const summary = screen.getByLabelText('Document Summary')
  fireEvent.click(screen.getByRole('button', { name: 'Edit document details' }))
  fireEvent.change(summary, { target: { value: 'Discard' } })
  fireEvent.click(screen.getByRole('button', { name: 'Cancel edits' }))
  expect(summary).toHaveValue('Original')
  expect(send).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Edit document details' }))
  fireEvent.change(summary, { target: { value: 'Corrected' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save document details' }))
  expect(await screen.findByText(/Document details saved/)).toBeVisible()
  expect(JSON.parse(send.mock.calls[0][1].body)).toMatchObject({
    previousReview: reviewedAt, createAsset: false, createReminder: false, summary: 'Corrected',
  })
  expect(summary).toHaveAttribute('readonly')
})

test('server-rendered deadline fields are read-only until the review is interactive', () => {
  const host = document.createElement('div')
  host.innerHTML = renderToString(<VaultDocumentReview documentId="test-doc"
    initialDocument={{ name: 'Sample.txt', analysis: { intelligence } }} />)
  const fields = host.querySelectorAll<HTMLInputElement>('input[type="date"]')
  expect(fields).toHaveLength(4)
  fields.forEach(input => expect(input.readOnly).toBe(true))
  review()
  expect(screen.getByLabelText('Payment Due Date')).not.toHaveAttribute('readonly')
})
