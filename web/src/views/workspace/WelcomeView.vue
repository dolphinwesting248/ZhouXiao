<script setup lang="ts">
import { onMounted } from 'vue'
import { TrendCharts, User } from '@element-plus/icons-vue'
import { useProfileStore } from '@/stores/profile'

const profileStore = useProfileStore()

onMounted(() => {
  void profileStore.loadTip()
})
</script>

<template>
  <section class="welcome">
    <el-card shadow="never" class="welcome-card">
      <div class="welcome-head">
        <div>
          <h2>欢迎回来，{{ profileStore.profile?.nickname ?? '朋友' }}</h2>
          <p>今天也为自己留一点时间。</p>
        </div>
        <el-tag type="warning" effect="plain" round>今日分享</el-tag>
      </div>

      <el-divider />

      <el-text tag="p" size="large" class="tip">{{ profileStore.todayTip || '正在获取今天的健康小贴士…' }}</el-text>
    </el-card>

    <el-row :gutter="20" class="quick-row">
      <el-col :xs="24" :md="12">
        <el-card shadow="hover" class="quick-card" @click="$router.push({ name: 'records' })">
          <h3><el-icon><TrendCharts /></el-icon>每日打卡</h3>
          <p>记录作息、饮食、运动与心情，看看连续坚持了多少天。</p>
        </el-card>
      </el-col>
      <el-col :xs="24" :md="12">
        <el-card shadow="hover" class="quick-card" @click="$router.push({ name: 'community' })">
          <h3><el-icon><User /></el-icon>健康社区</h3>
          <p>看看大家的健康日常，也可以分享你的记录与心得。</p>
        </el-card>
      </el-col>
    </el-row>
  </section>
</template>

<style scoped>
.welcome-card {
  border-radius: 16px;
}

.welcome-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.welcome-head h2 {
  margin: 0 0 8px;
  font-size: 22px;
}

.welcome-head p {
  margin: 0;
  color: #8b8078;
}

.tip {
  line-height: 1.9;
  color: #5d534b;
}

.quick-row {
  margin-top: 20px;
}

.quick-card {
  border-radius: 16px;
  cursor: pointer;
  margin-bottom: 16px;
}

.quick-card h3 {
  margin: 0 0 8px;
  font-size: 17px;
}

.quick-card p {
  margin: 0;
  color: #8b8078;
  line-height: 1.7;
}
</style>
