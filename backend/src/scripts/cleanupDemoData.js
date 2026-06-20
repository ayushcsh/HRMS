import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import { connectMongo } from '../config/db.js'
import { Addon } from '../models/addon.model.js'
import { Admin } from '../models/admin.model.js'
import { Company } from '../models/company.model.js'
import { Coupon } from '../models/coupon.model.js'
import { Invoice } from '../models/invoice.model.js'
import { Payment } from '../models/payment.model.js'
import { PasswordResetToken } from '../models/passwordResetToken.model.js'
import { RefreshToken } from '../models/refreshToken.model.js'
import { CompanyCustomPlan } from '../models/companyCustomPlan.model.js'
import { Subscription } from '../models/subscription.model.js'
import { SubscriptionPlan } from '../models/subscriptionPlan.model.js'
import { User } from '../models/user.model.js'

dotenv.config()

const deleteManyAndCount = async (Model, filter = {}) => {
  const count = await Model.countDocuments(filter)
  if (count > 0) {
    await Model.deleteMany(filter)
  }
  return count
}

const run = async () => {
  await connectMongo()

  const removed = {}
  removed.refreshTokens = await deleteManyAndCount(RefreshToken)
  removed.passwordResetTokens = await deleteManyAndCount(PasswordResetToken)
  removed.payments = await deleteManyAndCount(Payment)
  removed.invoices = await deleteManyAndCount(Invoice)
  removed.subscriptions = await deleteManyAndCount(Subscription)
  removed.customPlans = await deleteManyAndCount(CompanyCustomPlan)
  removed.admins = await deleteManyAndCount(Admin)
  removed.companies = await deleteManyAndCount(Company)
  removed.users = await deleteManyAndCount(User)

  const email = String(process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase()
  const password = String(process.env.INITIAL_ADMIN_PASSWORD || '').trim()
  const name = String(process.env.INITIAL_ADMIN_NAME || 'Platform Owner').trim()
  const role = String(process.env.INITIAL_ADMIN_ROLE || 'platform_admin').trim().toLowerCase()

  if (!email || !password) {
    throw new Error('INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD are required to recreate the super admin')
  }

  const user = await User.create({
    name,
    email,
    role,
    passwordHash: await bcrypt.hash(password, 10),
    tokenVersion: 1,
    status: 'active',
    companyId: null,
    companyIds: []
  })

  removed.seedAdmin = String(user._id)

  const planCount = await SubscriptionPlan.countDocuments()
  const couponCount = await Coupon.countDocuments()
  const addonCount = await Addon.countDocuments()

  console.log('Demo data cleanup complete.')
  console.log(JSON.stringify({
    removed,
    retained: {
      plans: planCount,
      coupons: couponCount,
      addons: addonCount
    },
    bootstrapAdmin: {
      id: String(user._id),
      email,
      role
    }
  }, null, 2))

  await mongoose.disconnect()
}

run().catch(async (error) => {
  console.error('Demo data cleanup failed')
  console.error(error)
  try {
    await mongoose.disconnect()
  } catch (_disconnectError) {
    // ignore disconnect errors
  }
  process.exit(1)
})
