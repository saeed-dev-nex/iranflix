const baseStyles = `
  body { font-family: 'Tahoma', sans-serif; background-color: #121212; color: #ffffff; margin: 0; padding: 0; direction: rtl; }
  .container { max-width: 600px; margin: 0 auto; background-color: #1e1e1e; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.5); }
  .header { background: linear-gradient(45deg, #00F0FF, #7000FF); padding: 20px; text-align: center; }
  .header h1 { margin: 0; color: #ffffff; font-size: 24px; text-transform: uppercase; letter-spacing: 2px; }
  .content { padding: 30px; line-height: 1.6; color: #e0e0e0; }
  .button { display: inline-block; padding: 12px 24px; background: linear-gradient(45deg, #00F0FF, #7000FF); color: #ffffff; text-decoration: none; border-radius: 4px; font-weight: bold; margin-top: 20px; }
  .footer { background-color: #121212; padding: 20px; text-align: center; font-size: 12px; color: #888888; }
  .highlight { color: #00F0FF; font-weight: bold; }
`;

const wrapTemplate = (title, bodyContent) => `
<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>${baseStyles}</style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>IRFLIX</h1>
    </div>
    <div class="content">
      <h2 style="color: #ffffff; margin-top: 0;">${title}</h2>
      ${bodyContent}
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} Irflix. تمامی حقوق محفوظ است.</p>
      <p>این ایمیل به صورت خودکار ارسال شده است، لطفا پاسخ ندهید.</p>
    </div>
  </div>
</body>
</html>
`;

export const getInvitationTemplate = (link, role) => {
  const roleName =
    {
      full_admin: "ادمین کامل",
      movies_admin: "ادمین فیلم‌ها",
      series_admin: "ادمین سریال‌ها",
      blog_admin: "ادمین بلاگ",
      comments_admin: "ادمین نظرات",
      admin: "ادمین",
    }[role] || role;

  const body = `
    <p>سلام،</p>
    <p>شما به عنوان <span class="highlight">${roleName}</span> به پنل مدیریت <strong>Irflix</strong> دعوت شده‌اید.</p>
    <p>برای تکمیل ثبت‌نام و دسترسی به پنل، لطفا روی دکمه زیر کلیک کنید:</p>
    <div style="text-align: center;">
      <a href="${link}" class="button">پذیرش دعوت و ورود</a>
    </div>
    <p style="margin-top: 20px; font-size: 12px; color: #aaa;">اگر این دعوت‌نامه برای شما نیست، لطفا آن را نادیده بگیرید.</p>
  `;
  return wrapTemplate("دعوت‌نامه همکاری", body);
};

export const getWelcomeTemplate = (name) => {
  const body = `
    <p>سلام <span class="highlight">${name}</span> عزیز،</p>
    <p>به خانواده بزرگ <strong>Irflix</strong> خوش آمدید! حساب کاربری شما با موفقیت ایجاد شد.</p>
    <p>اکنون می‌توانید از تمام امکانات پلتفرم ما استفاده کنید.</p>
    <div style="text-align: center;">
      <a href="${process.env.CLIENT_URL || "#"}" class="button">ورود به سایت</a>
    </div>
  `;
  return wrapTemplate("خوش آمدید!", body);
};

export const getPasswordResetTemplate = (link) => {
  const body = `
    <p>کاربر گرامی،</p>
    <p>درخواستی برای بازیابی رمز عبور حساب کاربری شما دریافت شده است.</p>
    <p>برای تنظیم مجدد رمز عبور خود، لطفا روی دکمه زیر کلیک کنید:</p>
    <div style="text-align: center;">
      <a href="${link}" class="button">بازیابی رمز عبور</a>
    </div>
    <p style="margin-top: 20px; font-size: 12px; color: #aaa;">این لینک تا ۱ ساعت اعتبار دارد. اگر شما این درخواست را نداده‌اید، لطفا این ایمیل را نادیده بگیرید.</p>
  `;
  return wrapTemplate("بازیابی رمز عبور", body);
};

export const getOtpTemplate = (otp) => {
  const body = `
    <p>کاربر گرامی،</p>
    <p>برای تغییر رمز عبور خود، از کد تایید زیر استفاده کنید:</p>
    <div style="text-align: center; margin: 30px 0;">
      <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #00F0FF; background: rgba(0, 240, 255, 0.1); padding: 10px 20px; border-radius: 8px; border: 1px solid rgba(0, 240, 255, 0.3);">${otp}</span>
    </div>
    <p style="font-size: 12px; color: #aaa;">این کد تا ۱۰ دقیقه اعتبار دارد.</p>
  `;
  return wrapTemplate("کد تایید تغییر رمز عبور", body);
};
