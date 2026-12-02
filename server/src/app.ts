import express from 'express'
import cors from 'cors'
import path from 'node:path'
import { promises as fs } from 'node:fs'
import { config } from '@/core/config'
import { errorHandler, notFoundHandler } from '@/core/errors'
import { authRouter } from '@/modules/auth/auth.router'
import { profileRouter } from '@/modules/profile/profile.router'
import { healthRouter } from '@/modules/health/health.router'
import { tipsRouter } from '@/modules/tips/tips.router'
import { chatRouter } from '@/modules/chat/chat.router'
import { communityRouter } from '@/modules/community/community.router'
import { adminRouter } from '@/modules/admin/admin.router'

export async function createApp() {
  await fs.mkdir(config.paths.uploads, { recursive: true })

  const app = express()

  app.use(cors({ origin: config.isProduction ? config.clientOrigin : true, credentials: true }))
  app.use(express.json({ limit: '2mb' }))
  app.use(express.urlencoded({ extended: true }))

  app.use('/uploads', express.static(config.paths.uploads, { maxAge: '7d' }))

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/api/auth', authRouter)
  app.use('/api/profile', profileRouter)
  app.use('/api/health', healthRouter)
  app.use('/api/tips', tipsRouter)
  app.use('/api/chat', chatRouter)
  app.use('/api/community', communityRouter)
  app.use('/api/admin', adminRouter)

  app.use('/api', notFoundHandler)
  app.use(errorHandler)

  if (config.isProduction) {
    app.use(express.static(config.paths.webDist))
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(config.paths.webDist, 'index.html'))
    })
  }

  return app
}
