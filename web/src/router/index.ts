import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    guestOnly?: boolean
    requiresUser?: boolean
    requiresAdmin?: boolean
    minRank?: number
  }
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/workspace' },
    {
      path: '/',
      component: () => import('@/layouts/AuthLayout.vue'),
      children: [
        {
          path: 'login',
          name: 'login',
          component: () => import('@/views/auth/LoginView.vue'),
          meta: { title: '登录', guestOnly: true }
        },
        {
          path: 'register',
          name: 'register',
          component: () => import('@/views/auth/RegisterView.vue'),
          meta: { title: '注册', guestOnly: true }
        },
        {
          path: 'reset-password',
          name: 'reset-password',
          component: () => import('@/views/auth/ResetPasswordView.vue'),
          meta: { title: '重置密码', guestOnly: true }
        },
        {
          path: 'admin/login',
          name: 'admin-login',
          component: () => import('@/views/admin/AdminLoginView.vue'),
          meta: { title: '管理登录', guestOnly: true }
        }
      ]
    },
    {
      path: '/workspace',
      component: () => import('@/layouts/WorkspaceLayout.vue'),
      meta: { requiresUser: true },
      children: [
        {
          path: '',
          name: 'workspace',
          component: () => import('@/views/workspace/WelcomeView.vue'),
          meta: { title: '首页' }
        },
        {
          path: 'records/:date?',
          name: 'records',
          component: () => import('@/views/workspace/RecordsView.vue'),
          meta: { title: '每日打卡' }
        },
        {
          path: 'community',
          name: 'community',
          component: () => import('@/views/workspace/CommunityView.vue'),
          meta: { title: '健康社区' }
        }
      ]
    },
    {
      path: '/admin',
      component: () => import('@/layouts/AdminLayout.vue'),
      meta: { requiresAdmin: true },
      children: [
        { path: '', redirect: '/admin/review' },
        {
          path: 'review',
          name: 'admin-review',
          component: () => import('@/views/admin/ReviewView.vue'),
          meta: { title: '内容审查' }
        },
        {
          path: 'accounts',
          name: 'admin-accounts',
          component: () => import('@/views/admin/AccountsView.vue'),
          meta: { title: '账号管理', minRank: 1 }
        }
      ]
    },
    {
      path: '/forbidden',
      name: 'forbidden',
      component: () => import('@/views/ForbiddenView.vue'),
      meta: { title: '无权访问' }
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
      meta: { title: '页面不存在' }
    }
  ]
})

router.beforeEach((to) => {
  const auth = useAuthStore()

  if (to.meta.guestOnly && auth.isUserLoggedIn) {
    return { name: 'workspace' }
  }

  if (to.meta.requiresUser && !auth.isUserLoggedIn) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.requiresAdmin && !auth.isAdminLoggedIn) {
    return { name: 'admin-login', query: { redirect: to.fullPath } }
  }

  if (to.meta.minRank !== undefined && (auth.rank ?? 99) > to.meta.minRank) {
    return { name: 'forbidden' }
  }

  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · 昼晓` : '昼晓'
})
