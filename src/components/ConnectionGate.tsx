import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Grid2X2Check,
  Loader2,
  Lock,
} from 'lucide-react';
import { ApiCredentials } from '../types';
import { AcademicDoodleBackground } from './AcademicDoodleBackground';
import { ThemeToggleButton } from './ThemeToggleButton';

interface ConnectionGateProps {
  onConnect: (creds: ApiCredentials) => Promise<void>;
  theme: 'light' | 'dark';
  onToggleTheme: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

export const ConnectionGate: React.FC<ConnectionGateProps> = ({
  onConnect,
  theme,
  onToggleTheme,
}) => {
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUrl = url.trim();
    const trimmedToken = token.trim();
    if (!trimmedUrl) {
      setError('Please enter your Google Apps Script Web App URL.');
      return;
    }
    if (!trimmedToken) {
      setError('Please enter your Secret Access Token.');
      return;
    }

    setLoading(true);
    try {
      await onConnect({ url: trimmedUrl, token: trimmedToken, remember });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC]">
      <AcademicDoodleBackground />

      <div className="relative z-10 flex items-center justify-between px-6 py-4 max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shadow-sm">
            <Grid2X2Check className="w-4 h-4" />
          </div>
          <span className="text-lg font-bold tracking-tight">BenchCraft</span>
        </div>

        <ThemeToggleButton theme={theme} onToggleTheme={onToggleTheme} />
      </div>

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          className="w-full max-w-md bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-lg p-7 sm:p-8"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-[#2563EB] dark:text-blue-400">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-balance">
                Connect Your Classroom Sheet
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#64748B] dark:text-slate-400 leading-relaxed mb-6">
            Enter your Apps Script Web App deployment URL and access token to load your classes, rosters, and seating plans.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="gate-api-url"
                className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
              >
                Apps Script Web App URL
              </label>
              <input
                id="gate-api-url"
                type="url"
                autoComplete="off"
                placeholder="https://script.google.com/macros/s/.../exec"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={loading}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 placeholder:text-[#64748B]/70 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB] transition-colors font-mono"
              />
            </div>

            <div>
              <label
                htmlFor="gate-api-token"
                className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
              >
                Secret Access Token
              </label>
              <div className="relative">
                <input
                  id="gate-api-token"
                  type={showToken ? 'text' : 'password'}
                  autoComplete="off"
                  placeholder="Enter your sheet access token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  disabled={loading}
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 placeholder:text-[#64748B]/70 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB] transition-colors font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  aria-label={showToken ? 'Hide secret token' : 'Reveal secret token'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 transition-colors"
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                disabled={loading}
                className="mt-0.5 w-4 h-4 rounded border-[#E2E8F0] dark:border-[#334155] text-[#2563EB] focus:ring-[#2563EB]"
              />
              <span className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                Remember on this device{' '}
                <span className="text-[#64748B]/80 dark:text-slate-500">
                  (uncheck on shared school computers to clear on browser close)
                </span>
              </span>
            </label>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/70 text-[#DC2626] dark:text-red-300 text-xs leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={loading ? undefined : { y: -1 }}
              whileTap={loading ? undefined : { scale: 0.98 }}
              className="w-full py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-70 text-white font-semibold text-sm shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying &amp; Loading...</span>
                </>
              ) : (
                <span>Connect &amp; Verify</span>
              )}
            </motion.button>
          </form>
        </motion.div>
      </main>
    </div>
  );
};
