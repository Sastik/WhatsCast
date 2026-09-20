import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch {
      setError("Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen app-gradient-bg flex items-center justify-center p-4">
      <div className="glass-card p-5 w-full max-w-sm animate-fade-up relative z-10">
        <div className="flex justify-center mb-5">
          <Logo />
        </div>
        <p className="text-center text-xs text-ink-subtle mb-4">Sign in to your account</p>
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && (
            <div className="bg-rose-50 text-rose-700 text-sm p-2.5 rounded-lg border border-rose-100">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input-field" required />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input-field" required />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
        <p className="text-center text-xs text-ink-subtle mt-4">
          Don't have an account?{" "}
          <Link to="/register" className="text-brand-600 font-medium hover:text-brand-700">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
