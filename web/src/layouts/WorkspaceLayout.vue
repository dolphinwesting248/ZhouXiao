<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { House, Sunrise, TrendCharts, User } from '@element-plus/icons-vue'
import ChatDock from '@/components/chat/ChatDock.vue'
import { useAuthStore } from '@/stores/auth'
import { useProfileStore } from '@/stores/profile'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const profileStore = useProfileStore()

const activeMenu = computed(() => route.name?.toString() ?? 'workspace')

onMounted(() => {
  void profileStore.load()
})

async function logout() {
  try {
    await ElMessageBox.confirm('确定退出登录吗？', '提示', { type: 'warning' })
  } catch {
    return
  }

  auth.clear('user')
  profileStore.reset()
  await router.replace('/login')
}
</script>

<template>
  <el-container class="workspace">
    <el-aside width="220px" class="workspace-aside">
      <div class="brand">
        <el-icon :size="22"><Sunrise /></el-icon>
        <span>昼晓</span>
      </div>

      <el-menu :default-active="activeMenu" router class="workspace-menu">
        <el-menu-item index="/workspace" :route="{ name: 'workspace' }">
          <el-icon><House /></el-icon>
          <span>首页</span>
        </el-menu-item>
        <el-menu-item index="/workspace/records" :route="{ name: 'records' }">
          <el-icon><TrendCharts /></el-icon>
          <span>每日打卡</span>
        </el-menu-item>
        <el-menu-item index="/workspace/community" :route="{ name: 'community' }">
          <el-icon><User /></el-icon>
          <span>健康社区</span>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="workspace-header">
        <div class="greeting">你好，{{ profileStore.profile?.nickname ?? '朋友' }}</div>
        <el-button text @click="logout">退出登录</el-button>
      </el-header>

      <el-main class="workspace-main">
        <RouterView />
      </el-main>
    </el-container>

    <ChatDock />
  </el-container>
</template>

<style scoped>
.workspace {
  height: 100vh;
}

.workspace-aside {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--el-border-color-lighter);
  background: #fff;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 20px 22px;
  font-size: 20px;
  font-weight: 600;
  color: var(--brand-sunrise);
}

.workspace-menu {
  border-right: none;
}

.workspace-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: #fff;
}

.greeting {
  font-size: 15px;
  color: #5d534b;
}

.workspace-main {
  padding: 24px 32px;
}
</style>
