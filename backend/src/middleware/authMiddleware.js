import { User } from '../models/user.model.js'
import { verifyToken } from '../utils/jwt.js'

const getBearerToken = (header = '') => {
  const [scheme, token] = String(header).split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || !token) return ''
  return token
}

export const authRequired = async (req, res, next) => {
  const token = getBearerToken(req.headers.authorization)
  if (!token) {
    return res.status(401).json({ message: 'Authentication required' })
  }

  try {
    const payload = verifyToken(token)
    const user = await User.findById(payload.sub).lean()
    if (!user) {
      return res.status(401).json({ message: 'Invalid session' })
    }
    if (Number(payload.tokenVersion || 0) !== Number(user.tokenVersion || 0)) {
      return res.status(401).json({ message: 'Session expired. Please login again.' })
    }

    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role
    }
    next()
  } catch (_error) {
    return res.status(401).json({ message: 'Invalid or expired token' })
  }
}

export const allowRoles = (roles = []) => (req, res, next) => {
  const role = String(req.user?.role || '').toLowerCase()
  if (roles.length > 0 && !roles.includes(role)) {
    return res.status(403).json({ message: 'Forbidden' })
  }
  next()
}
