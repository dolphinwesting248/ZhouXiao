import { z } from 'zod'
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise'
import { asyncHandler, ApiError } from '@/core/errors'
import { withPool, withTransaction } from '@/core/db'
import { signToken } from '@/core/token'
import { validate } from '@/middleware/validate'
import { authLimiter } from '@/middleware/rateLimit'
import { codeSchema, emailSchema, passwordSchema, purposeSchema, userNameSchema } from '@/utils/schemas'
import { randomDigits, randomNickname } from '@/utils/random'
import { sendCodeMail } from '@/modules/mail/mail.service'

export const authRouter = Router()

type CodePurpose = 'register' | 'reset'

const loginSchema = z.object({
  userName: userNameSchema,
  password: passwordSchema,
  remember: z.boolean().optional().default(false)
})

authRouter.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { userName, password, remember } = req.body as z.infer<typeof loginSchema>

    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        'SELECT id, password_hash AS passwordHash FROM users WHERE username = ?',
        [userName]
      )
      return result as Array<{ id: number; passwordHash: string }>
    })

    const record = rows[0]
    if (!record || !(await bcrypt.compare(password, record.passwordHash))) {
      throw new ApiError(401, '账号或密码错误')
    }

    await withPool(async (pool) => {
      await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [record.id])
    })

    const token = signToken({ kind: 'user', userId: record.id }, remember ? '7d' : '12h')
    res.json({ token })
  })
)

const sendCodeSchema = z.object({ email: emailSchema, purpose: purposeSchema })

authRouter.post(
  '/verification-codes',
  authLimiter,
  validate(sendCodeSchema),
  asyncHandler(async (req, res) => {
    const { email, purpose } = req.body as z.infer<typeof sendCodeSchema>

    if (purpose === 'register') {
      const rows = await withPool(async (pool) => {
        const [result] = await pool.query<RowDataPacket[]>('SELECT 1 AS found FROM users WHERE email = ?', [email])
        return result
      })
      if (rows.length > 0) {
        throw new ApiError(409, '该邮箱已注册')
      }
    }

    const lastRows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        'SELECT created_at AS createdAt FROM verification_codes WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
        [email, purpose]
      )
      return result as Array<{ createdAt: Date }>
    })

    const previous = lastRows[0]?.createdAt
    if (previous && Date.now() - new Date(previous).getTime() < 60_000) {
      throw new ApiError(429, '验证码发送过于频繁，请 60 秒后再试')
    }

    const code = randomDigits(6)

    await withPool(async (pool) => {
      await pool.query('DELETE FROM verification_codes WHERE email = ? AND purpose = ?', [email, purpose])
      await pool.query(
        'INSERT INTO verification_codes (email, code, purpose, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))',
        [email, code, purpose]
      )
    })

    await sendCodeMail(email, code, purpose)
    res.status(201).json({ message: '验证码已发送，请查收邮箱' })
  })
)

async function consumeCode(email: string, purpose: CodePurpose, code: string) {
  const rows = await withPool(async (pool) => {
    const [result] = await pool.query<RowDataPacket[]>(
      'SELECT id, code, expires_at AS expiresAt, used_at AS usedAt FROM verification_codes WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
      [email, purpose]
    )
    return result as Array<{ id: number; code: string; expiresAt: Date; usedAt: Date | null }>
  })

  const record = rows[0]
  if (!record || record.usedAt) {
    throw new ApiError(400, '请先获取验证码')
  }
  if (record.code !== code) {
    throw new ApiError(400, '验证码错误')
  }
  if (new Date(record.expiresAt).getTime() < Date.now()) {
    throw new ApiError(400, '验证码已过期')
  }

  await withPool(async (pool) => {
    await pool.query('UPDATE verification_codes SET used_at = NOW() WHERE id = ?', [record.id])
  })
}

const registerSchema = z.object({
  userName: userNameSchema,
  password: passwordSchema,
  email: emailSchema,
  code: codeSchema
})

authRouter.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { userName, password, email, code } = req.body as z.infer<typeof registerSchema>

    const duplicated = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        'SELECT 1 AS found FROM users WHERE username = ? OR email = ?',
        [userName, email]
      )
      return result
    })
    if (duplicated.length > 0) {
      throw new ApiError(409, '账号或邮箱已被使用')
    }

    await consumeCode(email, 'register', code)

    const hash = await bcrypt.hash(password, 12)

    await withTransaction(async (conn) => {
      const [created] = await conn.query<ResultSetHeader>(
        'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
        [userName, email, hash]
      )
      await conn.query('INSERT INTO user_profiles (user_id, nickname) VALUES (?, ?)', [
        created.insertId,
        randomNickname()
      ])
    })

    res.status(201).json({ message: '注册成功，请登录' })
  })
)

const resetSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  code: codeSchema
})

authRouter.post(
  '/password-reset',
  authLimiter,
  validate(resetSchema),
  asyncHandler(async (req, res) => {
    const { email, password, code } = req.body as z.infer<typeof resetSchema>

    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        'SELECT id, username AS userName FROM users WHERE email = ?',
        [email]
      )
      return result as Array<{ id: number; userName: string }>
    })

    const record = rows[0]
    if (!record) {
      throw new ApiError(404, '该邮箱尚未注册')
    }

    await consumeCode(email, 'reset', code)

    const hash = await bcrypt.hash(password, 12)
    await withPool(async (pool) => {
      await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, record.id])
    })

    res.json({ message: '密码已重置，请使用新密码登录', userName: record.userName })
  })
)
