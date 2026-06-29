import mongoose from 'mongoose'

const backupSettingSchema = new mongoose.Schema(
  {
    scope: { type: String, enum: ['platform'], default: 'platform' },
    settings: { type: Object, default: {} },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedByName: { type: String, trim: true, default: 'System' }
  },
  { timestamps: true, collection: 'backup_settings' }
)

backupSettingSchema.index({ scope: 1 }, { unique: true })

export const BackupSetting = mongoose.model('BackupSetting', backupSettingSchema)
