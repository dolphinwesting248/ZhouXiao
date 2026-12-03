<script setup lang="ts">
import { computed } from 'vue'
import { ChatDotRound, Star, StarFilled } from '@element-plus/icons-vue'
import type { Post } from '@/stores/community'
import PostCoverIcon from '@/components/community/PostCoverIcon.vue'
import { formatDate } from '@/utils/validate'

const props = defineProps<{ post: Post }>()
const emit = defineEmits<{
  (event: 'open', post: Post): void
  (event: 'like', post: Post): void
  (event: 'collect', post: Post): void
}>()

const cover = computed(() => props.post.images[0] ?? '')
const isImage = computed(() => cover.value.startsWith('/uploads/'))

function formatCount(value: number): string {
  return value > 999 ? `${(value / 1000).toFixed(1)}k` : String(value)
}
</script>

<template>
  <el-card shadow="hover" class="post-card" :class="{ fresh: post.isFresh }" @click="emit('open', post)">
    <div class="cover" :class="{ text: !isImage }">
      <el-image v-if="isImage" :src="cover" fit="cover" />
      <PostCoverIcon v-else :source="cover" />
    </div>

    <div class="body">
      <h3 class="title">{{ post.title }}</h3>
      <p class="excerpt">{{ post.content }}</p>

      <div v-if="post.tags.length" class="tags">
        <el-tag v-for="tag in post.tags" :key="tag" size="small" effect="plain" round>{{ tag }}</el-tag>
      </div>

      <div class="meta">
        <span class="author">{{ post.author }}</span>
        <span class="time">{{ formatDate(post.createdAt) }}</span>
      </div>

      <el-divider class="divider" />

      <div class="actions" @click.stop>
        <el-button text :type="post.liked ? 'danger' : 'default'" @click="emit('like', post)">
          <el-icon><StarFilled v-if="post.liked" /><Star v-else /></el-icon>
          {{ formatCount(post.likeCount) }}
        </el-button>
        <el-button text :type="post.collected ? 'warning' : 'default'" @click="emit('collect', post)">
          <el-icon><StarFilled v-if="post.collected" /><Star v-else /></el-icon>
          {{ formatCount(post.collectCount) }}
        </el-button>
        <el-button text @click="emit('open', post)">
          <el-icon><ChatDotRound /></el-icon>
          {{ formatCount(post.commentCount) }}
        </el-button>
      </div>
    </div>
  </el-card>
</template>

<style scoped>
.post-card {
  border-radius: 16px;
  cursor: pointer;
  height: 100%;
}

.post-card.fresh {
  border-color: var(--brand-sunrise);
}

.cover {
  height: 170px;
  border-radius: 12px;
  overflow: hidden;
  background: #f6efe7;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cover :deep(img) {
  width: 100%;
  height: 100%;
}

.cover.text .emoji {
  font-size: 48px;
}

.title {
  margin: 14px 0 8px;
  font-size: 16px;
}

.excerpt {
  margin: 0;
  color: #8b8078;
  font-size: 13px;
  line-height: 1.7;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.meta {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
  font-size: 12px;
  color: #a39a93;
}

.divider {
  margin: 12px 0;
}

.actions {
  display: flex;
  justify-content: space-around;
}
</style>
