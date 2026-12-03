import { completeText } from '@/modules/ai/llm.service'

export type ModerationVerdict = { legal: boolean; reason: string }

const SYSTEM_PROMPT = `你是健康社区的审核员。请判断帖子是否包含以下违规内容：色情、暴力、违法信息、医疗虚假宣传、诱导购买、人身攻击、隐私泄露。
只输出一行 JSON，不要输出其他内容，格式：
{"legal": true 或 false, "reason": "违规原因，合规时留空字符串"}`

export async function moderate(
  title: string,
  content: string,
  tags: string[],
  images: string[]
): Promise<ModerationVerdict> {
  const prompt = `标题：${title}
正文：${content}
标签：${tags.join('、') || '无'}
${images.some((url) => url.startsWith('/uploads/')) ? '请同时检查图片内容。' : ''}`

  const text = await completeText(SYSTEM_PROMPT, prompt, images)

  const matched = text.match(/\{[\s\S]*\}/)
  if (matched) {
    try {
      const parsed = JSON.parse(matched[0]) as { legal?: boolean; reason?: string }
      return { legal: parsed.legal !== false, reason: parsed.reason ?? '' }
    } catch {
      return { legal: !/违规|不通过|false/i.test(text), reason: text.slice(0, 200) }
    }
  }

  return { legal: !/违规|不通过|false/i.test(text), reason: text.slice(0, 200) }
}
