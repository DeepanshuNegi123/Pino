import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export default function RegisterPage({ showToast }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !email.trim() || !password) {
      setError('Username, email, and password are required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim(),
          password
        })
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.message || 'Registration failed. Please try again.');
        return;
      }

      if (showToast) showToast('Account created! You can now sign in.');
      navigate('/login');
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
          <h1>Create an account</h1>
          <p>
            Register to save your profile, or skip anytime and practice right away.
          </p>
        </div>

        <form className="pioneer-auth-form" onSubmit={handleSubmit}>
          <div className="pioneer-auth-field">
            <label htmlFor="reg-username">Username</label>
            <input
              id="reg-username"
              type="text"
              name="username"
              placeholder="Choose a username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div className="pioneer-auth-field">
            <label htmlFor="reg-email">Email</label>
            <input
              id="reg-email"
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
            <label htmlFor="reg-password">Password</label>
            <input
              id="reg-password"
              type="password"
              name="password"
              placeholder="Create a password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>

          {error && <div className="pioneer-auth-error">{error}</div>}

          <button
            type="submit"
            className="pioneer-btn-primary pioneer-auth-submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creating account...' : 'Register'}
          </button>
        </form>

        <div className="pioneer-auth-footer">
          <span>
            Already have an account? <Link to="/login">Sign in</Link>
          </span>
          <Link to="/" className="pioneer-auth-skip">
            Continue without login →
          </Link>
        </div>
      </div>
    </div>
  );
}
