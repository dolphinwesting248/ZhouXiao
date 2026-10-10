import mysql from 'mysql2/promise'
import type { Pool, RowDataPacket, ResultSetHeader, PoolConnection } from 'mysql2/promise'
import { config } from '@/core/config'

let pool: Pool | null = null

export function getPool(): Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: config.db.host,
      port: config.db.port,
      database: config.db.database,
      user: config.db.user,
      password: config.db.password,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      timezone: '+08:00',
      dateStrings: ['DATE'],
      charset: 'utf8mb4'
    })
  }

  return pool
}

export async function withPool<T>(work: (pool: Pool) => Promise<T>): Promise<T> {
  return work(getPool())
}

export async function withTransaction<T>(work: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection()
  try {
    await conn.beginTransaction()
    const result = await work(conn)
    await conn.commit()
    return result
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
}

export type Row = RowDataPacket
export type Result = ResultSetHeader
export { mysql }
