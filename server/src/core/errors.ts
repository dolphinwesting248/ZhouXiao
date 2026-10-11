import type { ErrorRequestHandler, RequestHandler } from 'express'

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export const asyncHandler =
  (handler: RequestHandler): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next)
  }

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ApiError) {
    res.status(error.status).json({ message: error.message })
    return
  }

  if (error && typeof error === 'object' && 'code' in error && error.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ message: '文件大小超出限制' })
    return
  }

  console.error(error)
  res.status(500).json({ message: '服务器繁忙，请稍后再试' })
}

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new ApiError(404, '接口不存在'))
}
