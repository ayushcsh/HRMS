import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { Admin } from '../../models/admin.model.js'
import { PasswordResetToken } from '../../models/passwordResetToken.model.js'
import { RefreshToken } from '../../models/refreshToken.model.js'
import { User } from '../../models/user.model.js'
import { signAccessToken, signRefreshToken, verifyToken } from '../../utils/jwt.js'

const roleRedirectMap = {
  platform_admin: '/super-admin/dashboard',
  superadmin: '/super-admin/dashboard',
  admin: '/admin/dashboard',
  hr: '/hr/dashboard',
  manager: '/manager/dashboard',
  employee: '/employee/dashboard'
}

const sanitizeUser = (user) => {
  if (!user) return null
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    loginEmail: user.loginEmail || '',
    role: user.role
  }
}

const findUserByIdentifier = async (identifier) => {
  const key = String(identifier || '').trim().toLowerCase()
  if (!key) return null
  const or = [{ email: key }, { loginEmail: key }, { name: key }]
  if (mongoose.Types.ObjectId.isValid(key)) {
    or.push({ _id: key })
  }
  return User.findOne({ $or: or })
}

const buildSession = async (user, { rotateFrom = '' } = {}) => {
  const token = signAccessToken(user)
  const refreshToken = signRefreshToken(user)
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

  if (rotateFrom) {
    await RefreshToken.deleteOne({ token: rotateFrom })
  }

  await RefreshToken.create({
    token: refreshToken,
    userId: user._id,
    expiresAt
  })

  return {
    token,
    refreshToken,
    user: sanitizeUser(user),
    redirectUrl: roleRedirectMap[user.role] || '/login'
  }
}

export const login = async ({ identifier, password }) => {
  const user = await findUserByIdentifier(identifier)
  if (!user) {
    throw Object.assign(new Error('Invalid credentials'), { statusCode: 401 })
  }

  if (user.status !== 'active') {
    throw Object.assign(new Error('Account is not active'), { statusCode: 403 })
  }

  const isValid = await bcrypt.compare(String(password || ''), user.passwordHash)
  if (!isValid) {
    throw Object.assign(new Error('Invalid credentials'), { statusCode: 401 })
  }

  user.lastLogin = new Date()
  await user.save()
  if (String(user.role || '').toLowerCase() === 'admin') {
    await Admin.updateOne({ userId: user._id }, { $set: { lastLogin: user.lastLogin } })
  }

  return buildSession(user)
}

export const getProfile = async (userId) => {
  const user = await User.findById(userId).lean()
  return sanitizeUser(user)
}

export const refresh = async (refreshToken) => {
  const payload = verifyToken(refreshToken)
  if (payload?.type !== 'refresh') {
    throw Object.assign(new Error('Invalid refresh token'), { statusCode: 401 })
  }

  const tokenDoc = await RefreshToken.findOne({ token: refreshToken }).lean()
  if (!tokenDoc) {
    throw Object.assign(new Error('Refresh session expired'), { statusCode: 401 })
  }

  const user = await User.findById(tokenDoc.userId)
  if (!user) {
    throw Object.assign(new Error('User not found'), { statusCode: 404 })
  }

  return buildSession(user, { rotateFrom: refreshToken })
}

export const logout = async (refreshToken) => {
  if (refreshToken) {
    await RefreshToken.deleteOne({ token: refreshToken })
  }
}

export const changePassword = async ({ userId, currentPassword, newPassword }) => {
  const user = await User.findById(userId)
  if (!user) {
    throw Object.assign(new Error('User not found'), { statusCode: 404 })
  }

  const isValid = await bcrypt.compare(String(currentPassword || ''), user.passwordHash)
  if (!isValid) {
    throw Object.assign(new Error('Current password is incorrect'), { statusCode: 400 })
  }

  user.passwordHash = await bcrypt.hash(String(newPassword || ''), 10)
  user.tokenVersion = Number(user.tokenVersion || 1) + 1
  await user.save()
  await RefreshToken.deleteMany({ userId: user._id })
  await PasswordResetToken.deleteMany({ userId: user._id })

  return {
    user: sanitizeUser(user),
    message: 'Password changed successfully. Please login again.'
  }
}

export const requestPasswordReset = async ({ identifier }) => {
  const user = await findUserByIdentifier(identifier)
  if (!user) {
    return {
      message: 'If the account exists, a reset link has been generated'
    }
  }

  const resetToken = signRefreshToken(user)
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000)

  await PasswordResetToken.deleteMany({ userId: user._id })
  await PasswordResetToken.create({
    token: resetToken,
    userId: user._id,
    expiresAt
  })

  return {
    message: 'Password reset link generated',
    resetToken,
    expiresAt
  }
}

export const resetPassword = async ({ resetToken, newPassword }) => {
  const payload = verifyToken(resetToken)
  if (payload?.type !== 'refresh') {
    throw Object.assign(new Error('Invalid or expired reset token'), { statusCode: 400 })
  }

  const entry = await PasswordResetToken.findOne({ token: resetToken }).lean()
  if (!entry) {
    throw Object.assign(new Error('Invalid or expired reset token'), { statusCode: 400 })
  }

  const user = await User.findById(entry.userId)
  if (!user) {
    throw Object.assign(new Error('User not found'), { statusCode: 404 })
  }

  user.passwordHash = await bcrypt.hash(String(newPassword || ''), 10)
  user.tokenVersion = Number(user.tokenVersion || 1) + 1
  await user.save()
  await PasswordResetToken.deleteMany({ userId: user._id })
  await RefreshToken.deleteMany({ userId: user._id })

  return {
    user: sanitizeUser(user),
    message: 'Password reset successfully. Please login again.'
  }
}
