"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import api from "@/lib/axios";
import { FaKey } from "react-icons/fa";
import { faErrorMessage } from "../_shared";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email");

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const interval = setInterval(
      () => setCooldown((prev) => Math.max(0, prev - 1)),
      1000
    );
    return () => clearInterval(interval);
  }, [cooldown]);

  const handleResend = async () => {
    if (!email || resending || cooldown > 0) return;
    setError("");
    setMessage("");
    setResending(true);
    try {
      await api.post("/auth/resend-verification", { email });
      setMessage(
        "اگر حسابی با این ایمیل وجود داشته باشد، کد تایید جدید ارسال شد."
      );
      setCooldown(60);
    } catch (err: unknown) {
      setError(
        faErrorMessage(err, "ارسال مجدد کد تایید ناموفق بود. دوباره تلاش کنید.")
      );
    } finally {
      setResending(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!/^\d{4,8}$/.test(otp)) {
      setError("کد تایید باید فقط شامل رقم باشد.");
      return;
    }

    setLoading(true);

    try {
      const res = await api.post("/auth/verify-email", {
        email,
        otp,
      });

      if (res.data.success) {
        setMessage("حساب شما با موفقیت فعال شد. در حال انتقال به صفحه ورود...");
        setTimeout(() => {
          router.push("/login");
        }, 2000);
      }
    } catch (err: unknown) {
      setError(faErrorMessage(err, "تایید ایمیل ناموفق بود. دوباره تلاش کنید."));
    } finally {
      setLoading(false);
    }
  };

  if (!email) {
    return <div className="text-white text-center">ایمیل یافت نشد.</div>;
  }

  return (
    <div className="bg-black/80 p-8 rounded-lg w-full max-w-md border border-gray-800">
      <h2 className="text-3xl font-bold text-white mb-6 text-center">
        تایید ایمیل
      </h2>
      <p className="text-gray-400 text-center mb-6">
        کد تایید ارسال شده به {email} را وارد کنید.
      </p>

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

      <form onSubmit={handleVerify} noValidate className="space-y-4">
        <div>
          <label className="block text-gray-400 mb-1 text-sm">کد تایید</label>
          <div className="relative">
            <FaKey className="absolute right-3 top-3 text-gray-500" />
            <input
              type="text"
              name="otp"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              dir="ltr"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              disabled={loading}
              className="w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition disabled:opacity-50"
              placeholder="123456"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[var(--primary)] hover:bg-red-700 text-white font-bold py-2 rounded transition duration-300 disabled:opacity-50"
        >
          {loading ? "لطفا صبر کنید..." : "تایید و ورود"}
        </button>
      </form>

      <div className="mt-4 text-center text-sm text-gray-400">
        <span>کد را دریافت نکرده‌اید؟ </span>
        <button
          type="button"
          onClick={handleResend}
          disabled={resending || cooldown > 0}
          className="text-[var(--primary)] hover:text-white transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {resending
            ? "در حال ارسال..."
            : cooldown > 0
            ? `ارسال مجدد تا ${Math.floor(cooldown / 60)}:${(cooldown % 60)
                .toString()
                .padStart(2, "0")} دیگر`
            : "ارسال مجدد کد"}
        </button>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div
      className="min-h-screen flex items-center justify-center bg-cover bg-center"
      style={{
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.6)), url('/assets/images/login-bg.jpg')`,
      }}
    >
      <Suspense fallback={<div className="text-white">در حال بارگذاری...</div>}>
        <VerifyEmailContent />
      </Suspense>
    </div>
  );
}
