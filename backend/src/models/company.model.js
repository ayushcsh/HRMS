import mongoose from 'mongoose'

const branchSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true, uppercase: true, default: '' },
    address: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    country: { type: String, trim: true, default: '' },
    manager: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    status: { type: String, default: 'active', enum: ['active', 'inactive', 'suspended'] }
  },
  { timestamps: true, _id: true }
)

const activityLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    dateTime: { type: Date, default: Date.now },
    actorName: { type: String, trim: true, default: 'Super Admin' }
  },
  { _id: true }
)

const companySchema = new mongoose.Schema(
  {
    companyName: { type: String, required: true, trim: true },
    companyCode: { type: String, required: true, trim: true, uppercase: true, unique: true },
    tenantDatabaseName: { type: String, trim: true, default: '' },
    tenantStatus: { type: String, default: 'pending', enum: ['pending', 'ready', 'suspended'] },
    industry: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, trim: true, default: '' },
    website: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    country: { type: String, trim: true, default: '' },
    timezone: { type: String, trim: true, default: 'Asia/Kolkata' },
    currency: { type: String, trim: true, default: 'INR' },
    gst: { type: String, trim: true, default: '' },
    pan: { type: String, trim: true, default: '' },
    plan: { type: String, trim: true, default: 'Starter' },
    employeeLimit: { type: Number, default: 50, min: 0 },
    storageLimit: { type: Number, default: 5, min: 0 },
    status: { type: String, default: 'active', enum: ['active', 'inactive', 'suspended', 'trial', 'expired'] },
    branches: { type: [branchSchema], default: [] },
    storageUsage: {
      usedStorage: { type: Number, default: 0, min: 0 },
      documentsCount: { type: Number, default: 0, min: 0 },
      backupSize: { type: Number, default: 0, min: 0 }
    },
    branding: {
      logoUrl: { type: String, default: '' },
      primaryColor: { type: String, default: '#0f766e' },
      secondaryColor: { type: String, default: '#115e59' },
      customDomain: { type: String, default: '' },
      loginPageBranding: { type: String, default: '' }
    },
    domainSetup: {
      customDomain: { type: String, default: '' },
      verified: { type: Boolean, default: false },
      sslStatus: { type: String, default: 'pending' }
    },
    activityLogs: { type: [activityLogSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
)

companySchema.index({ companyName: 'text', companyCode: 'text', email: 'text', industry: 'text' })

export const Company = mongoose.model('Company', companySchema)
