# راهنمای ایمیل IRFLIX (Mailtrap)

ایمیل‌های OTP، تأیید حساب و بازیابی رمز از `backend/src/common/services/email.service.js` ارسال می‌شوند. ترتیب انتخاب روش ارسال:

1. **Mailtrap HTTPS API** — وقتی `MAILTRAP_API_TOKEN` ست باشد. فقط پورت ۴۴۳ لازم دارد، پس روی شبکه‌هایی که SMTP خروجی را قطع می‌کنند هم کار می‌کند.
2. **SMTP** — وقتی توکن Mailtrap خالی و `SMTP_HOST`/`SMTP_EMAIL` ست باشند.
3. هیچ‌کدام: در توسعه ارسال شبیه‌سازی می‌شود (فقط در لاگ)، در production خطای روشن داده می‌شود.

## راه‌اندازی Mailtrap

در `backend/.env` این دو مقدار را جایگزین کن (مقادیر واقعی را فقط همان‌جا بگذار و هرگز کامیت یا برای کسی ارسال نکن):

```env
MAILTRAP_API_TOKEN=<توکن خودت از داشبورد Mailtrap>
MAILTRAP_FROM_EMAIL=<ایمیل فرستنده>
```

- توکن: داشبورد Mailtrap ← بخش Sending ← API tokens (https://mailtrap.io/settings/api-tokens) یک توکن بساز و مقدارش را در `MAILTRAP_API_TOKEN` بگذار. در نمونه curl اولیه این مقدار همان `<YOUR_API_TOKEN>` بود.
- فرستنده: برای تست اولیه می‌توانی `hello@demomailtrap.co` بگذاری، ولی فرستنده دمو فقط برای تست به اینباکس خودت کار می‌کند. برای ارسال واقعی به کاربران، دامنه‌ات را در Mailtrap (Sending Domains) اضافه و رکوردهای DNS (SPF/DKIM/DMARC) را تأیید کن و بعد ایمیلی روی همان دامنه، مثل `noreply@yourdomain.com`، در `MAILTRAP_FROM_EMAIL` بگذار. اگر `MAILTRAP_FROM_EMAIL` خالی باشد از `FROM_EMAIL` استفاده می‌شود؛ نام نمایشی از `FROM_NAME` می‌آید.
- گیرنده، موضوع و متن از کد می‌آیند و نیازی به تغییر ندارند.

بعد از ست‌کردن، بک‌اند را ری‌استارت کن و یک ثبت‌نام یا «فراموشی رمز» تست کن. لاگ ایمیل‌های ارسال‌شده را اینجا ببین: https://mailtrap.io/sending/email_logs

## نکته‌ها

- اگر دامنه تأیید نشده باشد یا فرستنده روی دامنه تأییدشده نباشد، Mailtrap خطا برمی‌گرداند و متن خطا در لاگ بک‌اند دیده می‌شود (توکن هرگز لاگ نمی‌شود).
- SMTP به‌عنوان fallback باقی مانده است؛ برای برگشت به SMTP کافی است `MAILTRAP_API_TOKEN` را خالی کنی.
- اگر پروکسی/ریلی خروجی فعال باشد، ارسال Mailtrap هم از همان مسیر می‌رود (هاست `send.api.mailtrap.io` در allowlist ریلی هست) و در تست outbound پنل ادمین هم دیده می‌شود.
