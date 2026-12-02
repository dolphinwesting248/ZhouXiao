import type { RequestHandler } from 'express'
import { ApiError } from '@/core/errors'
import { readBearer, verifyToken } from '@/core/token'
import type { Request } from 'express'

type TokenShape = ReturnType<typeof verifyToken>

declare global {
  namespace Express {
    interface Request {
      user?: { userId: number }
      admin?: { adminId: number; rank: number }
    }
  }
}

function readToken(req: Request): TokenShape {
  return verifyToken(readBearer(req.headers.authorization))
}

export const requireUser: RequestHandler = (req, _res, next) => {
  const payload = readToken(req)
  if (payload.kind !== 'user') {
    next(new ApiError(403, '当前账号无权访问'))
    return
  }

  req.user = { userId: payload.userId }
  next()
}

export const requireAdmin =
  (minRank?: number): RequestHandler =>
  (req, _res, next) => {
    const payload = readToken(req)
    if (payload.kind !== 'admin' || (minRank !== undefined && payload.rank > minRank)) {
      next(new ApiError(403, '当前账号无权访问'))
      return
    }

    req.admin = { adminId: payload.adminId, rank: payload.rank }
    next()
  }
