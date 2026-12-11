"use client";

import { useState, Suspense } from "react";
import { useRouter, useParams } from "next/navigation";
import { FaLock } from "react-icons/fa";
import api from "@/lib/axios";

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
    } catch (err: any) {
      setError(
        err.response?.data?.message || err.message || "Something went wrong"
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

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-gray-400 mb-1 text-sm">
            رمز عبور جدید
          </label>
          <div className="relative">
            <FaLock className="absolute right-3 top-3 text-gray-500" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white focus:border-[var(--primary)] outline-none transition"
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
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white focus:border-[var(--primary)] outline-none transition"
              placeholder="******"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[var(--primary)] hover:bg-red-700 text-white font-bold py-2 rounded transition duration-300"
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
      <Suspense fallback={<div className="text-white">Loading...</div>}>
        <ResetPasswordContent />
      </Suspense>
    </div>
  );
}
