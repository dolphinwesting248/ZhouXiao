<script setup lang="ts">
import { computed } from 'vue'
import * as ElementPlusIcons from '@element-plus/icons-vue'

const props = defineProps<{ source: string; size?: number }>()

const iconName = computed(() => {
  const value = props.source ?? ''
  if (value.startsWith('icon:')) return value.slice(5)
  if (value.startsWith('/uploads/')) return null
  return null
})

const iconComponent = computed(() => {
  if (!iconName.value) return null
  return (ElementPlusIcons as Record<string, unknown>)[iconName.value] ?? ElementPlusIcons.Memo
})
</script>

<template>
  <el-icon v-if="iconComponent" :size="size ?? 48"><component :is="iconComponent" /></el-icon>
</template>
