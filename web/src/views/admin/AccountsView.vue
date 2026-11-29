<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { http } from '@/api/http'
import { formatDate, passwordRules, userNameRules } from '@/utils/validate'

type Account = {
  id: number
  adminName: string
  rank: number
  createdAt: string
  lastLoginAt: string | null
}

const accounts = ref<Account[]>([])
const loading = ref(false)
const filter = reactive({ keyword: '', rank: undefined as number | undefined })

const dialogVisible = ref(false)
const formRef = ref<FormInstance>()
const submitting = ref(false)
const form = reactive({ adminName: '', password: '', rank: 2 })

const rules: FormRules = {
  adminName: userNameRules,
  password: passwordRules,
  rank: [{ required: true, message: '请选择角色', trigger: 'change' }]
}

function rankLabel(rank: number) {
  return rank === 1 ? '高级管理员' : '初级管理员'
}

async function load() {
  loading.value = true
  try {
    const { data } = await http.get<{ accounts: Account[] }>('/admin/accounts', {
      params: { keyword: filter.keyword || undefined, rank: filter.rank }
    })
    accounts.value = data.accounts
  } finally {
    loading.value = false
  }
}

function openCreate() {
  form.adminName = ''
  form.password = ''
  form.rank = 2
  dialogVisible.value = true
}

async function createAccount() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    await http.post('/admin/accounts', form)
    ElMessage.success('账号已创建')
    dialogVisible.value = false
    await load()
  } finally {
    submitting.value = false
  }
}

async function resetPassword(account: Account) {
  try {
    const { value } = await ElMessageBox.prompt(`为 ${account.adminName} 设置新密码`, '重置密码', {
      inputType: 'password',
      inputPattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[A-Za-z\d]{8,20}$/,
      inputErrorMessage: '密码需为 8-20 位，且包含大小写字母和数字'
    })
    await http.patch(`/admin/accounts/${account.id}`, { password: value })
    ElMessage.success('密码已更新')
  } catch {
    return
  }
}

async function removeAccount(account: Account) {
  try {
    await ElMessageBox.confirm(`确定删除管理员 ${account.adminName} 吗？其待审帖子会转交给其他管理员。`, '删除管理员', {
      type: 'warning'
    })
  } catch {
    return
  }

  await http.delete(`/admin/accounts/${account.id}`)
  ElMessage.success('管理员已删除')
  await load()
}

onMounted(() => {
  void load()
})
</script>

<template>
  <section class="accounts">
    <div class="toolbar">
      <el-input v-model="filter.keyword" placeholder="搜索账号" clearable class="search" @keyup.enter="load" />
      <el-select v-model="filter.rank" placeholder="全部角色" clearable class="rank-filter" @change="load">
        <el-option label="高级管理员" :value="1" />
        <el-option label="初级管理员" :value="2" />
      </el-select>
      <el-button @click="load">查询</el-button>
      <div class="spacer" />
      <el-button type="primary" @click="openCreate">添加账号</el-button>
    </div>

    <el-table v-loading="loading" :data="accounts" stripe>
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="adminName" label="账号" min-width="140" />
      <el-table-column label="角色" width="140">
        <template #default="{ row }">
          <el-tag :type="row.rank === 1 ? 'danger' : 'info'" effect="plain">{{ rankLabel(row.rank) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="创建时间" min-width="170">
        <template #default="{ row }">{{ formatDate(row.createdAt, true) }}</template>
      </el-table-column>
      <el-table-column label="最近登录" min-width="170">
        <template #default="{ row }">{{ row.lastLoginAt ? formatDate(row.lastLoginAt, true) : '—' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="180" fixed="right">
        <template #default="{ row }">
          <el-button text type="primary" @click="resetPassword(row)">重置密码</el-button>
          <el-button text type="danger" @click="removeAccount(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" title="添加管理员" width="420px">
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-form-item label="账号" prop="adminName">
          <el-input v-model="form.adminName" placeholder="4-20 位字母或数字" />
        </el-form-item>
        <el-form-item label="初始密码" prop="password">
          <el-input v-model="form.password" type="password" show-password placeholder="8-20 位，包含大小写字母和数字" />
        </el-form-item>
        <el-form-item label="角色" prop="rank">
          <el-radio-group v-model="form.rank">
            <el-radio :value="1">高级管理员</el-radio>
            <el-radio :value="2">初级管理员</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="createAccount">创建</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<style scoped>
.accounts {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.search {
  width: 220px;
}

.rank-filter {
  width: 160px;
}

.spacer {
  flex: 1;
}
</style>
