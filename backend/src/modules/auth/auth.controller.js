import { changePassword, getProfile, login, logout, refresh, requestPasswordReset, resetPassword } from './auth.service.js'

const getRefreshTokenFromBody = (req) => String(req.body?.refreshToken || '').trim()

export const loginHandler = async (req, res, next) => {
  try {
    const payload = await login({
      identifier: req.body?.identifier,
      password: req.body?.password
    })
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const meHandler = async (req, res, next) => {
  try {
    const user = await getProfile(req.user.id)
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }
    res.json({ user })
  } catch (error) {
    next(error)
  }
}

export const refreshHandler = async (req, res, next) => {
  try {
    const payload = await refresh(getRefreshTokenFromBody(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const logoutHandler = async (req, res, next) => {
  try {
    await logout(getRefreshTokenFromBody(req))
    res.json({ message: 'Logged out successfully' })
  } catch (error) {
    next(error)
  }
}

export const changePasswordHandler = async (req, res, next) => {
  try {
    const payload = await changePassword({
      userId: req.user.id,
      currentPassword: req.body?.currentPassword,
      newPassword: req.body?.newPassword
    })
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const forgotPasswordHandler = async (req, res, next) => {
  try {
    const payload = await requestPasswordReset({
      identifier: req.body?.identifier
    })
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const resetPasswordHandler = async (req, res, next) => {
  try {
    const payload = await resetPassword({
      resetToken: req.body?.resetToken,
      newPassword: req.body?.newPassword
    })
    res.json(payload)
  } catch (error) {
    next(error)
  }
}
