import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

type Scope = 'user' | 'admin'

type UserSession = { token: string }
type AdminSession = { token: string; adminName: string; rank: number }

const USER_KEY = 'zhouxiao.user'
const ADMIN_KEY = 'zhouxiao.admin'

function readJson<T>(key: string): T | null {
  const raw = localStorage.getItem(key)
  if (!raw) return null

  try {
    return JSON.parse(raw) as T
  } catch {
    localStorage.removeItem(key)
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<UserSession | null>(readJson<UserSession>(USER_KEY))
  const admin = ref<AdminSession | null>(readJson<AdminSession>(ADMIN_KEY))

  const isUserLoggedIn = computed(() => Boolean(user.value?.token))
  const isAdminLoggedIn = computed(() => Boolean(admin.value?.token))
  const rank = computed(() => admin.value?.rank ?? null)

  function tokenFor(scope: Scope): string | null {
    return scope === 'admin' ? (admin.value?.token ?? null) : (user.value?.token ?? null)
  }

  function setUser(session: UserSession) {
    user.value = session
    localStorage.setItem(USER_KEY, JSON.stringify(session))
  }

  function setAdmin(session: AdminSession) {
    admin.value = session
    localStorage.setItem(ADMIN_KEY, JSON.stringify(session))
  }

  function clear(scope: Scope) {
    if (scope === 'admin') {
      admin.value = null
      localStorage.removeItem(ADMIN_KEY)
      return
    }

    user.value = null
    localStorage.removeItem(USER_KEY)
  }

  return { user, admin, rank, isUserLoggedIn, isAdminLoggedIn, tokenFor, setUser, setAdmin, clear }
})
