<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { http } from '@/api/http'
import { useCountdown } from '@/composables/useCountdown'
import { codeRules, emailRules, passwordRules, userNameRules } from '@/utils/validate'

const router = useRouter()
const formRef = ref<FormInstance>()
const submitting = ref(false)
const sending = ref(false)
const { remaining, start } = useCountdown(60)

const form = reactive({
  userName: '',
  email: '',
  code: '',
  password: '',
  confirmPassword: '',
  agree: false
})

const rules: FormRules = {
  userName: userNameRules,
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
    await http.post('/auth/verification-codes', { email: form.email, purpose: 'register' })
    ElMessage.success('验证码已发送')
    start()
  } finally {
    sending.value = false
  }
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  if (!form.agree) {
    ElMessage.warning('请先阅读并同意服务条款')
    return
  }

  submitting.value = true
  try {
    await http.post('/auth/register', {
      userName: form.userName,
      password: form.password,
      email: form.email,
      code: form.code
    })
    ElMessage.success('注册成功，请登录')
    await router.replace('/login')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-card class="auth-card" shadow="never">
    <template #header>
      <div class="card-head">
        <h1>创建账号</h1>
        <p>加入昼晓，开始记录健康生活</p>
      </div>
    </template>

    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large" @submit.prevent="submit">
      <el-form-item label="账号" prop="userName">
        <el-input v-model="form.userName" placeholder="4-20 位字母或数字" />
      </el-form-item>

      <el-form-item label="邮箱" prop="email">
        <el-input v-model="form.email" placeholder="用于接收验证码" />
      </el-form-item>

      <el-form-item label="验证码" prop="code">
        <div class="code-row">
          <el-input v-model="form.code" maxlength="6" placeholder="6 位数字" />
          <el-button :disabled="remaining > 0" :loading="sending" @click="sendCode">
            {{ remaining > 0 ? `${remaining} 秒后重发` : '发送验证码' }}
          </el-button>
        </div>
      </el-form-item>

      <el-form-item label="密码" prop="password">
        <el-input v-model="form.password" type="password" show-password placeholder="8-20 位，包含大小写字母和数字" />
      </el-form-item>

      <el-form-item label="确认密码" prop="confirmPassword">
        <el-input v-model="form.confirmPassword" type="password" show-password placeholder="请再次输入密码" />
      </el-form-item>

      <el-checkbox v-model="form.agree">我已阅读并同意服务条款</el-checkbox>

      <el-button type="primary" size="large" class="submit" :loading="submitting" @click="submit">注册</el-button>
    </el-form>

    <el-divider />

    <div class="card-foot">
      <span>已有账号？</span>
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
