"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import api from "@/lib/axios";
import { FaKey } from "react-icons/fa";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email");

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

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
    } catch (err: any) {
      setError(
        err.response?.data?.message || err.message || "Verification failed"
      );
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

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <label className="block text-gray-400 mb-1 text-sm">کد تایید</label>
          <div className="relative">
            <FaKey className="absolute right-3 top-3 text-gray-500" />
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white focus:border-[var(--primary)] outline-none transition"
              placeholder="123456"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[var(--primary)] hover:bg-red-700 text-white font-bold py-2 rounded transition duration-300"
        >
          {loading ? "لطفا صبر کنید..." : "تایید و ورود"}
        </button>
      </form>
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
      <Suspense fallback={<div className="text-white">Loading...</div>}>
        <VerifyEmailContent />
      </Suspense>
    </div>
  );
}
