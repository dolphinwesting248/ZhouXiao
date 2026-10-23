import type { RowDataPacket } from 'mysql2/promise'

export type PostRow = {
  id: number
  authorId: number
  authorName: string
  title: string
  content: string
  tags: string
  imageUrls: string
  likeCount: number
  collectCount: number
  commentCount: number
  isFresh: number
  createdAt: Date
}

export const postSelect = `
  SELECT p.id, p.author_id AS authorId, u.nickname AS authorName, p.title, p.content,
         p.tags, p.image_urls AS imageUrls, p.like_count AS likeCount, p.collect_count AS collectCount,
         p.comment_count AS commentCount, p.is_fresh AS isFresh, p.created_at AS createdAt,
         EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked,
         EXISTS (SELECT 1 FROM post_collects pc WHERE pc.post_id = p.id AND pc.user_id = ?) AS collected
  FROM posts p
  INNER JOIN user_profiles u ON u.user_id = p.author_id`

export function parseJsonArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String)
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown
      return Array.isArray(parsed) ? parsed.map(String) : []
    } catch {
      return []
    }
  }
  return []
}

export function toPost(row: RowDataPacket) {
  const source = row as PostRow & { liked: number; collected: number }
  return {
    id: source.id,
    authorId: source.authorId,
    author: source.authorName,
    title: source.title,
    content: source.content,
    tags: parseJsonArray(source.tags),
    images: parseJsonArray(source.imageUrls),
    likeCount: source.likeCount,
    collectCount: source.collectCount,
    commentCount: source.commentCount,
    isFresh: Boolean(source.isFresh),
    createdAt: source.createdAt,
    liked: Boolean(source.liked),
    collected: Boolean(source.collected)
  }
}
