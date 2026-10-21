import { Router } from 'express'
import type { RowDataPacket } from 'mysql2/promise'
import { asyncHandler } from '@/core/errors'
import { withPool } from '@/core/db'

export const tipsRouter = Router()

tipsRouter.get(
  '/today',
  asyncHandler(async (_req, res) => {
    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        'SELECT content FROM daily_tips WHERE is_enabled = 1 ORDER BY RAND() LIMIT 1'
      )
      return result
    })

    res.json({ content: rows[0]?.content ?? '今天也要好好照顾自己。' })
  })
)
