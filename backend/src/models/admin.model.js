import mongoose from 'mongoose'

const adminActivityLogSchema = new mongoose.Schema(
  {
    module: { type: String, trim: true, default: 'Admin Management' },
    action: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    dateTime: { type: Date, default: Date.now },
    actorName: { type: String, trim: true, default: 'Super Admin' }
  },
  { _id: true }
)

const adminSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    secondaryPhone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    aadhaarNumber: { type: String, trim: true, default: '' },
    panNumber: { type: String, trim: true, default: '' },
    employeeCode: { type: String, trim: true, default: '' },
    designation: { type: String, trim: true, default: '' },
    department: { type: String, trim: true, default: '' },
    gender: { type: String, trim: true, default: '' },
    dateOfBirth: { type: Date, default: null },
    joiningDate: { type: Date, default: null },
    emergencyContactName: { type: String, trim: true, default: '' },
    emergencyContactPhone: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    companyIds: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Company' }], default: [] },
    role: { type: String, trim: true, default: 'COMPANY_ADMIN' },
    status: { type: String, default: 'active', enum: ['active', 'inactive', 'suspended', 'locked'] },
    lastLogin: { type: Date, default: null },
    activityLogs: { type: [adminActivityLogSchema], default: [] }
  },
  { timestamps: true }
)

adminSchema.index({ name: 'text', email: 'text', phone: 'text', employeeCode: 'text', aadhaarNumber: 'text', panNumber: 'text' })

export const Admin = mongoose.model('Admin', adminSchema)

