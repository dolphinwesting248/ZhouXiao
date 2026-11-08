<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { http } from '@/api/http'
import { useCountdown } from '@/composables/useCountdown'
import { codeRules, emailRules, passwordRules } from '@/utils/validate'

const router = useRouter()
const formRef = ref<FormInstance>()
const submitting = ref(false)
const sending = ref(false)
const resetDone = ref(false)
const { remaining, start } = useCountdown(60)

const form = reactive({
  email: '',
  code: '',
  password: '',
  confirmPassword: ''
})

const rules: FormRules = {
  email: emailRules,
  code: codeRules,
  password: passwordRules,
  confirmPassword: [
    { required: true, message: '请再次输入密码', trigger: 'blur' },
    {
      validator: (_rule, value: string, callback) => {
        if (value !== form.password) callback(new Error('两次输入的密码不一致'))
        else callback()
      },
      trigger: 'blur'
    }
  ]
}

async function sendCode() {
  if (!form.email) {
    ElMessage.warning('请先填写邮箱')
    return
  }

  sending.value = true
  try {
    await http.post('/auth/verification-codes', { email: form.email, purpose: 'reset' })
    ElMessage.success('验证码已发送')
    start()
  } finally {
    sending.value = false
  }
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    await http.post('/auth/password-reset', {
      email: form.email,
      password: form.password,
      code: form.code
    })
    resetDone.value = true
    ElMessage.success('密码已重置')
    setTimeout(() => router.replace('/login'), 1200)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-card class="auth-card" shadow="never">
    <template #header>
      <div class="card-head">
        <h1>重置密码</h1>
        <p>通过邮箱验证码找回账号</p>
      </div>
    </template>

    <el-alert v-if="resetDone" type="success" :closable="false" title="密码已重置，即将返回登录页" show-icon />

    <el-form
      v-else
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      size="large"
      @submit.prevent="submit"
    >
      <el-form-item label="邮箱" prop="email">
        <el-input v-model="form.email" placeholder="注册时使用的邮箱" />
      </el-form-item>

      <el-form-item label="验证码" prop="code">
        <div class="code-row">
          <el-input v-model="form.code" maxlength="6" placeholder="6 位数字" />
          <el-button :disabled="remaining > 0" :loading="sending" @click="sendCode">
            {{ remaining > 0 ? `${remaining} 秒后重发` : '发送验证码' }}
          </el-button>
        </div>
      </el-form-item>

      <el-form-item label="新密码" prop="password">
        <el-input v-model="form.password" type="password" show-password placeholder="8-20 位，包含大小写字母和数字" />
      </el-form-item>

      <el-form-item label="确认新密码" prop="confirmPassword">
        <el-input v-model="form.confirmPassword" type="password" show-password placeholder="请再次输入密码" />
      </el-form-item>

      <el-button type="primary" size="large" class="submit" :loading="submitting" @click="submit">
        确认重置
      </el-button>
    </el-form>

    <el-divider />

    <div class="card-foot">
      <span>想起密码了？</span>
      <RouterLink to="/login" class="link">返回登录</RouterLink>
    </div>
  </el-card>
</template>

<style scoped>
.auth-card {
  width: 100%;
  max-width: 440px;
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

.code-row {
  display: flex;
  gap: 10px;
  width: 100%;
}

.submit {
  width: 100%;
  margin-top: 16px;
}

.card-foot {
  display: flex;
  gap: 6px;
  font-size: 13px;
  color: #8b8078;
}

.link {
  color: var(--brand-sunrise);
}
</style>
