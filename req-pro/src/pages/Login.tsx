import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Eye, EyeOff } from 'lucide-react';

const demoUsers = ['admin', 'manager', 'keeper', 'accountant'];

export default function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = await login(username, password);
    if (!result.success) setError(result.error || 'Login failed');
    setLoading(false);
  };

  const fillDemo = (user: string) => {
    setUsername(user);
    setPassword('admin123');
    setError('');
  };

  return (
    <div className="login-shell min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="login-card w-full max-w-[760px] flex overflow-hidden">
        {/* Left: form panel */}
        <div className="login-form-panel flex-1 flex flex-col justify-center px-7 py-6 sm:px-9">
          <div className="w-full max-w-[300px] mx-auto">
          <div className="mb-4">
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Hello Again!</h1>
            <p className="text-gray-500 mt-1 text-sm leading-snug">
              Sign in to REQ PRO and manage store requisitions, stock, and reports.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div className="bg-red-50 text-red-700 text-sm p-3 rounded-xl border border-red-100">
                {error}
              </div>
            )}

            <div>
              <input
                className="login-input"
                placeholder="Username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                className="login-input pr-11"
                placeholder="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <button type="submit" className="login-submit-btn" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-4">
            <div className="login-divider">
              <span>Demo accounts · pass: admin123</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 mt-3">
              {demoUsers.map(u => (
                <button
                  key={u}
                  type="button"
                  onClick={() => fillDemo(u)}
                  className="login-demo-btn"
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
          </div>
        </div>

        {/* Right: hero panel */}
        <div className="login-hero-panel hidden md:block flex-1 relative m-3 rounded-[1.75rem] overflow-hidden">
          <div className="login-hero-overlay absolute inset-0" />
          <div className="absolute inset-0 flex flex-col justify-end p-8">
            <p className="text-white text-xl font-semibold leading-snug drop-shadow-md">
              Finally, all your store operations in one place.
            </p>
            <p className="text-white/75 text-sm mt-2">
              Offline-first · GRN · Requisitions · Accounting
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
