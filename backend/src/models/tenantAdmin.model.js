import mongoose from 'mongoose'

const tenantAdminActivityLogSchema = new mongoose.Schema(
  {
    module: { type: String, trim: true, default: 'Admin Management' },
    action: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    dateTime: { type: Date, default: Date.now },
    actorName: { type: String, trim: true, default: 'Super Admin' }
  },
  { _id: true }
)

const tenantAdminSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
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
    companyId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    companyIds: { type: [{ type: mongoose.Schema.Types.ObjectId }], default: [] },
    status: { type: String, default: 'active', enum: ['active', 'inactive', 'suspended', 'locked'] },
    lastLogin: { type: Date, default: null },
    activityLogs: { type: [tenantAdminActivityLogSchema], default: [] }
  },
  { timestamps: true, collection: 'admins' }
)

export const getTenantAdminModel = (connection) => {
  if (!connection) {
    throw new Error('Tenant connection is required')
  }

  return connection.models.TenantAdmin || connection.model('TenantAdmin', tenantAdminSchema)
}

