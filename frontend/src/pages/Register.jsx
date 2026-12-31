import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/auth';
import AuthLayout, { ErrorBanner, Field, SubmitButton } from '../components/AuthLayout';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => ({
    firstName: 'Ada',
    lastName: 'Demo',
    email: 'ada-' + crypto.randomUUID().slice(0, 8) + '@example.com',
    phone:
      '080' + String(crypto.getRandomValues(new Uint32Array(1))[0] % 100000000).padStart(8, '0'),
    password: '',
    dob: '1996-02-14',
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(form);
      navigate('/onboarding');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <AuthLayout
      title="Create a demo account"
      subtitle="Use the sample profile below or choose a different example.com address."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-emerald-800 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <ErrorBanner>{error}</ErrorBanner>

        <div className="grid grid-cols-2 gap-3">
          <Field
            label="First name"
            required
            autoComplete="given-name"
            value={form.firstName}
            onChange={set('firstName')}
          />
          <Field
            label="Last name"
            required
            autoComplete="family-name"
            value={form.lastName}
            onChange={set('lastName')}
          />
        </div>

        <Field
          label="Demo email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={set('email')}
        />

        <Field
          label="Sample phone number"
          type="tel"
          required
          autoComplete="off"
          inputMode="tel"
          placeholder="08012345678"
          value={form.phone}
          onChange={set('phone')}
        />

        <Field
          label="Date of birth"
          type="date"
          required
          autoComplete="bday"
          value={form.dob}
          onChange={set('dob')}
        />

        <Field
          label="Password"
          type="password"
          required
          minLength={10}
          autoComplete="new-password"
          placeholder="Create a password"
          hint="Use at least 10 characters."
          value={form.password}
          onChange={set('password')}
        />

        <SubmitButton busy={busy} busyText="Creating account…">
          Create account
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
