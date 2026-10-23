import { Router } from 'express'
import { z } from 'zod'
import type { RowDataPacket } from 'mysql2/promise'
import { asyncHandler } from '@/core/errors'
import { withPool, withTransaction } from '@/core/db'
import { requireUser } from '@/middleware/auth'
import { validate } from '@/middleware/validate'
import { idSchema } from '@/utils/schemas'

export const commentRouter = Router()

const idParam = z.object({ id: idSchema })
const listSchema = z.object({
  cursor: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  sort: z.enum(['latest', 'hot']).default('latest')
})

commentRouter.get(
  '/posts/:id/comments',
  requireUser,
  validate(idParam, 'params'),
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }
    const { cursor, limit, sort } = req.query as unknown as {
      cursor?: number
      limit: number
      sort: 'latest' | 'hot'
    }

    const rows = await withPool(async (pool) => {
      const params: unknown[] = [req.user!.userId, id]
      let condition = 'c.post_id = ?'
      if (cursor) {
        condition += ' AND c.id > ?'
        params.push(cursor)
      }
      params.push(limit)

      const [result] = await pool.query<RowDataPacket[]>(
        `SELECT c.id, c.user_id AS userId, u.nickname AS authorName, c.content,
                c.like_count AS likeCount, c.created_at AS createdAt,
                EXISTS (SELECT 1 FROM comment_likes cl WHERE cl.comment_id = c.id AND cl.user_id = ?) AS liked
         FROM comments c
         INNER JOIN user_profiles u ON u.user_id = c.user_id
         WHERE ${condition}
         ORDER BY ${sort === 'latest' ? 'c.id' : 'c.like_count DESC, c.id'}
         LIMIT ?`,
        params
      )
      return result
    })

    res.json({
      comments: rows.map((row) => ({
        ...row,
        liked: Boolean(row.liked)
      }))
    })
  })
)

commentRouter.put(
  '/comments/:id/like',
  requireUser,
  validate(idParam, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }
    const userId = req.user!.userId

    const liked = await withTransaction(async (conn) => {
      const [existing] = await conn.query<RowDataPacket[]>(
        'SELECT 1 AS found FROM comment_likes WHERE comment_id = ? AND user_id = ?',
        [id, userId]
      )

      if (existing.length > 0) {
        await conn.query('DELETE FROM comment_likes WHERE comment_id = ? AND user_id = ?', [id, userId])
        await conn.query('UPDATE comments SET like_count = GREATEST(like_count - 1, 0) WHERE id = ?', [id])
        return false
      }

      await conn.query('INSERT INTO comment_likes (comment_id, user_id) VALUES (?, ?)', [id, userId])
      await conn.query('UPDATE comments SET like_count = like_count + 1 WHERE id = ?', [id])
      return true
    })

    res.json({ liked })
  })
)
