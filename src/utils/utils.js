export function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export function getOtpHtml(otp) {
  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <meta name="color-scheme" content="light">
        <title>Your sign-in verification code</title>
        <style>
          * { box-sizing: border-box; }
          body { margin: 0; padding: 0; background: #f3f5fa; color: #172033; font-family: Arial, Helvetica, sans-serif; }
          .page { width: 100%; padding: 48px 16px; }
          .card { width: 100%; max-width: 560px; margin: 0 auto; overflow: hidden; border: 1px solid #e7eaf0; border-radius: 18px; background: #fff; box-shadow: 0 16px 40px rgba(23, 32, 51, .08); }
          .header { padding: 24px 36px; background: #172554; }
          .brand { display: flex; align-items: center; gap: 11px; color: #fff; font-size: 15px; font-weight: 700; }
          .brand-mark { display: inline-flex; width: 34px; height: 34px; align-items: center; justify-content: center; border-radius: 10px; background: #5269e8; color: #fff; font-size: 17px; }
          .content { padding: 38px 36px 32px; }
          .eyebrow { margin: 0 0 10px; color: #5269e8; font-size: 12px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; }
          h1 { margin: 0; color: #172033; font-size: 28px; line-height: 1.25; }
          .intro { margin: 16px 0 0; color: #5d687a; font-size: 15px; line-height: 1.7; }
          .code-label { margin: 28px 0 10px; color: #344054; font-size: 13px; font-weight: 700; }
          .code-box { padding: 20px 14px; border: 1px solid #dfe5ff; border-radius: 12px; background: #f5f7ff; color: #344bd1; text-align: center; font-size: 32px; font-weight: 700; letter-spacing: .35em; }
          .notice { display: flex; gap: 12px; margin-top: 22px; padding: 14px 16px; border-radius: 10px; background: #f7f8fb; color: #667085; font-size: 13px; line-height: 1.6; }
          .notice-icon { flex: 0 0 auto; color: #5269e8; font-weight: 700; }
          .footer { padding: 20px 36px; border-top: 1px solid #edf0f5; color: #8992a3; font-size: 12px; line-height: 1.6; }
          @media (max-width: 480px) { .page { padding: 20px 12px; } .header { padding: 22px 24px; } .content { padding: 30px 24px 26px; } .footer { padding: 18px 24px; } h1 { font-size: 24px; } .code-box { font-size: 28px; } }
        </style>
      </head>
      <body>
        <main class="page">
          <section class="card" aria-labelledby="page-title">
            <header class="header">
              <div class="brand"><span class="brand-mark" aria-hidden="true">A</span><span>Account Portal</span></div>
            </header>
            <div class="content">
              <p class="eyebrow">Security verification</p>
              <h1 id="page-title">Verify your email</h1>
              <p class="intro">Enter the one-time verification code below to securely complete your sign-in.</p>
              <p class="code-label">Your verification code</p>
              <div class="code-box" role="text" aria-label="Your verification code is ${otp}">${otp}</div>
              <div class="notice"><span class="notice-icon" aria-hidden="true">!</span><span>This code expires soon. For your protection, never share it with anyone, including our support team.</span></div>
            </div>
            <footer class="footer">If you did not request this code, you can safely ignore this email. No changes will be made to your account.</footer>
          </section>
        </main>
      </body>
    </html>
  `;
}


