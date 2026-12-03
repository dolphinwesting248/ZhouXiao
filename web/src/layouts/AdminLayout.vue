<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { Briefcase, Lock, Setting } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const activeMenu = computed(() => route.name?.toString() ?? 'admin-review')
const canManageAccounts = computed(() => (auth.rank ?? 99) <= 1)

onMounted(() => {
  if (!canManageAccounts.value && route.name === 'admin-accounts') {
    void router.replace({ name: 'admin-review' })
  }
})

async function logout() {
  try {
    await ElMessageBox.confirm('确定退出管理后台吗？', '提示', { type: 'warning' })
  } catch {
    return
  }

  auth.clear('admin')
  await router.replace('/admin/login')
}
</script>

<template>
  <el-container class="admin-shell">
    <el-aside width="220px" class="admin-aside">
      <div class="brand">
        <el-icon :size="18"><Setting /></el-icon>
        <span>昼晓管理</span>
      </div>

      <el-menu :default-active="activeMenu" router class="admin-menu">
        <el-menu-item index="admin-review" :route="{ name: 'admin-review' }">
          <el-icon><Lock /></el-icon>
          <span>内容审查</span>
        </el-menu-item>
        <el-menu-item v-if="canManageAccounts" index="admin-accounts" :route="{ name: 'admin-accounts' }">
          <el-icon><Briefcase /></el-icon>
          <span>账号管理</span>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="admin-header">
        <span class="admin-name">{{ auth.admin?.adminName }}</span>
        <el-button text @click="logout">退出登录</el-button>
      </el-header>
      <el-main class="admin-main">
        <RouterView />
      </el-main>
    </el-container>
  </el-container>
</template>

<style scoped>
.admin-shell {
  height: 100vh;
}

.admin-aside {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--el-border-color-lighter);
  background: #fff;
}

.brand {
  padding: 20px 22px;
  font-size: 18px;
  font-weight: 600;
  color: var(--brand-sunrise);
}

.admin-menu {
  border-right: none;
}

.admin-header {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: #fff;
}

.admin-name {
  color: #6d635c;
  font-size: 14px;
}

.admin-main {
  padding: 24px 32px;
}
</style>
