import jwt from 'jsonwebtoken'
import { config } from '@/core/config'
import { ApiError } from '@/core/errors'

export type TokenPayload =
  | { kind: 'user'; userId: number }
  | { kind: 'admin'; adminId: number; rank: number }

export function signToken(payload: TokenPayload, expiresIn: string): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: expiresIn as jwt.SignOptions['expiresIn'] })
}

export function verifyToken(token: string): TokenPayload {
  try {
    return jwt.verify(token, config.jwtSecret) as TokenPayload
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new ApiError(401, '登录已过期，请重新登录')
    }
    throw new ApiError(401, '登录状态无效')
  }
}

export function readBearer(header: string | undefined): string {
  if (!header?.startsWith('Bearer ')) {
    throw new ApiError(401, '缺少访问令牌')
  }
  return header.slice(7).trim()
}
