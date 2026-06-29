import mongoose from 'mongoose'

const securitySettingSchema = new mongoose.Schema(
  {
    scope: { type: String, enum: ['platform'], default: 'platform' },
    settingsByGroup: { type: Object, default: {} },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedByName: { type: String, trim: true, default: 'System' }
  },
  { timestamps: true, collection: 'security_settings' }
)

securitySettingSchema.index({ scope: 1 }, { unique: true })

export const SecuritySetting = mongoose.model('SecuritySetting', securitySettingSchema)
