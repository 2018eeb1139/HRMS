import { useEffect, useId, useState } from "react";
import {
  Clock3,
  Eye,
  EyeOff,
  Lock,
  Mail,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import { Link } from "react-router-dom";
import { loginUrl, apiSend, setToken } from "../api/client";
import { Button, Input } from "../components/ui";
import { ThemeToggle } from "../components/layout/ThemeToggle";
import picodeLogo from "../assets/svgs/picode_logo.svg";

const FEATURES = [
  {
    icon: UserPlus,
    label: "Recruitment from open role to joining",
  },
  {
    icon: Clock3,
    label: "Attendance, leave and timesheets",
  },
  {
    icon: TrendingUp,
    label: "Goals and performance reviews",
  },
] as const;

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function Login() {
  const emailId = useId();
  const passwordId = useId();
  const rememberId = useId();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("picode_login_email");
    if (saved) {
      setEmail(saved);
      setRememberMe(true);
    }
  }, []);

  async function completeLogin(token: string) {
    if (rememberMe) {
      localStorage.setItem("picode_login_email", email.trim());
    } else {
      localStorage.removeItem("picode_login_email");
    }
    setToken(token);
    window.location.reload();
  }

  async function handlePasswordSignIn(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Enter your work email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiSend<{ token: string }>("/auth/login", "POST", {
        email: trimmedEmail,
        password,
      });
      await completeLogin(data.token);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Sign in failed. Check your email or use Google.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "h-11 border-slate-200 bg-white pl-10 shadow-none dark:border-input dark:bg-background";

  return (
    <div className="flex min-h-screen bg-white text-foreground dark:bg-background">
      {/* Marketing panel */}
      <aside className="relative hidden w-1/2 shrink-0 flex-col justify-between border-r border-indigo-100/80 bg-[#EEF2FF] p-10 text-slate-900 lg:flex xl:p-14 dark:border-transparent dark:bg-gradient-to-br dark:from-slate-950 dark:via-indigo-950 dark:to-slate-900 dark:text-white">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-indigo-600 shadow-sm shadow-indigo-600/20 dark:shadow-indigo-900/40">
              <img
                src={picodeLogo}
                alt=""
                className="size-7 brightness-0 invert"
              />
            </span>
            <span className="text-xl font-bold tracking-tight text-slate-900 dark:font-semibold dark:text-white">
              Picode HR
            </span>
          </div>

          <h1 className="mt-14 max-w-md text-[2rem] font-bold leading-[1.2] tracking-tight text-slate-900 xl:mt-16 xl:text-[2.65rem] dark:text-white">
            Everything people-related, in one place.
          </h1>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-slate-600 dark:text-indigo-200/80">
            Hiring, leave, timesheets and performance for HR, managers and
            employees.
          </p>

          <ul className="mt-12 space-y-5">
            {FEATURES.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-100 dark:bg-white/5 dark:ring-1 dark:ring-white/10">
                  <Icon
                    className="size-5 text-indigo-600 dark:text-indigo-300"
                    strokeWidth={1.75}
                  />
                </span>
                <span className="text-[0.95rem] font-medium text-slate-700 dark:font-normal dark:text-indigo-100/90">
                  {label}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-slate-500 dark:text-indigo-300/50">
          © {new Date().getFullYear()} Picode. All rights reserved.
        </p>
      </aside>

      {/* Sign-in panel */}
      <div className="flex min-h-screen w-full flex-1 flex-col bg-white lg:w-1/2 dark:bg-background">
        <div className="flex justify-end p-4 sm:p-6">
          <ThemeToggle />
        </div>

        <div className="flex flex-1 flex-col items-center justify-center px-6 pb-12 pt-4 sm:px-10">
          <div className="w-full max-w-[420px]">
            <div className="mb-8 lg:hidden">
              <div className="flex items-center gap-2">
                <span className="flex size-10 items-center justify-center rounded-lg bg-indigo-600">
                  <img
                    src={picodeLogo}
                    alt=""
                    className="size-6 brightness-0 invert"
                  />
                </span>
                <span className="text-lg font-bold text-slate-900 dark:text-foreground">
                  Picode HR
                </span>
              </div>
            </div>

            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-foreground">
              Welcome back
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-muted-foreground">
              Sign in to your Picode account
            </p>

            <form className="mt-8 space-y-5" onSubmit={handlePasswordSignIn}>
              <div className="space-y-2">
                <label
                  htmlFor={emailId}
                  className="text-sm font-medium text-slate-900 dark:text-foreground"
                >
                  Work email
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400 dark:text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    id={emailId}
                    type="email"
                    autoComplete="email"
                    placeholder="you@picode.xyz"
                    className={inputClass}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor={passwordId}
                  className="text-sm font-medium text-slate-900 dark:text-foreground"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400 dark:text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    id={passwordId}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className={`${inputClass} pr-10`}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 text-sm">
                <label
                  htmlFor={rememberId}
                  className="flex cursor-pointer items-center gap-2 text-slate-600 dark:text-muted-foreground"
                >
                  <input
                    id={rememberId}
                    type="checkbox"
                    className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-input"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  Remember me
                </label>
                <Link
                  to="/forgot-password"
                  className="font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                >
                  Forgot password?
                </Link>
              </div>

              {error ? (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              ) : null}

              <Button
                type="submit"
                disabled={submitting}
                className="h-11 w-full bg-indigo-600 text-base font-semibold text-white shadow-sm hover:bg-indigo-500"
              >
                {submitting ? "Signing in…" : "Sign in"}
              </Button>
            </form>

            <div className="my-8 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-border" />
              <span className="text-xs text-slate-500 dark:text-muted-foreground">
                or
              </span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-border" />
            </div>

            <a href={loginUrl} className="block">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full gap-2 border-slate-200 bg-white font-medium text-slate-800 shadow-none hover:bg-slate-50 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-accent"
              >
                <GoogleIcon className="size-5" />
                Sign in with Google
              </Button>
            </a>

            <p className="mt-10 text-center text-sm text-slate-500 dark:text-muted-foreground">
              Need access? Contact your HR admin.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
