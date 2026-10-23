import { z } from 'zod'
import { Router } from 'express'
import multer from 'multer'
import path from 'node:path'
import crypto from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { config } from '@/core/config'
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise'
import { asyncHandler, ApiError } from '@/core/errors'
import { withPool } from '@/core/db'
import { requireUser } from '@/middleware/auth'
import { validate } from '@/middleware/validate'
import { dateKeySchema } from '@/utils/schemas'
import { buildUserContent, chatStream, type HistoryMessage } from '@/modules/ai/llm.service'

export const chatRouter = Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 9 }
})

const sourceSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('plain') }),
  z.object({ type: z.literal('record'), date: dateKeySchema }),
  z.object({ type: z.literal('attachment') })
])

const streamSchema = z.object({
  conversationId: z.coerce.number().int().positive().nullable().optional(),
  query: z.string().trim().min(1, '请输入内容').max(2000),
  source: z
    .union([sourceSchema, z.string()])
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined
      if (typeof value !== 'string') return value
      try {
        return sourceSchema.parse(JSON.parse(value))
      } catch {
        return undefined
      }
    })
})

type ConversationRow = { id: number; title: string; updatedAt: Date }

chatRouter.get(
  '/conversations',
  requireUser,
  asyncHandler(async (req, res) => {
    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        'SELECT id, title, updated_at AS updatedAt FROM conversations WHERE user_id = ? ORDER BY updated_at DESC',
        [req.user!.userId]
      )
      return result as ConversationRow[]
    })

    res.json({ conversations: rows.map((row) => ({ id: row.id, title: row.title, updatedAt: row.updatedAt })) })
  })
)

chatRouter.get(
  '/conversations/:id/messages',
  requireUser,
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }

    const messages = await withPool(async (pool) => {
      const [owned] = await pool.query<RowDataPacket[]>(
        'SELECT 1 AS found FROM conversations WHERE id = ? AND user_id = ?',
        [id, req.user!.userId]
      )
      if (owned.length === 0) {
        throw new ApiError(404, '会话不存在')
      }

      const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT id, role, content, created_at AS createdAt FROM messages WHERE conversation_id = ? ORDER BY id',
        [id]
      )
      return rows as Array<{ id: number; role: string; content: string; createdAt: Date }>
    })

    res.json({ messages })
  })
)

const renameSchema = z.object({ title: z.string().trim().min(1).max(50, '标题最多 50 个字符') })

chatRouter.patch(
  '/conversations/:id',
  requireUser,
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  validate(renameSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }
    const { title } = req.body as z.infer<typeof renameSchema>

    const affected = await withPool(async (pool) => {
      const [result] = await pool.query<ResultSetHeader>(
        'UPDATE conversations SET title = ? WHERE id = ? AND user_id = ?',
        [title, id, req.user!.userId]
      )
      return result.affectedRows
    })

    if (affected === 0) {
      throw new ApiError(404, '会话不存在')
    }

    res.json({ message: '标题已更新' })
  })
)

chatRouter.delete(
  '/conversations/:id',
  requireUser,
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: number }

    const affected = await withPool(async (pool) => {
      const [owned] = await pool.query<RowDataPacket[]>('SELECT 1 AS found FROM conversations WHERE id = ? AND user_id = ?', [
        id,
        req.user!.userId
      ])
      if (owned.length === 0) {
        return 0
      }

      await pool.query(
        'DELETE m FROM messages m INNER JOIN conversations c ON c.id = m.conversation_id WHERE c.id = ? AND c.user_id = ?',
        [id, req.user!.userId]
      )
      const [result] = await pool.query<ResultSetHeader>('DELETE FROM conversations WHERE id = ? AND user_id = ?', [
        id,
        req.user!.userId
      ])
      return result.affectedRows
    })

    if (affected === 0) {
      throw new ApiError(404, '会话不存在')
    }

    res.json({ message: '会话已删除' })
  })
)

chatRouter.post(
  '/stream',
  requireUser,
  upload.array('files', 9),
  validate(streamSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as unknown as z.infer<typeof streamSchema>
    const userId = req.user!.userId

    let inputs: Record<string, unknown> = { type: 'plain' }
    let imageUrls: string[] = []

    if (body.source?.type === 'record') {
      const recordDate = body.source.date
      const rows = await withPool(async (pool) => {
        const [result] = await pool.query<RowDataPacket[]>(
          'SELECT sleep, diet, exercise FROM daily_records WHERE user_id = ? AND record_date = ?',
          [userId, recordDate]
        )
        return result as Array<{ sleep: string | null; diet: string | null; exercise: string | null }>
      })

      const row = rows[0]
      if (!row) {
        throw new ApiError(404, '所选日期没有打卡记录')
      }
      inputs = { type: 'record', date: recordDate, sleep: row.sleep ?? '', diet: row.diet ?? '', exercise: row.exercise ?? '' }
    } else if (body.source?.type === 'attachment') {
      const files = (req.files as Express.Multer.File[] | undefined) ?? []
      if (files.length === 0) {
        throw new ApiError(400, '请先选择附件')
      }

      const textParts: string[] = []
      for (const file of files) {
        if (file.mimetype.startsWith('image/')) {
          const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname).toLowerCase()}`
          await writeFile(path.join(config.paths.uploads, filename), file.buffer)
          imageUrls.push(`/uploads/${filename}`)
          continue
        }

        if (file.mimetype.startsWith('text/') || /\.(txt|md)$/i.test(file.originalname)) {
          textParts.push(`附件《${file.originalname}》内容：\n${file.buffer.toString('utf8').slice(0, 4000)}`)
        }
      }

      inputs = { type: 'attachment', attachments: textParts }
    }

    const conversation = body.conversationId
      ? await withPool(async (pool) => {
          const [rows] = await pool.query<RowDataPacket[]>(
            'SELECT id, title, updated_at AS updatedAt FROM conversations WHERE id = ? AND user_id = ?',
            [body.conversationId!, userId]
          )
          return (rows as ConversationRow[])[0]
        })
      : undefined

    if (body.conversationId && !conversation) {
      throw new ApiError(404, '会话不存在')
    }

    const history: HistoryMessage[] = conversation
      ? await withPool(async (pool) => {
          const [rows] = await pool.query<RowDataPacket[]>(
            'SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY id',
            [conversation.id]
          )
          return rows as HistoryMessage[]
        })
      : []

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    })

    const send = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`)
    }

    let answer = ''
    let conversationId = conversation?.id ?? 0

    try {
      const userContent = await buildUserContent(body.query, inputs, imageUrls)

      for await (const delta of chatStream(history, userContent)) {
        answer += delta
        send({ type: 'delta', content: delta })
      }

      const saved = await withPool(async (pool) => {
        if (!conversationId) {
          const [created] = await pool.query<ResultSetHeader>(
            'INSERT INTO conversations (user_id, title) VALUES (?, ?)',
            [userId, body.query.slice(0, 20)]
          )
          conversationId = created.insertId
        } else {
          await pool.query('UPDATE conversations SET updated_at = NOW() WHERE id = ?', [conversationId])
        }

        await pool.query(
          `INSERT INTO messages (conversation_id, role, content) VALUES (?, 'user', ?), (?, 'assistant', ?)`,
          [conversationId, body.query, conversationId, answer]
        )

        return { conversationId, title: conversation?.title ?? body.query.slice(0, 20) }
      })

      send({ type: 'done', conversationId: saved.conversationId, title: saved.title })
    } catch (error) {
      send({ type: 'error', message: error instanceof ApiError ? error.message : '模型服务暂时不可用' })
    } finally {
      res.end()
    }
  })
)
