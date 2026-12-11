"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useUIStore } from "@/store/uiStore";
import {
  FaCheckCircle,
  FaExclamationCircle,
  FaExclamationTriangle,
  FaInfoCircle,
  FaTimes,
} from "react-icons/fa";

export default function AlertModal() {
  const { alert, closeAlert } = useUIStore();

  const icons = {
    success: <FaCheckCircle className="text-green-500 text-4xl" />,
    error: <FaExclamationCircle className="text-red-500 text-4xl" />,
    warning: <FaExclamationTriangle className="text-yellow-500 text-4xl" />,
    info: <FaInfoCircle className="text-blue-500 text-4xl" />,
  };

  return (
    <AnimatePresence>
      {alert.isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeAlert}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative bg-[#191919] border border-gray-800 rounded-xl p-6 w-full max-w-sm shadow-2xl overflow-hidden"
          >
            {/* Close Button */}
            <button
              onClick={closeAlert}
              aria-label="بستن" className="absolute top-4 left-4 text-gray-400 hover:text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 rounded"
            >
              <FaTimes />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="mb-4">{icons[alert.type]}</div>
              <h3 className="text-xl font-bold text-white mb-2">
                {alert.title}
              </h3>
              <p className="text-gray-400 mb-6 text-sm leading-relaxed">
                {alert.message}
              </p>

              {alert.onConfirm && (
                <button
                  onClick={closeAlert}
                  className="w-full py-2.5 rounded-lg font-bold text-gray-300 bg-white/10 hover:bg-white/20 transition mb-2"
                >
                  انصراف
                </button>
              )}
              <button
                onClick={() => {
                  if (alert.onConfirm) alert.onConfirm();
                  closeAlert();
                }}
                className={`w-full py-2.5 rounded-lg font-bold text-white transition transform active:scale-95 ${
                  alert.type === "error"
                    ? "bg-red-600 hover:bg-red-700"
                    : alert.type === "success"
                    ? "bg-green-600 hover:bg-green-700"
                    : alert.type === "warning"
                    ? "bg-yellow-600 hover:bg-yellow-700"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {alert.onConfirm ? 'تأیید' : 'متوجه شدم'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
