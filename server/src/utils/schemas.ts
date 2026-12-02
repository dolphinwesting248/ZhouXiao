import { z } from 'zod'

export const userNameSchema = z
  .string()
  .regex(/^[a-zA-Z0-9]{4,20}$/, '账号需为 4-20 位字母或数字')

export const passwordSchema = z
  .string()
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[A-Za-z\d]{8,20}$/, '密码需为 8-20 位，且包含大小写字母和数字')

export const emailSchema = z
  .string()
  .max(100)
  .regex(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, '邮箱格式不正确')

export const codeSchema = z.string().regex(/^\d{6}$/, '验证码为 6 位数字')

export const purposeSchema = z.enum(['register', 'reset'])

export const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式应为 YYYY-MM-DD')

export const idSchema = z.coerce.number().int().positive()
