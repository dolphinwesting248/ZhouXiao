import { Router } from 'express'
import { z } from 'zod'
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise'
import { asyncHandler, ApiError } from '@/core/errors'
import { withPool, withTransaction } from '@/core/db'
import { requireUser } from '@/middleware/auth'
import { validate } from '@/middleware/validate'
import { idSchema } from '@/utils/schemas'
import { imageUpload } from '@/modules/community/upload'
import { moderate } from '@/modules/community/moderation.service'

export const publishRouter = Router()

const placeholderIcons = ['Memo', 'Reading', 'Food', 'Coffee', 'Basketball', 'Sunny', 'Moon', 'Dish', 'Cherry', 'Sunrise']

const createSchema = z.object({
  title: z.string().trim().min(1, '请输入标题').max(50, '标题最多 50 个字符'),
  content: z.string().trim().min(1, '请输入正文').max(500, '正文最多 500 个字符'),
  tags: z.string().optional().default('[]')
})

publishRouter.post(
  '/posts',
  requireUser,
  imageUpload.array('images', 6),
  validate(createSchema),
  asyncHandler(async (req, res) => {
    const { title, content, tags } = req.body as z.infer<typeof createSchema>
    const userId = req.user!.userId
    const files = (req.files as Express.Multer.File[] | undefined) ?? []

    let parsedTags: string[] = []
    try {
      const value = JSON.parse(tags) as unknown
      parsedTags = Array.isArray(value) ? value.slice(0, 5).map((item) => String(item).slice(0, 12)) : []
    } catch {
      parsedTags = []
    }

    const images =
      files.length > 0
        ? files.map((file) => `/uploads/${file.filename}`)
        : [`icon:${placeholderIcons[Math.floor(Math.random() * placeholderIcons.length)]}`]

    const verdict = await moderate(title, content, parsedTags, images)

    const postId = await withTransaction(async (conn) => {
      let reviewerId: number | null = null
      if (!verdict.legal) {
        const [admins] = await conn.query<RowDataPacket[]>('SELECT id FROM admins ORDER BY RAND() LIMIT 1')
        reviewerId = admins.length > 0 ? (admins[0] as { id: number }).id : null
      }

      const [result] = await conn.query<ResultSetHeader>(
        `INSERT INTO posts (author_id, title, content, tags, image_urls, status, reviewer_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, title, content, JSON.stringify(parsedTags), JSON.stringify(images), verdict.legal ? 2 : 0, reviewerId]
      )

      return result.insertId
    })

    res.status(201).json({
      postId,
      status: verdict.legal ? 'published' : 'pending',
      message: verdict.legal ? '发布成功' : `内容需要人工审核：${verdict.reason || '未通过自动检测'}`
    })
  })
)

const commentSchema = z.object({
  content: z.string().trim().min(1, '请输入评论内容').max(500, '评论最多 500 个字符')
})

publishRouter.post(
  '/posts/:id/comments',
  requireUser,
  validate(z.object({ id: idSchema }), 'params'),
  validate(commentSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }
    const { content } = req.body as z.infer<typeof commentSchema>

    const commentId = await withTransaction(async (conn) => {
      const [visible] = await conn.query<RowDataPacket[]>('SELECT 1 AS found FROM posts WHERE id = ? AND status = 2', [
        id
      ])
      if (visible.length === 0) {
        throw new ApiError(404, '帖子不存在')
      }

      const [result] = await conn.query<ResultSetHeader>(
        'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
        [id, req.user!.userId, content]
      )
      await conn.query('UPDATE posts SET comment_count = comment_count + 1 WHERE id = ?', [id])
      return result.insertId
    })

    res.status(201).json({ commentId, message: '评论已发布' })
  })
)
