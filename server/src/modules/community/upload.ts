import multer from 'multer'
import path from 'node:path'
import crypto from 'node:crypto'
import { config } from '@/core/config'

const storage = multer.diskStorage({
  destination: (_req, _file, resolve) => resolve(null, config.paths.uploads),
  filename: (_req, file, resolve) => {
    const suffix = crypto.randomBytes(8).toString('hex')
    resolve(null, `${Date.now()}-${suffix}${path.extname(file.originalname).toLowerCase()}`)
  }
})

export const imageUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, resolve) => {
    if (!file.mimetype.startsWith('image/')) {
      resolve(new Error('仅支持上传图片'))
      return
    }
    resolve(null, true)
  }
})
