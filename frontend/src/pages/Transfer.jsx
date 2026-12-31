import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { useAccount } from '../hooks/useAccount';
import { useAuth } from '../context/auth';
import { formatNaira, formatDate } from '../lib/format';
import AppShell, {
  Card,
  PageHeader,
  CheckIcon,
  Spinner,
  PageLoader,
  StatusBadge,
} from '../components/AppShell';
import { ErrorBanner, Field, SubmitButton, inputClass } from '../components/AuthLayout';

export default function Transfer() {
  const { customer } = useAuth();
  const { account: ownAccount, loading, refresh, refreshing, error } = useAccount();
  const [toAccountNumber, setToAccountNumber] = useState('');
  const [recipient, setRecipient] = useState(null);
  const [enquiryBusy, setEnquiryBusy] = useState(false);
  const [enquiryError, setEnquiryError] = useState('');
  const sequence = useRef(0);
  const [amount, setAmount] = useState('');
  const [narration, setNarration] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const storageKey = 'payment:' + customer.id;
  const [attempt, setAttempt] = useState(() =>
    JSON.parse(sessionStorage.getItem(storageKey) || 'null'),
  );
  const [review, setReview] = useState(null);
  const busy = useRef(false);

  function editNumber(e) {
    sequence.current++;
    setRecipient(null);
    setEnquiryBusy(false);
    setEnquiryError('');
    setSubmitError('');
    setToAccountNumber(e.target.value.replace(/\D/g, ''));
  }
  async function onVerify() {
    if (ownAccount.accountNumber === toAccountNumber) {
      setEnquiryError('Cannot transfer to yourself');
      return;
    }
    const current = ++sequence.current;
    setEnquiryBusy(true);
    setRecipient(null);
    setEnquiryError('');
    try {
      const { data } = await api.get('/accounts/name-enquiry/' + toAccountNumber);
      if (current !== sequence.current) return;
      if (data.accountNumber !== toAccountNumber) throw new Error('Account mismatch');
      setRecipient(data);
    } catch (err) {
      if (current === sequence.current)
        setEnquiryError(err.response?.data?.message || 'Could not verify recipient. Try again.');
    } finally {
      if (current === sequence.current) setEnquiryBusy(false);
    }
  }
  function onSubmit(e) {
    e.preventDefault();
    if (recipient?.accountNumber !== toAccountNumber || submitting || attempt) return;
    setReview({
      key: crypto.randomUUID(),
      body: { toAccountNumber, recipientName: recipient.accountName, amount, narration },
    });
  }
  function clearAttempt() {
    sessionStorage.removeItem(storageKey);
    setAttempt(null);
    setReview(null);
  }
  async function confirm() {
    if (busy.current) return;
    busy.current = true;
    const payment = attempt || review;
    setSubmitting(true);
    setSubmitError('');
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(payment));
      setAttempt(payment);
      const { data } = await api.post('/transfers', payment.body, {
        headers: { 'Idempotency-Key': payment.key },
      });
      if (!data.transaction?.reference) throw new Error('Missing receipt');
      setReceipt(data.transaction);
      clearAttempt();
      refresh();
    } catch (err) {
      const status = err.response?.status;
      if ([400, 403, 404, 409, 422].includes(status) && !attempt) {
        clearAttempt();
        setRecipient(null);
        setSubmitError(err.response.data?.message || 'Please verify the recipient again.');
      } else {
        setSubmitError('Status unknown. Check history before retrying this instruction.');
      }
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }
  if (loading) return <PageLoader label="Loading account…" />;
  const instruction = attempt || review;
  return (
    <AppShell>
      <div className="mx-auto max-w-md">
        <PageHeader title="Send money" back="/dashboard" />

        <div className="space-y-4">
          <ErrorBanner>{error}</ErrorBanner>
          {ownAccount && (
            <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <span>
                From <span className="font-mono">{ownAccount.accountNumber}</span>
              </span>
              <span className="font-semibold">
                {refreshing ? 'Updating…' : formatNaira(ownAccount.balance)}
              </span>
            </div>
          )}

          {/* Receipt (shown first so it's visible right after sending) */}
          {receipt && (
            <Card className="p-6">
              <div className="text-center">
                <StatusBadge status={receipt.status} />
                <h2 className="mt-4 font-semibold">
                  {receipt.status === 'SUCCESS'
                    ? 'Transfer successful'
                    : receipt.status === 'PENDING'
                      ? 'Awaiting confirmation'
                      : 'Transfer declined'}
                </h2>
                {receipt.status === 'PENDING' && (
                  <p className="mt-2 text-sm">Do not resend. Open History to check the status.</p>
                )}
                <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
                  {formatNaira(receipt.amount)}
                </p>
                <p className="mt-1 text-sm text-slate-500">Recipient · {receipt.receiverName}</p>
              </div>

              <dl className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-sm">
                <ReceiptRow label="Account" value={receipt.receiverAccountNumber} mono />
                <ReceiptRow
                  label="Type"
                  value={receipt.type.replace('_', ' ').toLowerCase()}
                  capitalize
                />
                <ReceiptRow label="Time" value={formatDate(receipt.createdAt)} />
                <ReceiptRow label="Reference" value={receipt.reference} mono small />
              </dl>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <Link
                  to="/dashboard"
                  className="flex h-12 items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/20"
                >
                  Dashboard
                </Link>
                <Link
                  to="/history"
                  className="flex h-12 items-center justify-center rounded-xl bg-emerald-800 text-sm font-semibold text-white hover:bg-emerald-900 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/30"
                >
                  View history
                </Link>
              </div>
            </Card>
          )}

          {!receipt && instruction && (
            <Card className="space-y-5 p-6">
              <h2 className="text-xl font-semibold">
                {attempt && !submitting ? 'Check interrupted transfer' : 'Review transfer'}
              </h2>
              <p className="text-3xl font-semibold">{formatNaira(instruction.body.amount)}</p>
              <dl className="space-y-3">
                <ReceiptRow label="Recipient" value={instruction.body.recipientName} />
                <ReceiptRow label="Account" value={instruction.body.toAccountNumber} mono />
                <ReceiptRow label="Narration" value={instruction.body.narration || '—'} />
              </dl>
              <ErrorBanner>{submitError}</ErrorBanner>
              {attempt && !submitting && (
                <p className="text-sm">
                  Check{' '}
                  <Link className="underline" to="/history">
                    History
                  </Link>{' '}
                  first. Retrying uses the original payment key and can complete a transfer that
                  never reached the server.
                </p>
              )}
              <SubmitButton type="button" busy={submitting} busyText="Sending…" onClick={confirm}>
                {attempt ? 'Retry same instruction' : 'Confirm transfer'}
              </SubmitButton>
              {!submitting && (
                <button
                  className="w-full font-semibold text-emerald-800"
                  onClick={() => {
                    if (attempt) clearAttempt();
                    else setReview(null);
                  }}
                >
                  {attempt ? 'Dismiss after checking history' : 'Edit details'}
                </button>
              )}
            </Card>
          )}
          {!instruction && !receipt && ownAccount && (
            <Card className="p-6">
              <form onSubmit={onSubmit} className="space-y-5">
                {ownAccount.demoRecipient && (
                  <p className="text-sm text-slate-600">
                    Practice recipient · <strong>{ownAccount.demoRecipient}</strong>
                  </p>
                )}
                <div>
                  <div className="flex items-end gap-2">
                    <Field
                      className="min-w-0 flex-1"
                      label="Recipient account number"
                      required
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="10-digit account number"
                      inputClassName="font-mono tracking-wide"
                      value={toAccountNumber}
                      onChange={editNumber}
                    />
                    <button
                      type="button"
                      onClick={onVerify}
                      disabled={enquiryBusy || toAccountNumber.length !== 10}
                      className="flex h-12 w-24 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-400/40 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {enquiryBusy ? <Spinner /> : 'Verify'}
                    </button>
                  </div>

                  {enquiryError && (
                    <p role="alert" className="mt-2 text-sm text-red-600">
                      {enquiryError}
                    </p>
                  )}

                  {recipient && (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white">
                        <CheckIcon />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-emerald-900">
                          {recipient.accountName}
                        </p>
                        <p className="truncate text-xs text-emerald-800/80">{recipient.bankName}</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Amount (enabled after verification) */}
                <div>
                  <label
                    htmlFor="transfer-amount"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Amount
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-lg text-slate-400">
                      ₦
                    </span>
                    <input
                      id="transfer-amount"
                      required
                      type="number"
                      max="1000000"
                      inputMode="decimal"
                      min="1"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      disabled={!recipient}
                      className={`${inputClass} pl-9 text-lg font-semibold`}
                      placeholder="0.00"
                    />
                  </div>
                  {!recipient && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Verify the recipient to continue.
                    </p>
                  )}
                </div>

                <Field
                  label="Narration (optional)"
                  placeholder="e.g. lunch"
                  maxLength={120}
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  disabled={!recipient}
                />

                <ErrorBanner>{submitError}</ErrorBanner>

                <SubmitButton busy={submitting} busyText="Sending…" disabled={!recipient}>
                  {`Review ${amount ? formatNaira(Number(amount)) : ''}`.trim()}
                </SubmitButton>
              </form>
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function ReceiptRow({ label, value, mono, small, capitalize }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd
        className={`min-w-0 break-all text-right text-slate-900 ${mono ? 'font-mono' : ''} ${
          small ? 'text-xs leading-5' : ''
        } ${capitalize ? 'capitalize' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}
