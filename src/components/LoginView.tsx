"use client";

import React, { useState } from "react";
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "firebase/auth";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { auth } from "@/lib/firebase";
import { useTheme } from "./ThemeContext";
import { SolvaneLogo } from "./SolvaneLogo";
import { Button, Card, Field, inputCls } from "./ui";

type AuthMode = "signin" | "reset";

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code: unknown }).code)
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password. Please verify your credentials or contact your workspace administrator.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many failed attempts. Please wait a moment before trying again.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not enabled in Firebase Authentication.";
    case "auth/network-request-failed":
      return "Network error while contacting authentication service. Check your connection.";
    default:
      return err instanceof Error ? err.message : "Authentication failed. Please try again.";
  }
}

export function LoginView() {
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Email address is required.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setNotice(`Password reset link sent to ${trimmedEmail}. Check your inbox.`);
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-12 text-[var(--text-primary)]">
      {/* Theme Toggle Top Right */}
      <div className="fixed right-6 top-6 z-20">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle Light/Dark Mode"
          className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
        >
          {theme === "dark" ? (
            <>
              <Sun className="h-3.5 w-3.5" />
              Light Mode
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5" />
              Dark Mode
            </>
          )}
        </button>
      </div>

      {/* Subtle top glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(79,70,229,0.12),transparent_70%)]" />

      <div className="relative z-10 w-full max-w-md space-y-8">
        <div className="flex flex-col items-center text-center">
          <SolvaneLogo size={46} />
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Solvane CRM
          </h1>
          <p className="mt-1.5 text-xs tracking-wide text-[var(--text-secondary)]">
            Client Pipeline, Delivery &amp; Operations Workspace
          </p>
        </div>

        <Card className="p-7 sm:p-8">
          <div className="mb-6 flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {mode === "signin" ? "Sign In to Workspace" : "Reset Password"}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {mode === "signin"
                  ? "Use credentials provisioned by your workspace admin."
                  : "We'll send a password reset link to your work email."}
              </p>
            </div>
            {mode === "reset" && (
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer shrink-0"
              >
                Back
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <Field label="Work Email">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  className={`${inputCls} pl-10`}
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </Field>

            {mode === "signin" && (
              <Field label="Password">
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    className={`${inputCls} pl-10 pr-10`}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-3 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </Field>
            )}

            {mode === "signin" && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => switchMode("reset")}
                  className="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-500">
                {error}
              </div>
            )}

            {notice && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-500">
                {notice}
              </div>
            )}

            <Button type="submit" variant="indigo" disabled={submitting} className="w-full">
              {submitting
                ? "Signing in..."
                : mode === "signin"
                ? "Sign In"
                : "Send Reset Link"}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>
        </Card>

        <div className="flex items-center justify-center gap-2 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#4f46e5]" />
          <span>Role-based access • Protected workspace</span>
        </div>
      </div>
    </div>
  );
}
