import type { RequestHandler } from 'express'
import type { ZodType } from 'zod'
import { ApiError } from '@/core/errors'

type Source = 'body' | 'query' | 'params'

export function validate<T>(schema: ZodType<T>, source: Source = 'body'): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source])
    if (!result.success) {
      next(new ApiError(400, result.error.issues[0]?.message ?? '请求参数不合法'))
      return
    }

    Object.defineProperty(req, source, {
      value: result.data,
      writable: true,
      enumerable: true,
      configurable: true
    })
    next()
  }
}
