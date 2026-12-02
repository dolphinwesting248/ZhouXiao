<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <div class="page">
    <el-result icon="info" title="页面不存在" sub-title="你访问的页面可能已被移除或地址有误">
      <template #extra>
        <RouterLink to="/workspace">
          <el-button type="primary">回到首页</el-button>
        </RouterLink>
      </template>
    </el-result>
  </div>
</template>

<style scoped>
.page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
