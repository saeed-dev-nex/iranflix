# راهنمای ایمیل IRFLIX (Mailtrap)

ایمیل‌های OTP، تأیید حساب و بازیابی رمز از `backend/src/common/services/email.service.js` ارسال می‌شوند. ترتیب انتخاب روش ارسال:

1. **اینباکس تستی Mailtrap (Email Testing Sandbox)** — وقتی `MAILTRAP_SANDBOX_INBOX_ID` ست باشد. ایمیل‌ها تحویل داده نمی‌شوند و داخل اینباکس تستی Mailtrap گرفته می‌شوند تا قالب و محتوایشان را ببینی. فقط برای توسعه است.
2. **Mailtrap Sending HTTPS API** — وقتی اینباکس تستی ست نباشد و `MAILTRAP_API_TOKEN` ست باشد. فقط پورت ۴۴۳ لازم دارد، پس روی شبکه‌هایی که SMTP خروجی را قطع می‌کنند هم کار می‌کند.
3. **SMTP** — وقتی توکن Mailtrap خالی و `SMTP_HOST`/`SMTP_EMAIL` ست باشند.
4. هیچ‌کدام: در توسعه ارسال شبیه‌سازی می‌شود (فقط در لاگ)، در production خطای روشن داده می‌شود.

## حالت سندباکس (اینباکس تستی)

برای اینکه ایمیل‌های OTP و بازیابی رمز به‌جای ارسال واقعی داخل اینباکس تستی Mailtrap بیفتند، در `backend/.env` این‌ها را ست کن:

```env
MAILTRAP_SANDBOX_INBOX_ID=<شناسه عددی اینباکس تستی>
MAILTRAP_SANDBOX_API_TOKEN=<توکن Email Testing از داشبورد Mailtrap>
```

- شناسه اینباکس: داشبورد Mailtrap ← Email Testing ← Inboxes ← اینباکست ← تب Integration (بخش API) یا از آدرس URL همان اینباکس.
- توکن سندباکس با توکن Sending فرق دارد؛ توکن Email Testing را در `MAILTRAP_SANDBOX_API_TOKEN` بگذار. اگر خالی باشد از `MAILTRAP_API_TOKEN` استفاده می‌شود.
- در سندباکس هر فرستنده‌ای قبول است و دامنه تأییدشده لازم نیست؛ اگر `MAILTRAP_FROM_EMAIL`/`FROM_EMAIL` خالی باشند از `mailtrap@example.com` استفاده می‌شود.
- ایمیل‌ها در این حالت **تحویل داده نمی‌شوند**؛ فقط داخل اینباکس تستی دیده می‌شوند.
- برای برگشت به ارسال واقعی کافی است `MAILTRAP_SANDBOX_INBOX_ID` را خالی/حذف کنی و بک‌اند را ری‌استارت کنی.
- محافظ production: اگر `NODE_ENV=production` باشد و شناسه اینباکس تستی ست شده باشد، ارسال با خطای روشن متوقف می‌شود تا ایمیل واقعی کاربران بی‌صدا در سندباکس گرفتار نشود.

## هشدار توکن سندباکس (خطای 401)

توکن اینباکس تستی (Email Testing) با توکن Sending یکی نیست. اگر `MAILTRAP_SANDBOX_INBOX_ID` ست باشد ولی `MAILTRAP_SANDBOX_API_TOKEN` خالی باشد، بک‌اند هنگام بالا آمدن (و اولین ارسال) یک هشدار روشن در لاگ می‌دهد و به‌جای توکن سندباکس از `MAILTRAP_API_TOKEN` (توکن Sending) استفاده می‌کند؛ این حالت معمولا با خطای **401** از سمت Mailtrap رد می‌شود و ایمیل تستی هم نمی‌رسد. راه‌حل: از داشبورد Mailtrap بخش Email Testing توکن همان اینباکس را بگیر و در `MAILTRAP_SANDBOX_API_TOKEN` بگذار و بک‌اند را ری‌استارت کن. خطاهای ارسال در لاگ با کانال و کد وضعیت ثبت می‌شوند (مثلا `channel: "email", status: 401`) تا علت سریع پیدا شود.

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
- اگر پروکسی/ریلی خروجی فعال باشد، ارسال Mailtrap هم از همان مسیر می‌رود (هاست‌های `send.api.mailtrap.io` و `sandbox.api.mailtrap.io` در allowlist ریلی هستند) و در تست outbound پنل ادمین هم دیده می‌شود.
