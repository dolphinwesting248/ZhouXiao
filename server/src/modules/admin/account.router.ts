import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise'
import { asyncHandler, ApiError } from '@/core/errors'
import { withPool, withTransaction } from '@/core/db'
import { requireAdmin } from '@/middleware/auth'
import { validate } from '@/middleware/validate'
import { idSchema, passwordSchema, userNameSchema } from '@/utils/schemas'

export const adminAccountRouter = Router()

const accountQuerySchema = z.object({
  keyword: z.string().trim().max(20).optional().default(''),
  rank: z.coerce.number().int().min(1).max(2).optional()
})

adminAccountRouter.get(
  '/accounts',
  requireAdmin(1),
  validate(accountQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { keyword, rank } = req.query as unknown as z.infer<typeof accountQuerySchema>

    const rows = await withPool(async (pool) => {
      const params: unknown[] = [req.admin!.adminId, `%${keyword}%`]
      let condition = 'id <> ? AND admin_name LIKE ?'
      if (rank !== undefined) {
        condition += ' AND rank_level = ?'
        params.push(rank)
      }

      const [result] = await pool.query<RowDataPacket[]>(
        `SELECT id, admin_name AS adminName, rank_level AS rank, created_at AS createdAt, last_login_at AS lastLoginAt
         FROM admins WHERE ${condition} ORDER BY id`,
        params
      )
      return result
    })

    res.json({ accounts: rows })
  })
)

const createAccountSchema = z.object({
  adminName: userNameSchema,
  password: passwordSchema,
  rank: z.coerce.number().int().min(1).max(2)
})

adminAccountRouter.post(
  '/accounts',
  requireAdmin(1),
  validate(createAccountSchema),
  asyncHandler(async (req, res) => {
    const { adminName, password, rank } = req.body as z.infer<typeof createAccountSchema>

    const duplicated = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>('SELECT 1 AS found FROM admins WHERE admin_name = ?', [adminName])
      return result
    })
    if (duplicated.length > 0) {
      throw new ApiError(409, '该管理员账号已存在')
    }

    const hash = await bcrypt.hash(password, 12)
    await withPool(async (pool) => {
      await pool.query('INSERT INTO admins (admin_name, password_hash, rank_level) VALUES (?, ?, ?)', [
        adminName,
        hash,
        rank
      ])
    })

    res.status(201).json({ message: '管理员账号已创建' })
  })
)

const updateAccountSchema = z.object({
  id: idSchema,
  password: passwordSchema.optional()
})

adminAccountRouter.patch(
  '/accounts/:id',
  requireAdmin(1),
  validate(z.object({ id: idSchema }), 'params'),
  validate(updateAccountSchema, 'body'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }
    const { password } = req.body as z.infer<typeof updateAccountSchema>

    if (!password) {
      throw new ApiError(400, '请提供新的密码')
    }

    const hash = await bcrypt.hash(password, 12)
    const affected = await withPool(async (pool) => {
      const [result] = await pool.query<ResultSetHeader>('UPDATE admins SET password_hash = ? WHERE id = ?', [hash, id])
      return result.affectedRows
    })

    if (affected === 0) {
      throw new ApiError(404, '管理员不存在')
    }

    res.json({ message: '密码已更新' })
  })
)

adminAccountRouter.delete(
  '/accounts/:id',
  requireAdmin(1),
  validate(z.object({ id: idSchema }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }

    if (id === req.admin!.adminId) {
      throw new ApiError(400, '不能删除当前登录的账号')
    }

    await withTransaction(async (conn) => {
      const [others] = await conn.query<RowDataPacket[]>('SELECT id FROM admins WHERE id <> ?', [id])

      if (others.length > 0) {
        const fallback = (others[Math.floor(Math.random() * others.length)] as { id: number }).id
        await conn.query('UPDATE posts SET reviewer_id = ? WHERE reviewer_id = ? AND status = 0', [fallback, id])
      } else {
        await conn.query('UPDATE posts SET reviewer_id = NULL WHERE reviewer_id = ? AND status = 0', [id])
      }

      await conn.query('DELETE FROM admins WHERE id = ?', [id])
    })

    res.json({ message: '管理员已删除' })
  })
)
