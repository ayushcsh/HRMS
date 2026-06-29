import mongoose from 'mongoose'

const systemSettingSchema = new mongoose.Schema(
  {
    scope: { type: String, enum: ['platform'], default: 'platform' },
    settingsBySection: { type: Object, default: {} },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedByName: { type: String, trim: true, default: 'System' }
  },
  { timestamps: true, collection: 'system_settings' }
)

systemSettingSchema.index({ scope: 1 }, { unique: true })

export const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema)
