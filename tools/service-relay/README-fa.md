# رله سرویس IRFLIX (Service Relay)

یک پروکسی فوروارد کوچک و بدون وابستگی که روی یک سرور خارج از شبکه فیلترشده اجرا می‌شود تا بک‌اند IRFLIX از طریق آن به TMDB، ارائه‌دهنده‌های هوش مصنوعی (Groq، Cloudflare، OpenRouter، Gemini)، OpenSubtitles و گوگل برسد.

این رله **پروکسی باز نیست**:

- هر درخواست باید هدر `x-relay-token` با مقدار درست داشته باشد.
- فقط هاست‌های مشخص (TMDB، Groq، Cloudflare، OpenRouter، Gemini، OpenSubtitles، گوگل) مجازند.
- فقط مقصدهای `https` قبول می‌شوند.

## نصب روی VPS خارجی

پیش‌نیاز: Node.js نسخه ۱۸ یا بالاتر. هیچ `npm install` لازم نیست.

```bash
# روی VPS (مثلاً هتزنر/اوواله/هر سرور خارج از شبکه فیلترشده)
mkdir -p /opt/irflix-relay && cd /opt/irflix-relay
# دو فایل relay-server.js و package.json را اینجا کپی کن

# یک توکن طولانی تصادفی بساز:
openssl rand -hex 32

RELAY_TOKEN=<توکن-ساخته‌شده> RELAY_PORT=8787 node relay-server.js
```

برای اجرای دائمی با systemd:

```ini
# /etc/systemd/system/irflix-relay.service
[Unit]
Description=IRFLIX service relay
After=network.target

[Service]
WorkingDirectory=/opt/irflix-relay
Environment=RELAY_TOKEN=<توکن-ساخته‌شده>
Environment=RELAY_PORT=8787
ExecStart=/usr/bin/node relay-server.js
Restart=always
User=nobody

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now irflix-relay
```

## HTTPS (مهم)

توکن رله و کلیدهای API داخل هدرهای فورواردشده‌اند؛ رله را پشت یک ریورس‌پروکسی HTTPS بگذار تا رمزنگاری شوند. ساده‌ترین راه Caddy است:

```
relay.example.com {
    reverse_proxy 127.0.0.1:8787
}
```

بعد در فایروال VPS فقط پورت 443 را باز بگذار و 8787 را ببند.

## تنظیم سمت بک‌اند IRFLIX

در `backend/.env`:

```env
SERVICE_RELAY_URL=https://relay.example.com
SERVICE_RELAY_TOKEN=<همان توکن>
```

سپس بک‌اند را ری‌استارت کن و از پنل/endpoint تشخیص وضعیت تست بگیر:
`GET /api/admin/outbound-test` (فقط سوپرادمین) — برای هر سرویس حالت اتصال (direct/proxy/relay) و نتیجه را نشان می‌دهد.

## متغیرهای محیطی رله

| متغیر | پیش‌فرض | توضیح |
|---|---|---|
| `RELAY_TOKEN` | — (اجباری، حداقل ۱۶ کاراکتر) | توکن مشترک با بک‌اند |
| `RELAY_PORT` | `8787` | پورت گوش‌دادن |
| `RELAY_TIMEOUT_MS` | `30000` | تایم‌اوت درخواست به سرویس مقصد |
| `RELAY_MAX_BODY_BYTES` | `10485760` | سقف حجم بدنه درخواست |

## تست سریع

```bash
curl https://relay.example.com/health
# {"ok":true}

curl -H "x-relay-token: <توکن>" \
  "https://relay.example.com/proxy?url=https%3A%2F%2Fapi.themoviedb.org%2F3%2Fconfiguration"
```
