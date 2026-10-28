import { z } from 'zod'
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import type { RowDataPacket } from 'mysql2/promise'
import { asyncHandler, ApiError } from '@/core/errors'
import { withPool } from '@/core/db'
import { signToken } from '@/core/token'
import { validate } from '@/middleware/validate'
import { authLimiter } from '@/middleware/rateLimit'
import { passwordSchema, userNameSchema } from '@/utils/schemas'

const loginSchema = z.object({
  adminName: userNameSchema,
  password: passwordSchema
})

export const adminAuthRouter = Router()

adminAuthRouter.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { adminName, password } = req.body as z.infer<typeof loginSchema>

    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        'SELECT id, admin_name AS adminName, password_hash AS passwordHash, rank_level AS rankLevel FROM admins WHERE admin_name = ?',
        [adminName]
      )
      return result as Array<{ id: number; adminName: string; passwordHash: string; rankLevel: number }>
    })

    const admin = rows[0]
    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      throw new ApiError(401, '账号或密码错误')
    }

    await withPool(async (pool) => {
      await pool.query('UPDATE admins SET last_login_at = NOW() WHERE id = ?', [admin.id])
    })

    res.json({
      token: signToken({ kind: 'admin', adminId: admin.id, rank: admin.rankLevel }, '8h'),
      adminName: admin.adminName,
      rank: admin.rankLevel
    })
  })
)
