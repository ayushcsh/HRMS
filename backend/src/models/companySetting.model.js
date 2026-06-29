import mongoose from 'mongoose'

const companySettingSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, unique: true, index: true },
    officeTiming: {
      startTime: { type: String, trim: true, default: '09:00' },
      endTime: { type: String, trim: true, default: '18:00' },
      timezone: { type: String, trim: true, default: 'Asia/Kolkata' }
    },
    workingDays: {
      type: [String],
      default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
    },
    attendanceRules: {
      workHoursPerDay: { type: Number, default: 8, min: 0 },
      graceMinutes: { type: Number, default: 15, min: 0 },
      halfDayHours: { type: Number, default: 4, min: 0 }
    },
    payrollSettings: {
      payDay: { type: Number, default: 30, min: 1, max: 31 },
      pfEnabled: { type: Boolean, default: false },
      pfPercent: { type: Number, default: 0, min: 0, max: 100 },
      esiEnabled: { type: Boolean, default: false },
      esiPercent: { type: Number, default: 0, min: 0, max: 100 }
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedByName: { type: String, trim: true, default: 'System' }
  },
  { timestamps: true, collection: 'company_settings' }
)

export const CompanySetting = mongoose.model('CompanySetting', companySettingSchema)
