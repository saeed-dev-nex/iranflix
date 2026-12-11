"use client";

import { useState } from "react";
import Link from "next/link";
import { FaEnvelope } from "react-icons/fa";
import api from "@/lib/axios";
import { faErrorMessage, isValidEmail } from "../_shared";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!isValidEmail(email)) {
      setError("لطفا یک ایمیل معتبر وارد کنید.");
      return;
    }

    setLoading(true);

    try {
      const res = await api.post("/auth/forgot-password", { email });
      if (res.data.success) {
        setMessage("لینک بازیابی رمز عبور به ایمیل شما ارسال شد.");
      }
    } catch (err: unknown) {
      setError(
        faErrorMessage(err, "ارسال لینک بازیابی ناموفق بود. دوباره تلاش کنید.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-cover bg-center"
      style={{
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.6)), url('/assets/images/login-bg.jpg')`,
      }}
    >
      <div className="bg-black/80 p-8 rounded-lg w-full max-w-md border border-gray-800">
        <h2 className="text-3xl font-bold text-white mb-6 text-center">
          بازیابی رمز عبور
        </h2>
        <p className="text-gray-400 text-center mb-6 text-sm">
          ایمیل خود را وارد کنید تا لینک بازیابی رمز عبور برای شما ارسال شود.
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

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-gray-400 mb-1 text-sm">ایمیل</label>
            <div className="relative">
              <FaEnvelope className="absolute right-3 top-3 text-gray-500" />
              <input
                type="email"
                name="email"
                autoComplete="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                className="w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition disabled:opacity-50"
                placeholder="example@mail.com"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[var(--primary)] hover:bg-red-700 text-white font-bold py-2 rounded transition duration-300 disabled:opacity-50"
          >
            {loading ? "لطفا صبر کنید..." : "ارسال لینک"}
          </button>
        </form>

        <div className="mt-4 text-center text-sm text-gray-400">
          <Link href="/login" className="hover:text-white transition">
            بازگشت به صفحه ورود
          </Link>
        </div>
      </div>
    </div>
  );
}
