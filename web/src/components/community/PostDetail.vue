<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Star, StarFilled } from '@element-plus/icons-vue'
import { useCommunityStore, type Comment, type Post } from '@/stores/community'
import { formatDate } from '@/utils/validate'
import PostCoverIcon from '@/components/community/PostCoverIcon.vue'

const props = defineProps<{ post: Post | null }>()
const visible = defineModel<boolean>({ required: true })
const community = useCommunityStore()

const comments = ref<Comment[]>([])
const commentsLoading = ref(false)
const commentsDone = ref(false)
const commentText = ref('')
const sending = ref(false)
const imageIndex = ref(0)

const images = computed(() => props.post?.images ?? [])
const currentImage = computed(() => images.value[imageIndex.value] ?? '')
const currentIsImage = computed(() => currentImage.value.startsWith('/uploads/'))

const lastCommentId = computed(() => comments.value[comments.value.length - 1]?.id)

async function loadComments(reset = false) {
  if (!props.post || commentsLoading.value) return
  if (!reset && commentsDone.value) return

  if (reset) {
    comments.value = []
    commentsDone.value = false
  }

  commentsLoading.value = true
  try {
    const items = await community.loadComments(props.post.id, reset ? undefined : lastCommentId.value)
    comments.value.push(...items)
    if (items.length < 20) commentsDone.value = true
  } finally {
    commentsLoading.value = false
  }
}

function resetDetail() {
  imageIndex.value = 0
  comments.value = []
  commentsDone.value = false
  commentText.value = ''
}

watch(visible, (open) => {
  if (open) {
    resetDetail()
    void loadComments(true)
  }
})

async function submitComment() {
  if (!props.post) return
  const content = commentText.value.trim()
  if (!content) {
    ElMessage.warning('请输入评论内容')
    return
  }

  sending.value = true
  try {
    await community.addComment(props.post.id, content)
    props.post.commentCount += 1
    commentText.value = ''
    await loadComments(true)
    ElMessage.success('评论已发布')
  } finally {
    sending.value = false
  }
}

async function likeComment(comment: Comment) {
  if (!props.post) return
  await community.likeComment(props.post.id, comment)
}

function prevImage() {
  imageIndex.value = (imageIndex.value - 1 + images.value.length) % images.value.length
}

function nextImage() {
  imageIndex.value = (imageIndex.value + 1) % images.value.length
}
</script>

<template>
  <el-drawer v-model="visible" size="560px" :with-header="false">
    <div v-if="post" class="detail">
      <header class="detail-head">
        <div>
          <h2>{{ post.title }}</h2>
          <div class="meta">{{ post.author }} · {{ formatDate(post.createdAt, true) }}</div>
        </div>
        <el-button text @click="visible = false">关闭</el-button>
      </header>

      <div class="gallery">
        <div v-if="currentIsImage" class="image-box">
          <el-image :src="currentImage" fit="contain" />
          <template v-if="images.length > 1">
            <el-button class="nav prev" circle @click="prevImage">‹</el-button>
            <el-button class="nav next" circle @click="nextImage">›</el-button>
          </template>
        </div>
        <div v-else class="emoji-box"><PostCoverIcon :source="currentImage" :size="64" /></div>
      </div>

      <div class="tags">
        <el-tag v-for="tag in post.tags" :key="tag" size="small" effect="plain" round>{{ tag }}</el-tag>
      </div>

      <p class="content">{{ post.content }}</p>

      <div class="reactions">
        <el-button :type="post.liked ? 'danger' : 'default'" @click="community.toggleLike(post)">
          <el-icon><StarFilled v-if="post.liked" /><Star v-else /></el-icon>
          点赞 {{ post.likeCount }}
        </el-button>
        <el-button :type="post.collected ? 'warning' : 'default'" @click="community.toggleCollect(post)">
          <el-icon><StarFilled v-if="post.collected" /><Star v-else /></el-icon>
          收藏 {{ post.collectCount }}
        </el-button>
      </div>

      <el-divider>评论 {{ post.commentCount }}</el-divider>

      <div class="comment-input">
        <el-input v-model="commentText" type="textarea" :rows="2" maxlength="500" placeholder="说点什么…" />
        <el-button type="primary" :loading="sending" @click="submitComment">发表</el-button>
      </div>

      <div class="comment-list">
        <div v-for="comment in comments" :key="comment.id" class="comment">
          <div class="comment-head">
            <span class="author">{{ comment.author }}</span>
            <span class="time">{{ formatDate(comment.createdAt, true) }}</span>
          </div>
          <p class="comment-body">{{ comment.content }}</p>
          <el-button text size="small" :type="comment.liked ? 'danger' : 'default'" @click="likeComment(comment)">
            <el-icon><StarFilled v-if="comment.liked" /><Star v-else /></el-icon>
            {{ comment.likeCount }}
          </el-button>
        </div>

        <el-empty v-if="!commentsLoading && comments.length === 0" description="还没有评论，来说第一句吧" />

        <el-button v-if="!commentsDone" text class="more" :loading="commentsLoading" @click="loadComments()">
          加载更多评论
        </el-button>
      </div>
    </div>
  </el-drawer>
</template>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.detail-head h2 {
  margin: 0 0 6px;
  font-size: 20px;
}

.meta {
  font-size: 12px;
  color: #a39a93;
}

.gallery {
  position: relative;
}

.image-box {
  position: relative;
  height: 280px;
  border-radius: 12px;
  overflow: hidden;
  background: #f6efe7;
}

.image-box :deep(img) {
  height: 280px;
}

.nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
}

.nav.prev {
  left: 12px;
}

.nav.next {
  right: 12px;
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

.reactions {
  display: flex;
  gap: 12px;
}

.comment-input {
  display: flex;
  gap: 10px;
}

.comment-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.comment {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.comment-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #a39a93;
}

.comment-body {
  margin: 6px 0;
  line-height: 1.7;
  color: #4a423c;
}

.more {
  align-self: center;
}
</style>
