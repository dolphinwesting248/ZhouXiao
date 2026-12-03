<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { http } from '@/api/http'
import { formatDate } from '@/utils/validate'
import PostCoverIcon from '@/components/community/PostCoverIcon.vue'

type PendingPost = {
  id: number
  author: string
  title: string
  content: string
  tags: string[]
  images: string[]
  createdAt: string
}

const posts = ref<PendingPost[]>([])
const loading = ref(false)
const finished = ref(false)
const active = ref<PendingPost | null>(null)
const drawerVisible = ref(false)
const imageIndex = ref(0)

let page = 0

async function loadMore() {
  if (loading.value || finished.value) return

  loading.value = true
  try {
    const { data } = await http.get<{ posts: PendingPost[] }>('/admin/posts/pending', {
      params: { page, limit: 10 }
    })

    posts.value.push(...data.posts)
    if (data.posts.length < 10) finished.value = true
    page += 1
  } finally {
    loading.value = false
  }
}

function openPost(post: PendingPost) {
  active.value = post
  imageIndex.value = 0
  drawerVisible.value = true
}

async function review(action: 'approve' | 'reject') {
  if (!active.value) return

  const label = action === 'approve' ? '通过' : '拒绝'
  try {
    await ElMessageBox.confirm(`确定${label}这篇帖子吗？${action === 'reject' ? '帖子图片会一并删除。' : ''}`, `${label}帖子`, {
      type: 'warning'
    })
  } catch {
    return
  }

  await http.post('/admin/posts/review', { id: active.value.id, action })
  ElMessage.success(`已${label}`)
  posts.value = posts.value.filter((item) => item.id !== active.value?.id)
  drawerVisible.value = false
  active.value = null
}

function prevImage() {
  if (!active.value) return
  imageIndex.value = (imageIndex.value - 1 + active.value.images.length) % active.value.images.length
}

function nextImage() {
  if (!active.value) return
  imageIndex.value = (imageIndex.value + 1) % active.value.images.length
}

onMounted(() => {
  void loadMore()
})
</script>

<template>
  <section class="review">
    <div class="review-head">
      <h2>内容审查</h2>
      <el-text type="info">仅展示分配给你且尚未处理的帖子</el-text>
    </div>

    <el-row :gutter="20">
      <el-col v-for="post in posts" :key="post.id" :xs="24" :sm="12" :lg="8">
        <el-card shadow="hover" class="review-card" @click="openPost(post)">
          <div class="cover">
            <el-image
              v-if="post.images[0]?.startsWith('/uploads/')"
              :src="post.images[0]"
              fit="cover"
            />
            <PostCoverIcon v-else :source="post.images[0]" :size="44" />
          </div>
          <h3>{{ post.title }}</h3>
          <p>{{ post.content }}</p>
          <div class="meta">{{ post.author }} · {{ formatDate(post.createdAt, true) }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-empty v-if="!loading && posts.length === 0" description="暂无待审核内容" />

    <div class="load-more">
      <el-button v-if="!finished" :loading="loading" @click="loadMore">加载更多</el-button>
      <el-text v-else type="info">已加载全部</el-text>
    </div>

    <el-drawer v-model="drawerVisible" size="560px" :with-header="false">
      <div v-if="active" class="detail">
        <div class="detail-head">
          <h2>{{ active.title }}</h2>
          <el-button text @click="drawerVisible = false">关闭</el-button>
        </div>
        <div class="meta">{{ active.author }} · {{ formatDate(active.createdAt, true) }}</div>

        <div class="gallery">
          <el-image
            v-if="active.images[imageIndex]?.startsWith('/uploads/')"
            :src="active.images[imageIndex]"
            fit="contain"
            class="gallery-image"
          />
          <div v-else class="emoji-box"><PostCoverIcon :source="active.images[imageIndex]" :size="64" /></div>
          <template v-if="active.images.length > 1">
            <el-button class="nav prev" circle @click="prevImage">‹</el-button>
            <el-button class="nav next" circle @click="nextImage">›</el-button>
          </template>
        </div>

        <div class="tags">
          <el-tag v-for="tag in active.tags" :key="tag" size="small" effect="plain" round>{{ tag }}</el-tag>
        </div>

        <p class="content">{{ active.content }}</p>

        <div class="review-actions">
          <el-button type="danger" plain @click="review('reject')">拒绝</el-button>
          <el-button type="success" @click="review('approve')">通过</el-button>
        </div>
      </div>
    </el-drawer>
  </section>
</template>

<style scoped>
.review-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 16px;
}

.review-head h2 {
  margin: 0;
  font-size: 20px;
}

.review-card {
  border-radius: 14px;
  margin-bottom: 20px;
  cursor: pointer;
}

.cover {
  height: 160px;
  border-radius: 10px;
  background: #f6efe7;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.cover :deep(img) {
  width: 100%;
  height: 160px;
}

.cover .emoji {
  font-size: 44px;
}

.review-card h3 {
  margin: 12px 0 6px;
  font-size: 15px;
}

.review-card p {
  margin: 0 0 10px;
  font-size: 13px;
  color: #8b8078;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.meta {
  font-size: 12px;
  color: #a39a93;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}

.detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.detail-head h2 {
  margin: 0;
  font-size: 20px;
}

.gallery {
  position: relative;
}

.gallery-image {
  width: 100%;
  height: 300px;
  border-radius: 12px;
  background: #f6efe7;
}

.emoji-box {
  height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 64px;
  border-radius: 12px;
  background: #f6efe7;
}

.nav {
  position: absolute;
  top: 150px;
  transform: translateY(-50%);
}

.nav.prev {
  left: 12px;
}

.nav.next {
  right: 12px;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.content {
  margin: 0;
  line-height: 1.9;
  color: #4a423c;
  white-space: pre-wrap;
}

.review-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
