import Link from "next/link";
import { FaInstagram, FaTelegram, FaTwitter, FaYoutube } from "react-icons/fa";

export default function Footer() {
  return (
    <footer className="bg-[#0f0f0f] text-gray-400 py-12 px-4 md:px-16 border-t border-gray-800 mt-auto">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        <div>
          <h3 className="text-2xl font-bold text-[var(--primary)] mb-4">
            IRFLIX
          </h3>
          <p className="text-sm leading-relaxed">
            بهترین مرجع دانلود و تماشای آنلاین فیلم و سریال با زیرنویس و دوبله
            اختصاصی. تجربه سینما در خانه با ایرفلیکس.
          </p>
          <div className="flex gap-4 mt-6">
            <a href="#" className="hover:text-white transition">
              <FaInstagram size={24} />
            </a>
            <a href="#" className="hover:text-white transition">
              <FaTelegram size={24} />
            </a>
            <a href="#" className="hover:text-white transition">
              <FaTwitter size={24} />
            </a>
            <a href="#" className="hover:text-white transition">
              <FaYoutube size={24} />
            </a>
          </div>
        </div>

        <div>
          <h4 className="text-white font-bold mb-4">دسترسی سریع</h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/" className="hover:text-[var(--primary)] transition">
                صفحه اصلی
              </Link>
            </li>
            <li>
              <Link
                href="/movies"
                className="hover:text-[var(--primary)] transition"
              >
                فیلم‌ها
              </Link>
            </li>
            <li>
              <Link
                href="/series"
                className="hover:text-[var(--primary)] transition"
              >
                سریال‌ها
              </Link>
            </li>
            <li>
              <Link
                href="/blog"
                className="hover:text-[var(--primary)] transition"
              >
                وبلاگ
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-bold mb-4">حساب کاربری</h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link
                href="/login"
                className="hover:text-[var(--primary)] transition"
              >
                ورود / ثبت نام
              </Link>
            </li>
            <li>
              <Link
                href="/profile"
                className="hover:text-[var(--primary)] transition"
              >
                پروفایل من
              </Link>
            </li>
            <li>
              <Link
                href="/pricing"
                className="hover:text-[var(--primary)] transition"
              >
                خرید اشتراک
              </Link>
            </li>
            <li>
              <Link
                href="/requests"
                className="hover:text-[var(--primary)] transition"
              >
                درخواست فیلم
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-bold mb-4">تماس با ما</h4>
          <ul className="space-y-2 text-sm">
            <li>ایمیل: support@irflix.com</li>
            <li>تلفن: ۰۲۱-۱۲۳۴۵۶۷۸</li>
            <li>آدرس: تهران، خیابان ولیعصر، برج فناوری</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-gray-800 mt-12 pt-8 text-center text-xs">
        &copy; {new Date().getFullYear()} تمامی حقوق برای IRFLIX محفوظ است.
      </div>
    </footer>
  );
}
