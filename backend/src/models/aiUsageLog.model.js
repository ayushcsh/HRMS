import mongoose from 'mongoose'

const aiUsageLogSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    module: { type: String, required: true, trim: true, index: true },
    action: { type: String, required: true, trim: true },
    usageCount: { type: Number, default: 1, min: 0 },
    actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actor: { type: String, trim: true, default: 'System' },
    actorRole: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['success', 'failed'], default: 'success' },
    tokensUsed: { type: Number, default: 0, min: 0 },
    costEstimate: { type: Number, default: 0, min: 0 },
    metadata: { type: Object, default: {} },
    dateTime: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'ai_usage_logs' }
)

aiUsageLogSchema.index({ module: 1, dateTime: -1 })
aiUsageLogSchema.index({ actorUserId: 1, dateTime: -1 })

export const AIUsageLog = mongoose.model('AIUsageLog', aiUsageLogSchema)
