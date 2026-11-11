import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { http } from '@/api/http'
import { toDateKey } from '@/utils/validate'

export type DailyRecord = {
  sleep: string
  diet: string
  exercise: string
  mood: string
  notes: string
}

export type RecordDetail = {
  exists: boolean
  editable: boolean
  revisionLeft: number
  record: DailyRecord
}

export type Summary = {
  totalDays: number
  currentStreak: number
  longestStreak: number
  monthDays: number
  weekDays: number
  completionRate: number
}

const emptyRecord = (): DailyRecord => ({ sleep: '', diet: '', exercise: '', mood: '', notes: '' })

export const useHealthStore = defineStore('health', () => {
  const days = ref<string[]>([])
  const summary = ref<Summary | null>(null)
  const detail = ref<RecordDetail | null>(null)
  const loading = ref(false)

  const recordedSet = computed(() => new Set(days.value))
  const today = computed(() => toDateKey(new Date()))

  async function loadDays() {
    const { data } = await http.get<{ days: string[] }>('/health/days')
    days.value = data.days
  }

  async function loadSummary() {
    const { data } = await http.get<Summary>('/health/summary')
    summary.value = data
  }

  async function loadDetail(date: string) {
    loading.value = true
    try {
      const { data } = await http.get<RecordDetail>(`/health/records/${date}`)
      detail.value = data
    } finally {
      loading.value = false
    }
  }

  async function save(date: string, payload: DailyRecord) {
    const { data } = await http.put<{ revisionLeft: number }>(`/health/records/${date}`, payload)
    await Promise.all([loadDays(), loadSummary(), loadDetail(date)])
    return data.revisionLeft
  }

  function reset() {
    days.value = []
    summary.value = null
    detail.value = null
  }

  return { days, summary, detail, loading, recordedSet, today, emptyRecord, loadDays, loadSummary, loadDetail, save, reset }
})
