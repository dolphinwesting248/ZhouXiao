import { Router } from 'express'
import { z } from 'zod'
import path from 'node:path'
import { promises as fs } from 'node:fs'
import type { RowDataPacket } from 'mysql2/promise'
import { asyncHandler, ApiError } from '@/core/errors'
import { withPool } from '@/core/db'
import { config } from '@/core/config'
import { requireAdmin } from '@/middleware/auth'
import { validate } from '@/middleware/validate'
import { idSchema } from '@/utils/schemas'
import { parseJsonArray } from '@/modules/community/post.mapper'

const auditQuerySchema = z.object({
  page: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(20).default(10)
})

export const adminReviewRouter = Router()

adminReviewRouter.get(
  '/posts/pending',
  requireAdmin(),
  validate(auditQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { page, limit } = req.query as unknown as z.infer<typeof auditQuerySchema>

    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        `SELECT p.id, u.nickname AS author, p.title, p.content, p.tags, p.image_urls AS imageUrls, p.created_at AS createdAt
         FROM posts p
         INNER JOIN user_profiles u ON u.user_id = p.author_id
         WHERE p.status = 0 AND p.reviewer_id = ?
         ORDER BY p.id DESC
         LIMIT ? OFFSET ?`,
        [req.admin!.adminId, limit, page * limit]
      )
      return result
    })

    res.json({
      posts: rows.map((row) => ({
        id: row.id,
        author: row.author,
        title: row.title,
        content: row.content,
        tags: parseJsonArray(row.tags),
        images: parseJsonArray(row.imageUrls),
        createdAt: row.createdAt
      }))
    })
  })
)

const reviewSchema = z.object({
  id: idSchema,
  action: z.enum(['approve', 'reject'])
})

adminReviewRouter.post(
  '/posts/review',
  requireAdmin(),
  validate(reviewSchema),
  asyncHandler(async (req, res) => {
    const { id, action } = req.body as z.infer<typeof reviewSchema>

    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        'SELECT id, status, image_urls AS imageUrls FROM posts WHERE id = ? AND reviewer_id = ?',
        [id, req.admin!.adminId]
      )
      return result as Array<{ id: number; status: number; imageUrls: string }>
    })

    const record = rows[0]
    if (!record) {
      throw new ApiError(404, '待审核帖子不存在')
    }
    if (record.status !== 0) {
      throw new ApiError(409, '该帖子已完成审核')
    }

    await withPool(async (pool) => {
      await pool.query('UPDATE posts SET status = ? WHERE id = ?', [action === 'approve' ? 2 : 1, id])
    })

    if (action === 'reject') {
      const images = parseJsonArray(record.imageUrls)
      await Promise.all(
        images
          .filter((url) => url.startsWith('/uploads/'))
          .map((url) => fs.unlink(path.join(config.paths.uploads, path.basename(url))).catch(() => undefined))
      )
    }

    res.json({ message: action === 'approve' ? '帖子已通过' : '帖子已拒绝' })
  })
)
