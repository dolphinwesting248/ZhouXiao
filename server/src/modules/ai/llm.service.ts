import path from 'node:path'
import { readFile } from 'node:fs/promises'
import OpenAI from 'openai'
import { config } from '@/core/config'
import { ApiError } from '@/core/errors'

let client: OpenAI | null = null

function getClient(): OpenAI {
  if (!client) {
    client = new OpenAI({ apiKey: config.llm.apiKey, baseURL: config.llm.baseUrl })
  }
  return client
}

export type HistoryMessage = { role: 'user' | 'assistant'; content: string }

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif'
}

const SYSTEM_PROMPT = `你是「昼晓」健康管理应用里的健康助手。
请用简体中文回答，语气温和、务实，先给结论再给依据。
涉及身体不适时提示尽早就医，不做疾病诊断。回复控制在 400 字以内，不要使用 Markdown 标题语法。`

async function toImageBlock(url: string) {
  if (!url.startsWith('/uploads/')) return null

  const file = path.basename(url)
  const ext = path.extname(file).slice(1).toLowerCase()
  const mediaType = MIME_BY_EXT[ext]
  if (!mediaType) return null

  const buffer = await readFile(path.join(config.paths.uploads, file))
  return {
    type: 'image_url' as const,
    image_url: { url: `data:${mediaType};base64,${buffer.toString('base64')}` }
  }
}

async function withImages(urls: string[]): Promise<Array<Record<string, unknown>>> {
  const blocks = await Promise.all(urls.map(toImageBlock))
  return blocks.filter((block): block is NonNullable<typeof block> => block !== null)
}

export async function buildUserContent(query: string, inputs: Record<string, unknown>, imageUrls: string[]) {
  const blocks: Array<Record<string, unknown>> = await withImages(imageUrls)

  if (inputs.type === 'record') {
    const date = String(inputs.date ?? '')
    const sleep = String(inputs.sleep ?? '') || '未填写'
    const diet = String(inputs.diet ?? '') || '未填写'
    const exercise = String(inputs.exercise ?? '') || '未填写'
    blocks.push({
      type: 'text',
      text: `${date} 的健康打卡记录如下：\n作息：${sleep}\n饮食：${diet}\n运动：${exercise}\n\n我的问题：${query}`
    })
    return blocks
  }

  if (inputs.type === 'attachment') {
    const attachments = (inputs.attachments as string[] | undefined) ?? []
    blocks.push({
      type: 'text',
      text: attachments.length > 0 ? `${attachments.join('\n\n')}\n\n我的问题：${query}` : query
    })
    return blocks
  }

  blocks.push({ type: 'text', text: query })
  return blocks
}

export async function* chatStream(
  history: HistoryMessage[],
  userContent: Array<Record<string, unknown>>
): AsyncGenerator<string> {
  const stream = await getClient().chat.completions.create({
    model: config.llm.chatModel,
    stream: true,
    temperature: 0.7,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      ...history,
      { role: 'user', content: userContent as never }
    ]
  })

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content
    if (delta) yield delta
  }
}

export async function completeText(system: string, user: string, imageUrls: string[] = []): Promise<string> {
  const blocks = await withImages(imageUrls)
  blocks.push({ type: 'text', text: user })

  const response = await getClient().chat.completions.create({
    model: config.llm.auditModel,
    temperature: 0,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: blocks as never }
    ]
  })

  const text = response.choices[0]?.message?.content
  if (!text) {
    throw new ApiError(502, '模型服务未返回内容')
  }
  return text
}
