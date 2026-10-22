import { z } from 'zod'
import { Router } from 'express'
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise'
import { asyncHandler, ApiError } from '@/core/errors'
import { withPool } from '@/core/db'
import { requireUser } from '@/middleware/auth'
import { validate } from '@/middleware/validate'
import { dateKeySchema } from '@/utils/schemas'
import { diffInDays, isFutureDate, parseDateKey, todayKey } from '@/utils/date'

export const healthRouter = Router()

const text = z.string().trim().max(255, '单个字段最多 255 个字符').optional().default('')

const saveSchema = z.object({
  date: dateKeySchema,
  sleep: text,
  diet: text,
  exercise: text,
  mood: text,
  notes: z.string().trim().max(500, '备注最多 500 个字符').optional().default('')
})

type RecordRow = {
  recordDate: string
  sleep: string | null
  diet: string | null
  exercise: string | null
  mood: string | null
  notes: string | null
  revisionLeft: number
}

healthRouter.get(
  '/days',
  requireUser,
  asyncHandler(async (req, res) => {
    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        'SELECT record_date AS recordDate FROM daily_records WHERE user_id = ? AND record_date <= CURDATE()',
        [req.user!.userId]
      )
      return result as Array<{ recordDate: string }>
    })

    res.json({ days: rows.map((row) => String(row.recordDate).slice(0, 10)) })
  })
)

healthRouter.get(
  '/records/:date',
  requireUser,
  validate(z.object({ date: dateKeySchema }), 'params'),
  asyncHandler(async (req, res) => {
    const { date } = req.params as { date: string }

    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        `SELECT record_date AS recordDate, sleep, diet, exercise, mood, notes, revision_left AS revisionLeft
         FROM daily_records WHERE user_id = ? AND record_date = ?`,
        [req.user!.userId, date]
      )
      return result as RecordRow[]
    })

    const record = rows[0]
    if (!record) {
      res.json({
        exists: false,
        editable: !isFutureDate(date),
        revisionLeft: 3,
        record: { sleep: '', diet: '', exercise: '', mood: '', notes: '' }
      })
      return
    }

    res.json({
      exists: true,
      editable: !isFutureDate(date) && record.revisionLeft > 0,
      revisionLeft: record.revisionLeft,
      record: {
        sleep: record.sleep ?? '',
        diet: record.diet ?? '',
        exercise: record.exercise ?? '',
        mood: record.mood ?? '',
        notes: record.notes ?? ''
      }
    })
  })
)

healthRouter.put(
  '/records/:date',
  requireUser,
  validate(z.object({ date: dateKeySchema }), 'params'),
  validate(saveSchema),
  asyncHandler(async (req, res) => {
    const { date } = req.params as { date: string }
    const body = req.body as z.infer<typeof saveSchema>
    const userId = req.user!.userId

    if (date !== todayKey()) {
      throw new ApiError(400, '只能修改当天的打卡记录')
    }

    const hasContent = [body.sleep, body.diet, body.exercise, body.mood, body.notes].some((value) => value.length > 0)
    if (!hasContent) {
      throw new ApiError(400, '请至少填写一项记录')
    }

    const revisionLeft = await withPool(async (pool) => {
      const [existing] = await pool.query<RowDataPacket[]>(
        'SELECT revision_left AS revisionLeft FROM daily_records WHERE user_id = ? AND record_date = ?',
        [userId, date]
      )

      if (existing.length === 0) {
        await pool.query(
          `INSERT INTO daily_records (user_id, record_date, sleep, diet, exercise, mood, notes, revision_left)
           VALUES (?, ?, ?, ?, ?, ?, ?, 2)`,
          [userId, date, body.sleep, body.diet, body.exercise, body.mood, body.notes]
        )
        return 2
      }

      const current = (existing[0] as { revisionLeft: number }).revisionLeft
      if (current <= 0) {
        throw new ApiError(400, '今日修改次数已用完')
      }

      await pool.query(
        `UPDATE daily_records
         SET sleep = ?, diet = ?, exercise = ?, mood = ?, notes = ?, revision_left = revision_left - 1, updated_at = NOW()
         WHERE user_id = ? AND record_date = ?`,
        [body.sleep, body.diet, body.exercise, body.mood, body.notes, userId, date]
      )
      return current - 1
    })

    res.json({ message: '记录已保存', revisionLeft })
  })
)

healthRouter.get(
  '/summary',
  requireUser,
  asyncHandler(async (req, res) => {
    const rows = await withPool(async (pool) => {
      const [result] = await pool.query<RowDataPacket[]>(
        'SELECT record_date AS recordDate FROM daily_records WHERE user_id = ? AND record_date <= CURDATE()',
        [req.user!.userId]
      )
      return result as Array<{ recordDate: string }>
    })

    const days = rows
      .map((row) => parseDateKey(String(row.recordDate).slice(0, 10)))
      .sort((a, b) => a.getTime() - b.getTime())

    const today = parseDateKey(todayKey())
    let longestStreak = 0
    let running = 0
    let previous: Date | null = null

    for (const day of days) {
      running = previous && diffInDays(previous, day) === 1 ? running + 1 : 1
      longestStreak = Math.max(longestStreak, running)
      previous = day
    }

    let currentStreak = 0
    if (days.length > 0) {
      const last = days[days.length - 1]
      if (diffInDays(last, today) <= 1) {
        currentStreak = 1
        for (let index = days.length - 1; index > 0; index -= 1) {
          if (diffInDays(days[index - 1], days[index]) === 1) {
            currentStreak += 1
          } else {
            break
          }
        }
      }
    }

    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0)
    const monthDays = days.filter(
      (day) => day.getTime() >= monthStart.getTime() && day.getTime() <= monthEnd.getTime()
    ).length

    const weekStart = new Date(today)
    weekStart.setDate(today.getDate() - today.getDay())
    const weekDays = days.filter((day) => day.getTime() >= weekStart.getTime()).length

    res.json({
      totalDays: days.length,
      currentStreak,
      longestStreak,
      monthDays,
      weekDays,
      completionRate: monthEnd.getDate() === 0 ? 0 : Math.round((monthDays / monthEnd.getDate()) * 100)
    })
  })
)
