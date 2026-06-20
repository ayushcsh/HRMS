import { Router } from 'express'
import { authRequired } from '../../middleware/authMiddleware.js'
import { changePasswordHandler, forgotPasswordHandler, loginHandler, logoutHandler, meHandler, refreshHandler, resetPasswordHandler } from './auth.controller.js'

const router = Router()

router.post('/login', loginHandler)
router.get('/me', authRequired, meHandler)
router.post('/refresh', refreshHandler)
router.post('/logout', logoutHandler)
router.post('/change-password', authRequired, changePasswordHandler)
router.post('/forgot-password', forgotPasswordHandler)
router.post('/reset-password', resetPasswordHandler)

export default router
