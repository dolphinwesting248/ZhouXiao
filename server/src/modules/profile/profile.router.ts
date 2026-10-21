import { Router } from 'express'
import type { RowDataPacket } from 'mysql2/promise'
import { asyncHandler } from '@/core/errors'
import { withPool } from '@/core/db'
import { requireUser } from '@/middleware/auth'

export const profileRouter = Router()

profileRouter.get(
  '/',
  requireUser,
  asyncHandler(async (req, res) => {
    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        `SELECT u.username AS userName, p.nickname, p.gender, p.age
         FROM users u INNER JOIN user_profiles p ON p.user_id = u.id
         WHERE u.id = ?`,
        [req.user!.userId]
      )
      return result
    })

    const record = rows[0]
    if (!record) {
      res.status(404).json({ message: '用户信息不存在' })
      return
    }

    res.json({
      userName: record.userName,
      nickname: record.nickname,
      gender: record.gender,
      age: record.age
    })
  })
)
