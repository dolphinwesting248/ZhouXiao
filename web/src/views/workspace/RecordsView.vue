<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useHealthStore, type DailyRecord } from '@/stores/health'
import { toDateKey } from '@/utils/validate'

const route = useRoute()
const router = useRouter()
const health = useHealthStore()

const calendarValue = ref(new Date())
const dialogVisible = ref(false)
const saving = ref(false)
const form = reactive<DailyRecord>(health.emptyRecord())

const selectedDate = ref('')
const selectedDetail = computed(() => health.detail)

const summaryCards = computed(() => {
  const summary = health.summary
  return [
    { label: '总打卡天数', value: summary?.totalDays ?? 0, suffix: '天' },
    { label: '当前连续', value: summary?.currentStreak ?? 0, suffix: '天' },
    { label: '最长连续', value: summary?.longestStreak ?? 0, suffix: '天' },
    { label: '本月打卡', value: summary?.monthDays ?? 0, suffix: '天' },
    { label: '本周打卡', value: summary?.weekDays ?? 0, suffix: '天' },
    { label: '本月打卡率', value: summary?.completionRate ?? 0, suffix: '%' }
  ]
})

function cellClass(date: Date) {
  const key = toDateKey(date)
  const classes = ['record-cell']
  if (health.recordedSet.has(key)) classes.push('has-record')
  if (key === toDateKey(new Date())) classes.push('is-today')
  return classes.join(' ')
}

async function openDate(date: Date) {
  selectedDate.value = toDateKey(date)
  dialogVisible.value = true
  await health.loadDetail(selectedDate.value)

  const record = health.detail?.record ?? health.emptyRecord()
  Object.assign(form, record)

  if (selectedDate.value !== health.today) {
    await router.replace({ name: 'records', params: { date: selectedDate.value } })
  }
}

async function save() {
  if (!health.detail?.editable) {
    ElMessage.warning('今天已经没有修改次数了')
    return
  }

  saving.value = true
  try {
    await health.save(selectedDate.value, { ...form })
    ElMessage.success('记录已保存')
  } finally {
    saving.value = false
  }
}

async function bootstrap() {
  await Promise.all([health.loadDays(), health.loadSummary()])

  const initial = typeof route.params.date === 'string' ? route.params.date : health.today
  if (initial !== health.today) {
    await openDate(new Date(initial))
    return
  }

  selectedDate.value = health.today
  await health.loadDetail(health.today)
  Object.assign(form, health.detail?.record ?? health.emptyRecord())
  dialogVisible.value = true
}

watch(
  () => route.params.date,
  (value) => {
    if (typeof value === 'string' && value && value !== selectedDate.value) {
      void openDate(new Date(value))
    }
  }
)

onMounted(() => {
  void bootstrap()
})
</script>

<template>
  <section class="records">
    <el-row :gutter="20">
      <el-col :xs="24" :lg="14">
        <el-card shadow="never" class="calendar-card">
          <template #header>
            <div class="card-title">每日打卡日历</div>
          </template>

          <el-calendar v-model="calendarValue">
            <template #date-cell="{ data }">
              <div :class="cellClass(data.date)" @click="openDate(data.date)">
                <span class="day-number">{{ data.day.split('-')[2] }}</span>
                <span v-if="health.recordedSet.has(toDateKey(data.date))" class="dot" />
              </div>
            </template>
          </el-calendar>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="10">
        <el-row :gutter="12">
          <el-col v-for="card in summaryCards" :key="card.label" :span="12">
            <el-card shadow="hover" class="stat-card">
              <div class="stat-label">{{ card.label }}</div>
              <div class="stat-value">
                {{ card.value }}<small>{{ card.suffix }}</small>
              </div>
            </el-card>
          </el-col>
        </el-row>
      </el-col>
    </el-row>

    <el-dialog v-model="dialogVisible" width="560px" :title="`打卡详情 · ${selectedDate}`">
      <el-form :model="form" label-position="top" :disabled="!selectedDetail?.editable">
        <el-form-item label="作息">
          <el-input v-model="form.sleep" type="textarea" :rows="2" maxlength="255" show-word-limit placeholder="例如：23 点入睡，7 点起床" />
        </el-form-item>
        <el-form-item label="饮食">
          <el-input v-model="form.diet" type="textarea" :rows="2" maxlength="255" show-word-limit placeholder="例如：三餐规律，少油少糖" />
        </el-form-item>
        <el-form-item label="运动">
          <el-input v-model="form.exercise" type="textarea" :rows="2" maxlength="255" show-word-limit placeholder="例如：慢跑 30 分钟" />
        </el-form-item>
        <el-form-item label="心情">
          <el-input v-model="form.mood" type="textarea" :rows="2" maxlength="255" show-word-limit placeholder="例如：平静、充实" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.notes" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="记录今天的其他健康情况" />
        </el-form-item>
      </el-form>

      <template #footer>
        <div class="dialog-footer">
          <el-tag v-if="selectedDetail" :type="selectedDetail.revisionLeft > 0 ? 'success' : 'info'" effect="plain">
            今日剩余修改次数：{{ selectedDetail.revisionLeft }}
          </el-tag>
          <div class="actions">
            <el-button @click="dialogVisible = false">关闭</el-button>
            <el-button type="primary" :loading="saving" :disabled="!selectedDetail?.editable" @click="save">
              保存记录
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <div class="legend">
      <span class="legend-item"><span class="dot static" /> 已打卡</span>
      <span class="legend-item">今天最多可修改三次，只能修改当日记录</span>
    </div>
  </section>
</template>

<style scoped>
.calendar-card {
  border-radius: 16px;
}

.card-title {
  font-weight: 600;
}

.record-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  height: 100%;
  border-radius: 8px;
  cursor: pointer;
  position: relative;
}

.record-cell.is-today {
  outline: 1px dashed var(--brand-sunrise);
}

.record-cell.has-record {
  background: rgba(244, 100, 60, 0.12);
  color: var(--brand-sunrise);
  font-weight: 600;
}

.day-number {
  font-size: 14px;
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--brand-sunrise);
}

.stat-card {
  border-radius: 14px;
  margin-bottom: 12px;
}

.stat-label {
  color: #8b8078;
  font-size: 13px;
}

.stat-value {
  margin-top: 8px;
  font-size: 26px;
  font-weight: 600;
  color: var(--brand-sunrise);
}

.stat-value small {
  margin-left: 4px;
  font-size: 13px;
  color: #a39a93;
  font-weight: 400;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.actions {
  display: flex;
  gap: 10px;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  margin-top: 16px;
  font-size: 13px;
  color: #8b8078;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.legend-item .dot.static {
  display: inline-block;
}
</style>
