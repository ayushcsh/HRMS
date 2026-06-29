import mongoose from 'mongoose'

const aiSettingSchema = new mongoose.Schema(
  {
    scope: { type: String, enum: ['platform'], default: 'platform' },
    settings: { type: Object, default: {} },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedByName: { type: String, trim: true, default: 'System' }
  },
  { timestamps: true, collection: 'ai_settings' }
)

aiSettingSchema.index({ scope: 1 }, { unique: true })

export const AISetting = mongoose.model('AISetting', aiSettingSchema)
