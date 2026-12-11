"use client";

import { useState, Suspense } from "react";
import { useRouter, useParams } from "next/navigation";
import { FaLock } from "react-icons/fa";
import api from "@/lib/axios";
import {
  faErrorMessage,
  MIN_PASSWORD_LENGTH,
  passwordStrength,
} from "../../_shared";

function ResetPasswordContent() {
  const router = useRouter();
  const { token } = useParams();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError("رمز عبور باید حداقل ۸ کاراکتر باشد.");
      return;
    }
    if (password !== confirmPassword) {
      setError("رمز عبور و تکرار آن مطابقت ندارند.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await api.put(`/auth/reset-password/${token}`, { password });
      if (res.data.success) {
        setMessage("رمز عبور با موفقیت تغییر کرد. در حال انتقال...");
        setTimeout(() => {
          router.push("/login");
        }, 2000);
      }
    } catch (err: unknown) {
      setError(
        faErrorMessage(err, "تغییر رمز عبور ناموفق بود. دوباره تلاش کنید.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-black/80 p-8 rounded-lg w-full max-w-md border border-gray-800">
      <h2 className="text-3xl font-bold text-white mb-6 text-center">
        تغییر رمز عبور
      </h2>

      {error && (
        <div className="bg-red-600/20 text-red-500 p-3 rounded mb-4 text-sm">
          {error}
        </div>
      )}
      {message && (
        <div className="bg-green-600/20 text-green-500 p-3 rounded mb-4 text-sm">
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label className="block text-gray-400 mb-1 text-sm">
            رمز عبور جدید
          </label>
          <div className="relative">
            <FaLock className="absolute right-3 top-3 text-gray-500" />
            <input
              type="password"
              name="password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              className="w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition disabled:opacity-50"
              placeholder="******"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-gray-400 mb-1 text-sm">
            تکرار رمز عبور
          </label>
          <div className="relative">
            <FaLock className="absolute right-3 top-3 text-gray-500" />
            <input
              type="password"
              name="confirmPassword"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              dir="ltr"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={loading}
              className="w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition disabled:opacity-50"
              placeholder="******"
              required
            />
          </div>
        </div>

        <p className="text-xs text-gray-500">
          رمز عبور باید حداقل ۸ کاراکتر باشد؛ ترکیب حروف بزرگ و کوچک، رقم و
          نماد آن را قوی‌تر می‌کند.
          {password && (
            <span className="text-gray-300">
              {" "}
              قدرت رمز عبور: {passwordStrength(password).label}
            </span>
          )}
        </p>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[var(--primary)] hover:bg-red-700 text-white font-bold py-2 rounded transition duration-300 disabled:opacity-50"
        >
          {loading ? "لطفا صبر کنید..." : "تغییر رمز عبور"}
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div
      className="min-h-screen flex items-center justify-center bg-cover bg-center"
      style={{
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.6)), url('/assets/images/login-bg.jpg')`,
      }}
    >
      <Suspense fallback={<div className="text-white">در حال بارگذاری...</div>}>
        <ResetPasswordContent />
      </Suspense>
    </div>
  );
}
