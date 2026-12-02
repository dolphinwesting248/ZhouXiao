import { Router } from 'express'
import { adminAuthRouter } from '@/modules/admin/login.router'
import { adminReviewRouter } from '@/modules/admin/review.router'
import { adminAccountRouter } from '@/modules/admin/account.router'

export const adminRouter = Router()

adminRouter.use(adminAuthRouter)
adminRouter.use(adminReviewRouter)
adminRouter.use(adminAccountRouter)
