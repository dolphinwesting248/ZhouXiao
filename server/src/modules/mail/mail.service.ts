import nodemailer from 'nodemailer'
import { config } from '@/core/config'

const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.port === 465,
  auth: { user: config.smtp.user, pass: config.smtp.pass },
  pool: true,
  maxConnections: 3
})

const purposeText = {
  register: '注册',
  reset: '重置密码'
} as const

function buildHtml(code: string, purpose: keyof typeof purposeText): string {
  return `<!doctype html>
<html lang="zh-CN">
  <body style="margin:0;padding:32px;background:#f7f4f0;font-family:'PingFang SC','Microsoft YaHei',sans-serif;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;">
      <h2 style="margin:0 0 16px;color:#2f2a26;">昼晓 · ${purposeText[purpose]}验证码</h2>
      <p style="margin:0 0 24px;color:#6d635c;line-height:1.7;">您正在${purposeText[purpose]}昼晓账号，请在 15 分钟内输入以下验证码：</p>
      <p style="margin:0 0 24px;font-size:32px;letter-spacing:8px;color:#e8622c;font-weight:600;">${code}</p>
      <p style="margin:0;color:#a39a93;font-size:13px;line-height:1.7;">如果这不是您本人的操作，请忽略这封邮件。</p>
    </div>
  </body>
</html>`
}

export async function sendCodeMail(email: string, code: string, purpose: keyof typeof purposeText) {
  await transporter.sendMail({
    from: `"昼晓" <${config.smtp.user}>`,
    to: email,
    subject: `昼晓${purposeText[purpose]}验证码`,
    html: buildHtml(code, purpose)
  })
}
