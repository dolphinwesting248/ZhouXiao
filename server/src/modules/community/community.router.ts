import { Router } from 'express'
import { postRouter } from '@/modules/community/post.router'
import { publishRouter } from '@/modules/community/publish.router'
import { commentRouter } from '@/modules/community/comment.router'

export const communityRouter = Router()

communityRouter.use(publishRouter)
communityRouter.use(commentRouter)
communityRouter.use(postRouter)
