import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export default function LoginPage({ onLoginSuccess, showToast }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.message || 'Login failed. Please check your credentials.');
        return;
      }

      if (data.token) {
        localStorage.setItem('pioneer_auth_token', data.token);
      }
      if (onLoginSuccess) onLoginSuccess(data);
      if (showToast) showToast('Signed in successfully.');
      navigate('/');
    } catch {
      setError('Unable to reach server. Please make sure the backend is running.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="pioneer-auth-page">
      <div className="pioneer-auth-card">
        <div className="pioneer-auth-header">
          <div className="pioneer-auth-badge">Optional Account</div>
          <h1>Sign in to Pioneer</h1>
          <p>
            Access your saved account or continue practicing freely without signing in.
          </p>
        </div>

        <form className="pioneer-auth-form" onSubmit={handleSubmit}>
          <div className="pioneer-auth-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              name="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="pioneer-auth-field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              name="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {error && <div className="pioneer-auth-error">{error}</div>}

          <button
            type="submit"
            className="pioneer-btn-primary pioneer-auth-submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="pioneer-auth-footer">
          <span>
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </span>
          <Link to="/" className="pioneer-auth-skip">
            Continue without login →
          </Link>
        </div>
      </div>
    </div>
  );
}
