import 'dotenv/config'
import bcrypt from 'bcryptjs'
import type { RowDataPacket } from 'mysql2/promise'
import { getPool } from '@/core/db'

const namePattern = /^[a-zA-Z0-9]{4,20}$/
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[A-Za-z\d]{8,20}$/

async function main() {
  const [adminName, password, rankArg = '1'] = process.argv.slice(2)
  const rank = Number(rankArg)

  if (!namePattern.test(adminName ?? '')) {
    console.error('管理员账号需为 4-20 位字母或数字')
    process.exit(1)
  }
  if (!passwordPattern.test(password ?? '')) {
    console.error('密码需为 8-20 位，且同时包含大小写字母与数字')
    process.exit(1)
  }
  if (rank !== 1 && rank !== 2) {
    console.error('角色仅支持 1（高级管理员）或 2（初级管理员）')
    process.exit(1)
  }

  const hash = await bcrypt.hash(password, 12)
  const pool = getPool()

  const [exists] = await pool.query<RowDataPacket[]>('SELECT 1 AS found FROM admins WHERE admin_name = ?', [adminName])
  if (exists.length > 0) {
    console.error('该管理员账号已存在')
    process.exit(1)
  }

  await pool.query('INSERT INTO admins (admin_name, password_hash, rank_level) VALUES (?, ?, ?)', [
    adminName,
    hash,
    rank
  ])

  console.log(`管理员 ${adminName} 创建成功`)
  await pool.end()
  process.exit(0)
}

void main().catch((error) => {
  console.error('创建管理员失败', error)
  process.exit(1)
})
