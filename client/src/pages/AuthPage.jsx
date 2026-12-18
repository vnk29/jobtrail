import { useState } from 'react';
import { useAuth } from '../context/authContext';
import FormField from '../components/FormField';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(mode, { name, email, password }) {
  const errors = {};
  if (mode === 'register' && !name.trim()) errors.name = 'Name is required';
  if (!email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Password is required';
  else if (mode === 'register') {
    if (password.length < 8) errors.password = 'Password must be at least 8 characters';
    else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Use at least one letter and one number';
  }
  return errors;
}

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === 'register';

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  function switchMode() {
    setMode(isRegister ? 'login' : 'register');
    setErrors({});
    setFormError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validate(mode, values);
    setErrors(clientErrors);
    setFormError('');
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    try {
      if (isRegister) await register(values.name.trim(), values.email.trim(), values.password);
      else await login(values.email.trim(), values.password);
    } catch (err) {
      setErrors(Object.fromEntries((err.details || []).map((d) => [d.field, d.message])));
      setFormError(err.details?.length ? 'Please fix the highlighted fields.' : err.message);
      setSubmitting(false);
    }
  }

  const field = (name, label, props) => (
    <FormField label={label} error={errors[name]}>
      <input name={name} value={values[name]} onChange={set(name)} {...props} />
    </FormField>
  );

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">JT</span>
          <span>JobTrail</span>
        </div>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted">
          {isRegister ? 'Start tracking every application in one place.' : 'Log in to see your applications.'}
        </p>

        {formError && <div className="alert" role="alert">{formError}</div>}

        <form onSubmit={handleSubmit} noValidate>
          {isRegister && field('name', 'Name', { autoComplete: 'name', maxLength: 60, autoFocus: true })}
          {field('email', 'Email', { type: 'email', autoComplete: 'email', autoFocus: !isRegister })}
          {field('password', 'Password', {
            type: 'password',
            autoComplete: isRegister ? 'new-password' : 'current-password',
            maxLength: 72,
          })}
          <button type="submit" className="btn primary block" disabled={submitting}>
            {submitting ? 'Please wait...' : isRegister ? 'Create account' : 'Log in'}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : 'New to JobTrail?'}{' '}
          <button type="button" className="link" onClick={switchMode}>
            {isRegister ? 'Log in' : 'Create an account'}
          </button>
        </p>
      </section>
    </main>
  );
}
