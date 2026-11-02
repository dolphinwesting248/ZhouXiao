export const userNamePattern = /^[a-zA-Z0-9]{4,20}$/
export const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[A-Za-z\d]{8,20}$/
export const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
export const codePattern = /^\d{6}$/

export const userNameRules = [
  { required: true, message: '请输入账号', trigger: 'blur' },
  { pattern: userNamePattern, message: '账号需为 4-20 位字母或数字', trigger: 'blur' }
]

export const passwordRules = [
  { required: true, message: '请输入密码', trigger: 'blur' },
  { pattern: passwordPattern, message: '密码需为 8-20 位，且包含大小写字母和数字', trigger: 'blur' }
]

export const emailRules = [
  { required: true, message: '请输入邮箱', trigger: 'blur' },
  { pattern: emailPattern, message: '邮箱格式不正确', trigger: 'blur' }
]

export const codeRules = [
  { required: true, message: '请输入验证码', trigger: 'blur' },
  { pattern: codePattern, message: '验证码为 6 位数字', trigger: 'blur' }
]

export function formatDate(value: string | Date | null, withTime = false): string {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  if (!withTime) return `${year}-${month}-${day}`

  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day} ${hours}:${minutes}`
}

export function toDateKey(date: Date): string {
  return formatDate(date)
}
