import { Router } from 'express'
import { z } from 'zod'
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise'
import { asyncHandler, ApiError } from '@/core/errors'
import { withPool, withTransaction } from '@/core/db'
import { requireUser } from '@/middleware/auth'
import { validate } from '@/middleware/validate'
import { idSchema } from '@/utils/schemas'
import { postSelect, toPost } from '@/modules/community/post.mapper'

export const postRouter = Router()

const listSchema = z.object({
  page: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(20).default(10),
  sort: z.enum(['latest', 'likes', 'collects', 'comments']).default('latest')
})

const sortClause: Record<z.infer<typeof listSchema>['sort'], string> = {
  latest: 'p.created_at DESC, p.id DESC',
  likes: 'p.like_count DESC, p.id DESC',
  collects: 'p.collect_count DESC, p.id DESC',
  comments: 'p.comment_count DESC, p.id DESC'
}

const idParam = z.object({ id: idSchema })

postRouter.get(
  '/posts',
  requireUser,
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => {
    const { page, limit, sort } = req.query as unknown as z.infer<typeof listSchema>
    const userId = req.user!.userId

    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        `${postSelect}
         WHERE p.status = 2
         ORDER BY ${sortClause[sort]}
         LIMIT ? OFFSET ?`,
        [userId, userId, limit, page * limit]
      )
      return result
    })

    res.json({ posts: rows.map(toPost) })
  })
)

postRouter.get(
  '/posts/:id',
  requireUser,
  validate(idParam, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }

    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(`${postSelect} WHERE p.id = ? AND p.status = 2`, [
        req.user!.userId,
        req.user!.userId,
        id
      ])
      return result
    })

    const row = rows[0]
    if (!row) {
      throw new ApiError(404, '帖子不存在')
    }

    res.json({ post: toPost(row) })
  })
)

postRouter.post(
  '/posts/:id/refresh',
  requireUser,
  validate(idParam, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }

    await withPool(async (pool) => {
      await pool.query('UPDATE posts SET is_fresh = 0 WHERE id = ? AND author_id = ?', [id, req.user!.userId])
    })

    res.json({ message: '已读' })
  })
)

async function ensureVisible(postId: number) {
  const rows = await withPool(async (pool) => {
    const [result] = await pool.query<RowDataPacket[]>('SELECT 1 AS found FROM posts WHERE id = ? AND status = 2', [
      postId
    ])
    return result
  })

  if (rows.length === 0) {
    throw new ApiError(404, '帖子不存在')
  }
}

postRouter.put(
  '/posts/:id/like',
  requireUser,
  validate(idParam, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }
    const userId = req.user!.userId

    await ensureVisible(id)

    const liked = await withTransaction(async (conn) => {
      const [existing] = await conn.query<RowDataPacket[]>(
        'SELECT 1 AS found FROM post_likes WHERE post_id = ? AND user_id = ?',
        [id, userId]
      )

      if (existing.length > 0) {
        await conn.query('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?', [id, userId])
        await conn.query('UPDATE posts SET like_count = GREATEST(like_count - 1, 0) WHERE id = ?', [id])
        return false
      }

      await conn.query('INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)', [id, userId])
      await conn.query('UPDATE posts SET like_count = like_count + 1 WHERE id = ?', [id])
      return true
    })

    res.json({ liked })
  })
)

postRouter.put(
  '/posts/:id/collect',
  requireUser,
  validate(idParam, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }
    const userId = req.user!.userId

    await ensureVisible(id)

    const collected = await withTransaction(async (conn) => {
      const [existing] = await conn.query<RowDataPacket[]>(
        'SELECT 1 AS found FROM post_collects WHERE post_id = ? AND user_id = ?',
        [id, userId]
      )

      if (existing.length > 0) {
        await conn.query('DELETE FROM post_collects WHERE post_id = ? AND user_id = ?', [id, userId])
        await conn.query('UPDATE posts SET collect_count = GREATEST(collect_count - 1, 0) WHERE id = ?', [id])
        return false
      }

      await conn.query('INSERT INTO post_collects (post_id, user_id) VALUES (?, ?)', [id, userId])
      await conn.query('UPDATE posts SET collect_count = collect_count + 1 WHERE id = ?', [id])
      return true
    })

    res.json({ collected })
  })
)

postRouter.delete(
  '/posts/:id',
  requireUser,
  validate(idParam, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }

    const affected = await withPool(async (pool) => {
      const [result] = await pool.query<ResultSetHeader>('DELETE FROM posts WHERE id = ? AND author_id = ?', [
        id,
        req.user!.userId
      ])
      return result.affectedRows
    })

    if (affected === 0) {
      throw new ApiError(404, '帖子不存在或无权删除')
    }

    res.json({ message: '帖子已删除' })
  })
)
