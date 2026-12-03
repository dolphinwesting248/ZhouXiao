<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { http } from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import { Setting } from '@element-plus/icons-vue'
import { passwordRules, userNameRules } from '@/utils/validate'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const formRef = ref<FormInstance>()
const submitting = ref(false)
const form = reactive({ adminName: '', password: '' })

const rules: FormRules = {
  adminName: userNameRules,
  password: passwordRules
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const { data } = await http.post<{ token: string; adminName: string; rank: number }>(
      '/admin/login',
      { adminName: form.adminName, password: form.password }
    )

    auth.setAdmin({ token: data.token, adminName: data.adminName, rank: data.rank })
    ElMessage.success('登录成功')
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/admin/review'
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
        <h1><el-icon><Setting /></el-icon>管理登录</h1>
        <p>昼晓内容审核与账号管理</p>
      </div>
    </template>

    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large" @submit.prevent="submit">
      <el-form-item label="管理员账号" prop="adminName">
        <el-input v-model="form.adminName" placeholder="4-20 位字母或数字" />
      </el-form-item>

      <el-form-item label="密码" prop="password">
        <el-input v-model="form.password" type="password" show-password placeholder="8-20 位，包含大小写字母和数字" />
      </el-form-item>

      <el-button type="primary" size="large" class="submit" :loading="submitting" @click="submit">登录</el-button>
    </el-form>

    <el-divider />

    <div class="card-foot">
      <RouterLink to="/login" class="link">返回用户登录</RouterLink>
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

.submit {
  width: 100%;
}

.card-foot {
  font-size: 13px;
}

.link {
  color: var(--brand-sunrise);
}
</style>
