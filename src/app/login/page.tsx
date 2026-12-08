"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { Loader2, Phone, Mail } from "lucide-react";
import { firebaseAuth } from "@/lib/firebase";
import {
  getRoleDashboardPath,
  loadSessionForUid,
  sendFirebasePasswordReset,
  signInParentWithPin,
  signInWithFirebase,
} from "@/lib/firestore-service";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"staff" | "parent">("staff");

  // Staff / Admin login
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Parent login (Institution Code + Mobile + 6-digit PIN)
  const [institutionCode, setInstitutionCode] = useState("");
  const [mobile, setMobile] = useState("");
  const [pin, setPin] = useState("");

  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    document.title = "Sign In | Madrasati";
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get("inst");
      const saved = window.localStorage.getItem("madrasa_inst_code");
      if (fromUrl) {
        setInstitutionCode(fromUrl);
      } else if (saved) {
        setInstitutionCode(saved);
      }
    }

    const unsub = onAuthStateChanged(firebaseAuth, async (user) => {
      if (!user) {
        setCheckingSession(false);
        return;
      }
      try {
        const session = await loadSessionForUid(user.uid);
        if (
          session &&
          session.user.status !== "suspended" &&
          (session.user.role === "super_admin" || session.tenant.status !== "suspended")
        ) {
          router.replace(getRoleDashboardPath(session.user.role));
          return;
        }
      } catch {
        // Fall back to login form
      }
      setCheckingSession(false);
    });
    return () => unsub();
  }, [router]);

  async function handleStaffSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const { redirectTo } = await signInWithFirebase(email, password);
      router.replace(redirectTo);
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Invalid email or password.";
      setError(msg);
      setLoading(false);
    }
  }

  async function handleParentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      if (typeof window !== "undefined" && institutionCode.trim()) {
        window.localStorage.setItem("madrasa_inst_code", institutionCode.trim());
      }
      const { redirectTo } = await signInParentWithPin({
        institutionCode,
        mobile,
        pin,
      });
      router.replace(redirectTo);
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Invalid Institution Code, mobile number, or PIN.";
      setError(msg);
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError("");
    setInfo("");
    if (!email.trim()) {
      setError("Enter your email address above first, then click Forgot Password.");
      return;
    }
    try {
      await sendFirebasePasswordReset(email);
      setInfo("Password reset email sent. Check your inbox.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    }
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-sm text-slate-600 gap-3">
        <img
          src="/brand/mark.svg"
          alt="Madrasati"
          className="h-12 w-auto animate-pulse"
        />
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />
          <span>Opening your Madrasa workspace...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="inline-flex justify-center">
            <img
              src="/brand/logo-tagline.svg"
              alt="Madrasati"
              className="mx-auto h-14 w-auto"
            />
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Sign in to your workspace</h1>
          <p className="mt-1 text-sm text-slate-600">
            You will stay signed in until you choose to log out.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => {
              setMode("staff");
              setError("");
              setInfo("");
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
              mode === "staff"
                ? "bg-brand-primary text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            Teacher / Admin
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("parent");
              setError("");
              setInfo("");
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
              mode === "parent"
                ? "bg-brand-primary text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Phone className="h-3.5 w-3.5" />
            Parent (Mobile + PIN)
          </button>
        </div>

        {mode === "staff" ? (
          <form
            onSubmit={handleStaffSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
          >
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}
            {info && (
              <div className="rounded-lg border border-brand-primary-border bg-brand-primary-soft px-3.5 py-2.5 text-sm text-brand-primary">
                {info}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@academy.edu"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-semibold text-brand-primary hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-primary-hover disabled:opacity-60 transition cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign in
            </button>

            <p className="text-center text-xs text-slate-500 pt-1">
              New institution?{" "}
              <Link href="/signup" className="font-semibold text-brand-primary hover:underline">
                Create a Madrasa workspace
              </Link>
            </p>
          </form>
        ) : (
          <form
            onSubmit={handleParentSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
          >
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Madrasa Code
              </label>
              <input
                type="text"
                required
                value={institutionCode}
                onChange={(e) => setInstitutionCode(e.target.value)}
                placeholder="e.g. al-noor-academy"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Ask your Madrasa teacher for your Madrasa Code &amp; 6-digit PIN.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Registered Mobile Number
              </label>
              <input
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="e.g. 8921202909"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                6-Digit PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tracking-widest focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-primary-hover disabled:opacity-60 transition cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              View My Children
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
