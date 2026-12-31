import { useId, useState } from 'react';

import SandboxNotice from './SandboxNotice';
const BRAND = 'Mz Fintech';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[46%_1fr]">
      {/* Brand panel (desktop only) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-emerald-950 p-12 text-white lg:flex">
        <div className="relative flex items-center gap-3 text-xl font-bold tracking-tight">
          <Logo /> {BRAND}
        </div>
        <div className="mx-auto w-full max-w-md py-12">
          <div
            aria-hidden="true"
            className="balance-art relative mb-16 aspect-[1.65] w-[90%] -rotate-6 overflow-hidden rounded-3xl border border-white/25 p-8 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <Logo />
              <span className="text-xs font-medium uppercase tracking-[0.2em]">Sandbox</span>
            </div>
            <div className="absolute bottom-8">
              <p className="mb-2 text-sm text-emerald-100">Demo balance</p>
              <p className="text-4xl font-semibold tracking-tight">₦15,000.00</p>
            </div>
          </div>
          <h2 className="text-5xl leading-[1.1] font-semibold tracking-tight">
            Try a transfer.
            <br />
            <span className="text-[#b7f5a3]">Follow the funds.</span>
          </h2>
          <p className="mt-5 max-w-sm leading-7 text-emerald-100/85">
            Open a practice account, verify a recipient and trace a payment from confirmation to
            receipt.
          </p>
        </div>
        <p className="text-xs tracking-wide text-emerald-100/80">
          Mz Fintech &nbsp; / &nbsp; Developer sandbox
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-md">
          <div className="mb-10 flex items-center gap-2.5 lg:hidden">
            <Logo dark />
            <span className="text-lg font-semibold tracking-tight text-slate-900">{BRAND}</span>
          </div>

          <div className="mb-7 overflow-hidden rounded-xl">
            <SandboxNotice />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-2 text-slate-500">{subtitle}</p>}

          <div className="mt-8">{children}</div>

          {footer && <p className="mt-8 text-center text-sm text-slate-500">{footer}</p>}
        </div>
      </main>
    </div>
  );
}

export function Logo() {
  return (
    <img
      src="/favicon.svg"
      alt=""
      width="40"
      height="40"
      className="rounded-xl ring-1 ring-emerald-300/30"
    />
  );
}

export function ErrorBanner({ children }) {
  if (!children) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <svg
        viewBox="0 0 24 24"
        className="mt-0.5 h-4 w-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16h.01" />
      </svg>
      <span>{children}</span>
    </div>
  );
}

export const inputClass =
  'block h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-base text-slate-900 placeholder:text-slate-400 transition focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-600/10 disabled:cursor-not-allowed disabled:opacity-60';

export function Field({
  label,
  hint,
  type = 'text',
  className = '',
  inputClassName = '',
  ...props
}) {
  const id = useId();
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && show ? 'text' : type}
          className={`${inputClass} ${isPassword ? 'pr-12' : ''} ${inputClassName}`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-400 hover:text-slate-700 focus:outline-none focus-visible:text-emerald-700"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {show ? (
                <>
                  <path d="M3 3l18 18" />
                  <path d="M10.6 6.1A9.8 9.8 0 0112 6c5 0 8.5 4 9.5 6a14 14 0 01-2.6 3.4M6.6 6.7A14 14 0 002.5 12c1 2 4.5 6 9.5 6 1.5 0 2.8-.4 4-.9" />
                  <path d="M9.9 9.9a3 3 0 004.2 4.2" />
                </>
              ) : (
                <>
                  <path d="M2.5 12C3.5 10 7 6 12 6s8.5 4 9.5 6c-1 2-4.5 6-9.5 6s-8.5-4-9.5-6z" />
                  <circle cx="12" cy="12" r="3" />
                </>
              )}
            </svg>
          </button>
        )}
      </div>
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function SubmitButton({ busy, children, busyText, disabled, type = 'submit', ...props }) {
  return (
    <button
      type={type}
      disabled={busy || disabled}
      {...props}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 text-base font-semibold text-white transition hover:bg-emerald-900 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/30 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
    >
      {busy && (
        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="9"
            stroke="currentColor"
            strokeWidth="3"
            className="opacity-25"
          />
          <path
            d="M21 12a9 9 0 00-9-9"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      )}
      {busy ? busyText : children}
    </button>
  );
}
