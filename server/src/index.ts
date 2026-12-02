import { config } from '@/core/config'
import { createApp } from '@/app'
import { getPool } from '@/core/db'

async function bootstrap() {
  const app = await createApp()

  try {
    await getPool()
    console.log('数据库连接成功')
  } catch (error) {
    console.error('数据库连接失败，请检查 .env 配置', error)
  }

  app.listen(config.port, () => {
    console.log(`服务已启动：http://localhost:${config.port}`)
  })
}

void bootstrap()
