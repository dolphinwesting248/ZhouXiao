<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <el-result icon="warning" title="无权访问" sub-title="当前账号没有访问该页面的权限">
    <template #extra>
      <el-button type="primary" @click="router.back()">返回上一页</el-button>
    </template>
  </el-result>
</template>
