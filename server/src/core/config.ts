import 'dotenv/config'
import path from 'node:path'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET 至少 16 个字符'),
  DB_HOST: z.string().default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().default(3306),
  DB_NAME: z.string(),
  DB_USER: z.string(),
  DB_PASSWORD: z.string(),
  SMTP_HOST: z.string().default('smtp.163.com'),
  SMTP_PORT: z.coerce.number().int().default(465),
  SMTP_USER: z.string(),
  SMTP_PASS: z.string(),
  LLM_BASE_URL: z.string().url(),
  LLM_API_KEY: z.string().min(1, '请填写模型服务 API Key'),
  LLM_CHAT_MODEL: z.string().default('deepseek-flash'),
  LLM_AUDIT_MODEL: z.string().default('deepseek-flash')
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  const detail = parsed.error.issues.map((item) => `${item.path.join('.')}: ${item.message}`).join('; ')
  console.error(`环境变量配置错误：${detail}`)
  process.exit(1)
}

const env = parsed.data
const serverRoot = path.resolve(__dirname, '../..')

export const config = {
  nodeEnv: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  port: env.PORT,
  clientOrigin: env.CLIENT_ORIGIN,
  jwtSecret: env.JWT_SECRET,
  db: {
    host: env.DB_HOST,
    port: env.DB_PORT,
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD
  },
  smtp: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS
  },
  llm: {
    baseUrl: env.LLM_BASE_URL,
    apiKey: env.LLM_API_KEY,
    chatModel: env.LLM_CHAT_MODEL,
    auditModel: env.LLM_AUDIT_MODEL
  },
  paths: {
    uploads: path.join(serverRoot, 'uploads'),
    webDist: path.resolve(serverRoot, '../web/dist')
  }
}
