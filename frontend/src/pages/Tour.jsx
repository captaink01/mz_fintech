import { useState } from 'react';
import { Logo } from '../components/AuthLayout';

const steps = [
  {
    screen: 'transfer',
    action: 'Verify recipient',
    title: 'Verify the name.',
    text: 'Ada enters a practice account and verifies Amina’s name before reviewing a ₦1,250.25 payment. Changing the number clears the verified name.',
    alt: 'Transfer form showing Amina Demo and the amount to review',
  },
  {
    screen: 'receipt',
    action: 'Read receipt',
    title: 'Confirm the outcome.',
    text: 'The sandbox confirms the transfer. Ada’s balance moves from ₦15,000.00 to ₦13,749.75. An uncertain response would leave the payment pending for review.',
    alt: 'Success receipt including the amount and a unique transaction reference',
  },
  {
    screen: 'history',
    action: 'Trace payment',
    title: 'Match the reference.',
    text: 'Ada filters history by successful payments and opens the row. Its reference matches the receipt. Both parties can see a local transfer in their own history.',
    alt: 'Expanded history showing the same reference, recipient and narration',
  },
];
export default function Tour({ previewOnly }) {
  const [index, setIndex] = useState(0);
  const step = steps[index];
  return (
    <main className="min-h-screen bg-[#f4f7f5] text-emerald-950">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5">
        <div className="flex items-center gap-2.5 font-bold">
          <Logo />
          Mz Fintech
        </div>
        <a
          className="text-sm font-semibold underline underline-offset-4"
          href="https://github.com/captaink01/mz_fintech"
        >
          View source
        </a>
      </header>
      <div className="mx-auto grid max-w-5xl items-center gap-8 px-6 pb-10 md:grid-cols-[1fr_320px] md:gap-16">
        <section>
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
            Guided demo · {index + 1} of 3
          </p>
          <div aria-live="polite">
            <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">{step.title}</h1>
            <p className="mt-5 max-w-md leading-7 text-slate-600">{step.text}</p>
          </div>
          <div className="my-6 flex flex-wrap gap-2">
            {steps.map(({ action }, i) => (
              <button
                key={action}
                onClick={() => setIndex(i)}
                aria-pressed={i === index}
                className="rounded-xl border border-emerald-900/20 px-3 py-3 text-sm font-medium aria-pressed:bg-emerald-900 aria-pressed:text-white"
              >
                {action}
              </button>
            ))}
          </div>
          <p className="text-sm text-slate-600">
            Screenshots from the local sandbox. No bank requests.
          </p>
          {!previewOnly && (
            <a
              href="/login"
              className="mt-5 inline-block font-semibold underline underline-offset-4"
            >
              Open the sandbox
            </a>
          )}
        </section>
        <img
          key={step.screen}
          src={'/tour/mobile-' + step.screen + '.png'}
          alt={step.alt}
          width="375"
          height="812"
          className="mx-auto w-full max-w-[300px] rounded-3xl border border-emerald-900/10 shadow-xl"
        />
      </div>
    </main>
  );
}
