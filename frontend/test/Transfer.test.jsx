// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Transfer from '../src/pages/Transfer';
import { AuthContext } from '../src/context/auth';
import api from '../src/lib/api';
vi.mock('../src/lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../src/hooks/useAccount', () => ({
  useAccount: () => ({
    account: { accountNumber: '1000000000', balance: '100.00' },
    refresh: vi.fn(),
  }),
}));
function show() {
  render(
    <MemoryRouter>
      <AuthContext.Provider value={{ customer: { id: 'test' } }}>
        <Transfer />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}
function enter(number) {
  fireEvent.change(screen.getByLabelText('Recipient account number'), {
    target: { value: number },
  });
}
function verify() {
  fireEvent.click(screen.getByText('Verify'));
}
const recipient = { data: { accountNumber: '1111111111', accountName: 'Demo' } };
beforeEach(() => {
  sessionStorage.clear();
  vi.resetAllMocks();
  show();
});
afterEach(cleanup);
it('discards a late name enquiry after the recipient number changes', async () => {
  let resolve;
  api.get.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  enter('1111111111');
  verify();
  enter('2222222222');
  await act(async () => resolve(recipient));
  expect(screen.queryByText('Demo')).toBeNull();
  expect(screen.getByLabelText('Amount').disabled).toBe(true);
});
it('keeps the payment key across a lost response and page remount', async () => {
  api.get.mockResolvedValueOnce(recipient);
  api.post.mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce({
    data: {
      transaction: {
        status: 'SUCCESS',
        reference: 'TX-test',
        receiverName: 'Demo',
        type: 'INTRA_BANK',
        amount: '50.00',
      },
    },
  });
  enter('1111111111');
  verify();
  await screen.findByText('Demo');
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '50' } });
  fireEvent.click(screen.getByText(/Review/));
  fireEvent.click(screen.getByText('Confirm transfer'));
  await screen.findByText(/Status unknown/);
  cleanup();
  show();
  fireEvent.click(screen.getByText('Retry same instruction'));
  await screen.findByText('Transfer successful');
  const [initial, retry] = api.post.mock.calls;
  expect(initial[2].headers['Idempotency-Key']).toBeTruthy();
  expect(retry).toEqual(initial);
  expect(sessionStorage.getItem('payment:test')).toBeNull();
});
