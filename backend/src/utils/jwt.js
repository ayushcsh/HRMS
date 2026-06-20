import jwt from 'jsonwebtoken'

const getSecret = () => process.env.JWT_SECRET || 'dev-secret-change-me'
const getExpiresIn = () => process.env.JWT_EXPIRES_IN || '8h'

export const signAccessToken = (user) =>
  jwt.sign(
    {
      role: user.role,
      name: user.name,
      email: user.email,
      tokenVersion: Number(user.tokenVersion || 1)
    },
    getSecret(),
    {
      subject: String(user._id),
      expiresIn: getExpiresIn()
    }
  )

export const signRefreshToken = (user) =>
  jwt.sign(
    {
      type: 'refresh'
    },
    getSecret(),
    {
      subject: String(user._id),
      expiresIn: '30d'
    }
  )

export const verifyToken = (token) => jwt.verify(token, getSecret())
