<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>

<template>
  <div class="auth-shell">
    <RouterView />
  </div>
</template>

<style scoped>
.auth-shell {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 16px;
  background:
    radial-gradient(circle at 15% 20%, rgba(247, 162, 75, 0.25), transparent 45%),
    radial-gradient(circle at 85% 75%, rgba(244, 100, 60, 0.18), transparent 50%),
    var(--page-bg);
}
</style>
