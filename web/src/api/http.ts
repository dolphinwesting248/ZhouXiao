import axios, { AxiosError } from 'axios'
import { ElMessage } from 'element-plus'
import { router } from '@/router'
import { useAuthStore } from '@/stores/auth'

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE ?? '/api',
  timeout: 20000
})

http.interceptors.request.use((config) => {
  const auth = useAuthStore()
  const scope = config.url?.startsWith('/admin') ? 'admin' : 'user'
  const token = auth.tokenFor(scope)

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string }>) => {
    const message = error.response?.data?.message ?? '网络异常，请稍后重试'

    if (error.response?.status === 401) {
      const auth = useAuthStore()
      const isAdmin = error.config?.url?.startsWith('/admin') ?? false
      auth.clear(isAdmin ? 'admin' : 'user')

      const target = isAdmin ? 'admin-login' : 'login'
      if (router.currentRoute.value.name !== target) {
        void router.replace({ name: target, query: { redirect: router.currentRoute.value.fullPath } })
      }
    }

    ElMessage.error(message)
    return Promise.reject(new Error(message))
  }
)
