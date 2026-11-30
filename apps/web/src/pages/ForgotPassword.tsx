import { useId, useState } from "react";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  forgotPasswordCompleteSchema,
  forgotPasswordRequestSchema,
  forgotPasswordVerifySchema,
} from "@picode-hr/shared";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { apiSend } from "../api/client";
import {
  Button,
  Field,
  Input,
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "../components/ui";
import { ThemeToggle } from "../components/layout/ThemeToggle";
import picodeLogo from "../assets/svgs/picode_logo.svg";

type Step = "email" | "otp" | "password" | "done";

export function ForgotPassword() {
  const navigate = useNavigate();
  const emailId = useId();
  const otpId = useId();
  const newPasswordId = useId();
  const confirmPasswordId = useId();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const inputClass =
    "h-11 border-slate-200 bg-white pl-10 shadow-none dark:border-input dark:bg-background";

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const parsed = forgotPasswordRequestSchema.safeParse({ email: email.trim() });
    if (!parsed.success) {
      setError("Enter a valid work email.");
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiSend<{ message: string }>(
        "/auth/forgot-password/request",
        "POST",
        parsed.data,
      );
      setInfo(data.message);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send code.");
    } finally {
      setSubmitting(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = forgotPasswordVerifySchema.safeParse({
      email: email.trim(),
      code: otp.trim(),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter the 6-digit code.");
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiSend<{ resetToken: string }>(
        "/auth/forgot-password/verify",
        "POST",
        parsed.data,
      );
      setResetToken(data.resetToken);
      setStep("password");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function setPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = forgotPasswordCompleteSchema.safeParse({
      resetToken,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your new password.");
      return;
    }
    setSubmitting(true);
    try {
      await apiSend("/auth/forgot-password/complete", "POST", parsed.data);
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-white text-foreground dark:bg-background">
      <div className="flex justify-end p-4 sm:p-6">
        <ThemeToggle />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center px-6 pb-12 pt-4 sm:px-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-8">
            <Link to="/login" className="inline-flex items-center gap-2">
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
            </Link>
          </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-foreground">
              {step === "done" ? "Password updated" : "Reset your password"}
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-muted-foreground">
              {step === "email" &&
                "Enter your work email. We'll email you a verification code."}
              {step === "otp" &&
                "Enter the 6-digit code from your inbox (including spam)."}
              {step === "password" && "Choose a new password for your account."}
              {step === "done" &&
                "You can sign in with your new password."}
            </p>

            {step === "email" && (
              <form className="mt-8 space-y-4" onSubmit={(ev) => void sendCode(ev)}>
                <Field label="Work email" htmlFor={emailId}>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 size-4 text-muted-foreground" />
                    <Input
                      id={emailId}
                      type="email"
                      autoComplete="email"
                      className={inputClass}
                      placeholder="you@picode.xyz"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </Field>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  className="h-11 w-full"
                  loading={submitting}
                >
                  Send verification code
                </Button>
              </form>
            )}

            {step === "otp" && (
              <form className="mt-8 space-y-4" onSubmit={(ev) => void verifyCode(ev)}>
                {info && (
                  <p className="text-sm text-muted-foreground">{info}</p>
                )}
                <Field label="Verification code" htmlFor={otpId}>
                  <InputOTP
                    id={otpId}
                    maxLength={6}
                    pattern={REGEXP_ONLY_DIGITS}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={setOtp}
                    disabled={submitting}
                    aria-invalid={error ? true : undefined}
                    containerClassName="justify-center gap-2"
                  >
                    <InputOTPGroup className="gap-1">
                      <InputOTPSlot
                        index={0}
                        className="size-11 text-base font-mono"
                        aria-invalid={error ? true : undefined}
                      />
                      <InputOTPSlot
                        index={1}
                        className="size-11 text-base font-mono"
                        aria-invalid={error ? true : undefined}
                      />
                      <InputOTPSlot
                        index={2}
                        className="size-11 text-base font-mono"
                        aria-invalid={error ? true : undefined}
                      />
                    </InputOTPGroup>
                    <InputOTPSeparator />
                    <InputOTPGroup className="gap-1">
                      <InputOTPSlot
                        index={3}
                        className="size-11 text-base font-mono"
                        aria-invalid={error ? true : undefined}
                      />
                      <InputOTPSlot
                        index={4}
                        className="size-11 text-base font-mono"
                        aria-invalid={error ? true : undefined}
                      />
                      <InputOTPSlot
                        index={5}
                        className="size-11 text-base font-mono"
                        aria-invalid={error ? true : undefined}
                      />
                    </InputOTPGroup>
                  </InputOTP>
                </Field>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  className="h-11 w-full"
                  loading={submitting}
                >
                  Verify code
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setStep("email");
                    setOtp("");
                    setError(null);
                  }}
                >
                  Use a different email
                </Button>
              </form>
            )}

            {step === "password" && (
              <form
                className="mt-8 space-y-4"
                onSubmit={(ev) => void setPassword(ev)}
              >
                <Field label="New password" htmlFor={newPasswordId}>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 size-4 text-muted-foreground" />
                    <Input
                      id={newPasswordId}
                      type={showNew ? "text" : "password"}
                      autoComplete="new-password"
                      className={`${inputClass} pr-10`}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="absolute right-2 top-2.5 rounded-md p-1 text-muted-foreground"
                      onClick={() => setShowNew((v) => !v)}
                      aria-label={showNew ? "Hide password" : "Show password"}
                    >
                      {showNew ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </Field>
                <Field label="Confirm new password" htmlFor={confirmPasswordId}>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 size-4 text-muted-foreground" />
                    <Input
                      id={confirmPasswordId}
                      type={showConfirm ? "text" : "password"}
                      autoComplete="new-password"
                      className={`${inputClass} pr-10`}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="absolute right-2 top-2.5 rounded-md p-1 text-muted-foreground"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={
                        showConfirm ? "Hide password" : "Show password"
                      }
                    >
                      {showConfirm ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </Field>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  className="h-11 w-full"
                  loading={submitting}
                >
                  Update password
                </Button>
              </form>
            )}

            {step === "done" && (
              <div className="mt-8 space-y-4">
                <Button
                  type="button"
                  className="h-11 w-full"
                  onClick={() => navigate("/login", { replace: true })}
                >
                  Back to sign in
                </Button>
              </div>
            )}

            {step !== "done" && (
              <p className="mt-8 text-center text-sm text-muted-foreground">
                <Link
                  to="/login"
                  className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Back to sign in
                </Link>
              </p>
            )}
        </div>
      </div>
    </div>
  );
}