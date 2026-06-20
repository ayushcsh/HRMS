import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import { connectMongo } from '../config/db.js'
import { Admin } from '../models/admin.model.js'
import { Company } from '../models/company.model.js'
import { PasswordResetToken } from '../models/passwordResetToken.model.js'
import { RefreshToken } from '../models/refreshToken.model.js'
import { User } from '../models/user.model.js'

dotenv.config()

const DEMO_PASSWORD = 'demo123'

const clearAuthArtifacts = async (userIds = []) => {
  if (userIds.length === 0) return
  await RefreshToken.deleteMany({ userId: { $in: userIds } })
  await PasswordResetToken.deleteMany({ userId: { $in: userIds } })
}

const upsertUser = async ({ name, email, role, companyId = null, companyIds = [] }) => {
  const existing = await User.findOne({ email }).lean()
  const base = {
    name,
    email,
    role,
    passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
    tokenVersion: 1,
    status: 'active',
    companyId,
    companyIds
  }

  if (!existing) {
    return User.create(base)
  }

  await User.updateOne(
    { _id: existing._id },
    {
      $set: base
    }
  )
  return User.findById(existing._id)
}

const run = async () => {
  await connectMongo()

  const companyCode = 'ACMEHR'
  const companyName = 'Acme HR Solutions'
  const companyEmail = 'hello@acmehr.com'

  let company = await Company.findOne({ companyCode })
  if (!company) {
    company = await Company.create({
      companyName,
      companyCode,
      industry: 'IT Services',
      email: companyEmail,
      phone: '9876543210',
      address: 'Sector 62',
      city: 'Noida',
      state: 'UP',
      country: 'India',
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      gst: '09ABCDE1234F1Z5',
      pan: 'ABCDE1234F',
      plan: 'Starter',
      employeeLimit: 50,
      storageLimit: 5,
      status: 'active',
      branches: [],
      storageUsage: {
        usedStorage: 0,
        documentsCount: 0,
        backupSize: 0
      },
      branding: {
        logoUrl: '',
        primaryColor: '#0f766e',
        secondaryColor: '#115e59',
        customDomain: '',
        loginPageBranding: ''
      },
      domainSetup: {
        customDomain: '',
        verified: false,
        sslStatus: 'pending'
      }
    })
  }

  const superAdmin = await upsertUser({
    name: 'Super Admin',
    email: 'super@demo.com',
    role: 'platform_admin'
  })

  const companyAdmin = await upsertUser({
    name: 'Company Admin',
    email: 'admin@demo.com',
    role: 'admin',
    companyId: company._id,
    companyIds: [company._id]
  })

  await Admin.deleteMany({ email: { $in: ['admin@demo.com', 'rohan.admin@acmehr.com', 'test.admin@acmehr.com', 'atlas.admin@acmehr.com'] } })
  const adminExists = await Admin.findOne({ userId: companyAdmin._id })
  if (!adminExists) {
    await Admin.create({
      userId: companyAdmin._id,
      name: 'Company Admin',
      email: 'admin@demo.com',
      phone: '9991112223',
      secondaryPhone: '9991112224',
      address: 'Noida Sector 62',
      aadhaarNumber: '123412341234',
      panNumber: 'ABCDE1234F',
      employeeCode: 'ADM-1001',
      designation: 'Operations Admin',
      department: 'Operations',
      gender: 'male',
      dateOfBirth: new Date('1995-04-18'),
      joiningDate: new Date(),
      emergencyContactName: 'Ravi Kumar',
      emergencyContactPhone: '9988776655',
      notes: 'Demo admin account',
      companyId: company._id,
      companyIds: [company._id],
      status: 'active',
      lastLogin: null,
      activityLogs: []
    })
  }

  await clearAuthArtifacts([superAdmin._id, companyAdmin._id])

  console.log('Demo data seeded successfully.')
  console.log(JSON.stringify({
    superAdmin: {
      email: 'super@demo.com',
      password: DEMO_PASSWORD,
      role: 'platform_admin'
    },
    companyAdmin: {
      email: 'admin@demo.com',
      password: DEMO_PASSWORD,
      role: 'admin',
      companyCode
    },
    company: {
      id: String(company._id),
      name: companyName,
      code: companyCode
    }
  }, null, 2))

  await mongoose.disconnect()
}

run().catch(async (error) => {
  console.error('Demo seed failed')
  console.error(error)
  try {
    await mongoose.disconnect()
  } catch (_disconnectError) {
    // ignore disconnect errors
  }
  process.exit(1)
})
