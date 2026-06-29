import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    loginEmail: { type: String, lowercase: true, trim: true, default: '' },
    role: { type: String, required: true, enum: ['platform_admin', 'admin', 'hr', 'manager', 'employee'] },
    passwordHash: { type: String, required: true },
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
    tokenVersion: { type: Number, default: 1, min: 1 },
    lastLogin: { type: Date, default: null },
    activityLogs: {
      type: [
        {
          module: { type: String, trim: true, default: 'Admin Management' },
          action: { type: String, trim: true, required: true },
          description: { type: String, trim: true, default: '' },
          dateTime: { type: Date, default: Date.now },
          actorName: { type: String, trim: true, default: 'Super Admin' }
        }
      ],
      default: []
    },
    status: { type: String, default: 'active', enum: ['active', 'inactive', 'suspended', 'locked'] }
  },
  { timestamps: true }
)

export const User = mongoose.model('User', userSchema)
