import { defineStore } from 'pinia'
import { ref } from 'vue'
import { http } from '@/api/http'

export type Post = {
  id: number
  authorId: number
  author: string
  title: string
  content: string
  tags: string[]
  images: string[]
  likeCount: number
  collectCount: number
  commentCount: number
  isFresh: boolean
  createdAt: string
  liked?: boolean
  collected?: boolean
}

export type Comment = {
  id: number
  userId: number
  author: string
  content: string
  likeCount: number
  liked: boolean
  createdAt: string
}

export type SortKey = 'latest' | 'likes' | 'collects' | 'comments'

export const useCommunityStore = defineStore('community', () => {
  const posts = ref<Post[]>([])
  const loading = ref(false)
  const finished = ref(false)
  const sort = ref<SortKey>('latest')

  let page = 0

  async function refresh() {
    posts.value = []
    page = 0
    finished.value = false
    await loadMore()
  }

  async function loadMore() {
    if (loading.value || finished.value) return

    loading.value = true
    try {
      const { data } = await http.get<{ posts: Post[] }>('/community/posts', {
        params: { page, limit: 10, sort: sort.value }
      })

      if (data.posts.length < 10) {
        finished.value = true
      }

      posts.value.push(...data.posts)
      page += 1
    } finally {
      loading.value = false
    }
  }

  async function changeSort(next: SortKey) {
    sort.value = next
    await refresh()
  }

  async function toggleLike(post: Post) {
    const { data } = await http.put<{ liked: boolean }>(`/community/posts/${post.id}/like`)
    post.liked = data.liked
    post.likeCount += data.liked ? 1 : -1
  }

  async function toggleCollect(post: Post) {
    const { data } = await http.put<{ collected: boolean }>(`/community/posts/${post.id}/collect`)
    post.collected = data.collected
    post.collectCount += data.collected ? 1 : -1
  }

  async function loadComments(postId: number, after?: number, sort: 'latest' | 'hot' = 'latest') {
    const { data } = await http.get<{ comments: Comment[] }>(`/community/posts/${postId}/comments`, {
      params: { cursor: after, limit: 20, sort }
    })
    return data.comments
  }

  async function addComment(postId: number, content: string) {
    await http.post(`/community/posts/${postId}/comments`, { content })
  }

  async function likeComment(postId: number, comment: Comment) {
    const { data } = await http.put<{ liked: boolean }>(`/community/comments/${comment.id}/like`)
    comment.liked = data.liked
    comment.likeCount += data.liked ? 1 : -1
    return { postId }
  }

  async function createPost(form: FormData) {
    const { data } = await http.post<{ status: 'published' | 'pending'; message: string }>('/community/posts', form)
    return data
  }

  function reset() {
    posts.value = []
    page = 0
    finished.value = false
  }

  return {
    posts,
    loading,
    finished,
    sort,
    refresh,
    loadMore,
    changeSort,
    toggleLike,
    toggleCollect,
    loadComments,
    addComment,
    likeComment,
    createPost,
    reset
  }
})
