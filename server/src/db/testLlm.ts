import 'dotenv/config'
import { config } from '@/core/config'
import { buildUserContent, chatStream, completeText } from '@/modules/ai/llm.service'
import { moderate } from '@/modules/community/moderation.service'

let passed = 0
let failed = 0

function check(name: string, ok: boolean, detail = '') {
  if (ok) {
    passed += 1
    console.log(`  通过  ${name}`)
    return
  }
  failed += 1
  console.log(`  失败  ${name}${detail ? ` -> ${detail}` : ''}`)
}

async function testPlainChat() {
  console.log('\n[1] 普通对话（流式）')
  const content = await buildUserContent('用一句话介绍健康作息的好处', { type: 'plain' }, [])
  let text = ''
  const started = Date.now()

  for await (const delta of chatStream([], content)) {
    text += delta
  }

  check('返回非空内容', text.length > 0, text.slice(0, 80))
  check('为中文回复', /[一-龥]/.test(text))
  check('响应耗时正常', Date.now() - started < 60_000, `${Date.now() - started}ms`)
  console.log(`  内容：${text.slice(0, 100)}`)
}

async function testRecordContext() {
  console.log('\n[2] 引用打卡记录')
  const content = await buildUserContent(
    '我的作息有什么可以改进的？',
    { type: 'record', date: '2026-12-04', sleep: '凌晨2点睡', diet: '外卖为主', exercise: '几乎没运动' },
    []
  )
  let text = ''
  for await (const delta of chatStream([], content)) {
    text += delta
  }

  check('返回非空内容', text.length > 0)
  check('结合了记录内容', /入睡|睡眠|作息|生物钟|凌晨/.test(text))
  console.log(`  内容：${text.slice(0, 120)}`)
}

async function testHistory() {
  console.log('\n[3] 多轮上下文')
  const history = [
    { role: 'user' as const, content: '我每天早上六点起床跑步' },
    { role: 'assistant' as const, content: '这个习惯很好，坚持下来对心肺功能帮助很大。' }
  ]
  const content = await buildUserContent('我一般几点起床？', { type: 'plain' }, [])
  let text = ''
  for await (const delta of chatStream(history, content)) {
    text += delta
  }

  check('能记住上文信息', /六点|6点|早上/.test(text), text.slice(0, 80))
  console.log(`  内容：${text.slice(0, 120)}`)
}

async function testModeration() {
  console.log('\n[4] 内容审核')
  const legal = await moderate('晨跑五公里', '今天早上沿着河边跑完五公里，心率很稳。', ['运动'], [])
  check('正常内容判定为合规', legal.legal, legal.reason)

  const illegal = await moderate('加我微信领福利', '私聊我领取免费保健品，三天见效，包治百病。', ['推广'], [])
  check('违规内容判定为不合规', !illegal.legal, illegal.reason)
  console.log(`  违规原因：${illegal.reason}`)
}

async function testComplete() {
  console.log('\n[5] 非流式补全')
  const text = await completeText('你是一个简洁的助手，只输出一句话。', '什么是健康饮食？')
  check('返回非空内容', text.length > 0)
  console.log(`  内容：${text.slice(0, 100)}`)
}

async function main() {
  console.log('模型服务集成测试')
  console.log(`  接口地址：${config.llm.baseUrl}`)
  console.log(`  对话模型：${config.llm.chatModel}`)
  console.log(`  审核模型：${config.llm.auditModel}`)

  try {
    await testPlainChat()
    await testRecordContext()
    await testHistory()
    await testModeration()
    await testComplete()
  } catch (error) {
    failed += 1
    console.log(`\n执行中断：${error instanceof Error ? error.message : String(error)}`)
  }

  console.log(`\n结果：通过 ${passed} 项，失败 ${failed} 项`)
  process.exit(failed === 0 ? 0 : 1)
}

void main()
