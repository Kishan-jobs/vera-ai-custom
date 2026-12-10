import { motion } from 'framer-motion';
import { ArrowRight, Bot, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GITHUB_REPO_URL, GitHubIcon } from '../components/common/GitHubIcon.jsx';
import { Button } from '../components/ui/button.jsx';
import { Card, CardContent } from '../components/ui/card.jsx';
import { Input } from '../components/ui/input.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@veraai.local');
  const [password, setPassword] = useState('ChangeMe123!');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Left Hero Panel */}
      <div className="relative hidden flex-1 flex-col justify-between overflow-hidden border-r border-border bg-card p-10 lg:flex">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">VeraAI</p>
            <p className="text-xs text-muted-foreground">Merchant Communication & AI Command Center</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            Context-aware merchant outreach with deterministic reliability.
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Manage 4-context message composition, trigger orchestration, multi-turn WhatsApp intent routing,
            versioned prompts, and live AI telemetry in one PostgreSQL-backed platform.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
            <div className="rounded-xl border border-border/80 bg-background/60 p-3.5">
              <Sparkles className="mb-2 h-4 w-4 text-primary" />
              <p className="text-xs font-semibold">Modular LLM</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Gemini + 26 fallback templates</p>
            </div>
            <div className="rounded-xl border border-border/80 bg-background/60 p-3.5">
              <Zap className="mb-2 h-4 w-4 text-primary" />
              <p className="text-xs font-semibold">Tick Engine</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Priority & suppression dedup</p>
            </div>
            <div className="rounded-xl border border-border/80 bg-background/60 p-3.5">
              <ShieldCheck className="mb-2 h-4 w-4 text-primary" />
              <p className="text-xs font-semibold">RBAC + Audit</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">JWT auth & challenge /v1/* parity</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            Node.js · Express · PostgreSQL · Prisma · React · Gemini API
          </p>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-background/70 px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary/50 hover:bg-accent"
          >
            <GitHubIcon className="h-4 w-4" />
            <span>GitHub Repo</span>
          </a>
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex flex-1 items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <Card className="shadow-xl">
            <CardContent className="p-7">
              <div className="mb-6 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Sign in to VeraAI</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Authenticate with your workspace role credentials
                  </p>
                </div>
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="View source code on GitHub"
                  aria-label="View source code on GitHub"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground transition hover:border-primary/50 hover:bg-accent lg:hidden"
                >
                  <GitHubIcon className="h-4 w-4" />
                </a>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">Email</label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="admin@veraai.local"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium">Password</label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                  />
                </div>

                {error && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {error}
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? 'Signing in...' : 'Sign in'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="mt-6 border-t border-border pt-4">
                <p className="mb-2 text-[11px] font-medium text-muted-foreground">
                  Seeded local development accounts (password: ChangeMe123!):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Admin', email: 'admin@veraai.local' },
                    { label: 'Manager', email: 'manager@veraai.local' },
                    { label: 'Operator', email: 'operator@veraai.local' },
                  ].map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword('ChangeMe123!');
                      }}
                      className="rounded-lg border border-border bg-secondary/60 px-2.5 py-1 text-[11px] font-medium hover:bg-accent"
                    >
                      {acc.label}: {acc.email}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
