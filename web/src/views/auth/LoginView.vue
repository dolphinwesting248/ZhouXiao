<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { http } from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import { Sunrise } from '@element-plus/icons-vue'
import { passwordRules, userNameRules } from '@/utils/validate'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const formRef = ref<FormInstance>()
const submitting = ref(false)
const form = reactive({ userName: '', password: '', remember: true })

const rules: FormRules = {
  userName: userNameRules,
  password: passwordRules
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const { data } = await http.post<{ token: string }>('/auth/login', form)
    auth.setUser({ token: data.token })
    ElMessage.success('登录成功')
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/workspace'
    await router.replace(redirect)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-card class="auth-card" shadow="never">
    <template #header>
      <div class="card-head">
        <h1><el-icon><Sunrise /></el-icon>昼晓</h1>
        <p>记录每一天的健康状态</p>
      </div>
    </template>

    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large" @submit.prevent="submit">
      <el-form-item label="账号" prop="userName">
        <el-input v-model="form.userName" placeholder="4-20 位字母或数字" autocomplete="username" />
      </el-form-item>

      <el-form-item label="密码" prop="password">
        <el-input
          v-model="form.password"
          type="password"
          show-password
          placeholder="8-20 位，包含大小写字母和数字"
          autocomplete="current-password"
        />
      </el-form-item>

      <div class="form-extra">
        <el-checkbox v-model="form.remember">记住我</el-checkbox>
        <RouterLink to="/reset-password" class="link">忘记密码？</RouterLink>
      </div>

      <el-button type="primary" size="large" class="submit" :loading="submitting" @click="submit">登录</el-button>
    </el-form>

    <el-divider />

    <div class="card-foot">
      <span>还没有账号？</span>
      <RouterLink to="/register" class="link">立即注册</RouterLink>
      <el-divider direction="vertical" />
      <RouterLink to="/admin/login" class="link subtle">管理员入口</RouterLink>
    </div>
  </el-card>
</template>

<style scoped>
.auth-card {
  width: 100%;
  max-width: 420px;
  border-radius: 18px;
}

.card-head h1 {
  margin: 0 0 6px;
  font-size: 24px;
  color: var(--brand-sunrise);
}

.card-head p {
  margin: 0;
  color: #8b8078;
  font-size: 14px;
}

.form-extra {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18px;
}

.submit {
  width: 100%;
}

.card-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #8b8078;
}

.link {
  color: var(--brand-sunrise);
}

.subtle {
  color: #a39a93;
}
</style>
