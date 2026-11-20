<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { http } from '@/api/http'
import { useCommunityStore, type Post, type SortKey } from '@/stores/community'
import PostCard from '@/components/community/PostCard.vue'
import PostDetail from '@/components/community/PostDetail.vue'
import PostEditor from '@/components/community/PostEditor.vue'

const community = useCommunityStore()
const editorVisible = ref(false)
const detailVisible = ref(false)
const activePost = ref<Post | null>(null)
const sentinel = ref<HTMLElement>()

const sortOptions: { key: SortKey; label: string }[] = [
  { key: 'latest', label: '最新发布' },
  { key: 'likes', label: '最多点赞' },
  { key: 'collects', label: '最多收藏' },
  { key: 'comments', label: '最多评论' }
]

async function openDetail(post: Post) {
  activePost.value = post
  detailVisible.value = true

  const { data } = await http.get<{ post: Post }>(`/community/posts/${post.id}`)
  activePost.value = data.post

  if (post.isFresh) {
    await http.post(`/community/posts/${post.id}/refresh`)
    post.isFresh = false
  }
}

function onSortChange(value: string | number | boolean) {
  void community.changeSort(value as SortKey)
}

function onCreated() {
  void community.refresh()
}

onMounted(async () => {
  await community.refresh()

  if (sentinel.value) {
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) void community.loadMore()
    })
    observer.observe(sentinel.value)
  }
})

watch(
  () => community.posts.length,
  () => {
    const fresh = community.posts.find((post) => post.isFresh)
    if (fresh) {
      window.setTimeout(() => {
        fresh.isFresh = false
      }, 1500)
    }
  }
)
</script>

<template>
  <section class="community">
    <div class="toolbar">
      <el-segmented
        :model-value="community.sort"
        :options="sortOptions.map((item) => ({ label: item.label, value: item.key }))"
        @update:model-value="onSortChange"
      />
      <el-button type="primary" @click="editorVisible = true">发布帖子</el-button>
    </div>

    <el-row :gutter="20">
      <el-col v-for="post in community.posts" :key="post.id" :xs="24" :sm="12" :lg="8">
        <PostCard
          :post="post"
          class="grid-item"
          @open="openDetail"
          @like="community.toggleLike"
          @collect="community.toggleCollect"
        />
      </el-col>
    </el-row>

    <el-empty v-if="!community.loading && community.posts.length === 0" description="还没有帖子，来发布第一条吧" />

    <div ref="sentinel" class="sentinel">
      <el-text v-if="community.loading" type="info">加载中…</el-text>
      <el-text v-else-if="community.finished" type="info">已经到底啦</el-text>
    </div>

    <PostEditor v-model="editorVisible" @created="onCreated" />
    <PostDetail v-model="detailVisible" :post="activePost" />
  </section>
</template>

<style scoped>
.community {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.grid-item {
  margin-bottom: 20px;
}

.sentinel {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}
</style>
