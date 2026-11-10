import { defineStore } from 'pinia'
import { ref } from 'vue'
import { http } from '@/api/http'

export type Profile = {
  userName: string
  nickname: string
  gender: number | null
  age: number | null
}

export const useProfileStore = defineStore('profile', () => {
  const profile = ref<Profile | null>(null)
  const loading = ref(false)
  const todayTip = ref('')

  async function load() {
    if (loading.value) return

    loading.value = true
    try {
      const { data } = await http.get<Profile>('/profile')
      profile.value = data
    } finally {
      loading.value = false
    }
  }

  async function loadTip() {
    const { data } = await http.get<{ content: string }>('/tips/today')
    todayTip.value = data.content
  }

  function reset() {
    profile.value = null
    todayTip.value = ''
  }

  return { profile, loading, todayTip, load, loadTip, reset }
})
