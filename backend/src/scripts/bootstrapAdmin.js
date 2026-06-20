import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import { connectMongo } from '../config/db.js'
import { User } from '../models/user.model.js'

dotenv.config()

const run = async () => {
  await connectMongo()

  const existingUsers = await User.countDocuments()
  if (existingUsers > 0) {
    console.log(`Bootstrap skipped: ${existingUsers} user(s) already exist.`)
    process.exit(0)
  }

  const email = String(process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase()
  const password = String(process.env.INITIAL_ADMIN_PASSWORD || '').trim()
  const name = String(process.env.INITIAL_ADMIN_NAME || 'Platform Owner').trim()
  const role = String(process.env.INITIAL_ADMIN_ROLE || 'platform_admin').trim().toLowerCase()

  if (!email || !password) {
    throw new Error('INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD are required for bootstrap')
  }

  await User.create({
    name,
    email,
    role,
    passwordHash: await bcrypt.hash(password, 10),
    tokenVersion: 1,
    status: 'active'
  })

  console.log(`Bootstrap complete. Admin created: ${email} (${role})`)
}

run().catch((error) => {
  console.error('Bootstrap failed')
  console.error(error)
  process.exit(1)
})
