import mongoose from 'mongoose'

const aiAutomationRuleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    module: { type: String, trim: true, default: 'AI Automation Rules' },
    trigger: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    enabled: { type: Boolean, default: true },
    lastRunAt: { type: Date, default: null },
    runCount: { type: Number, default: 0, min: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true, collection: 'ai_automation_rules' }
)

aiAutomationRuleSchema.index({ module: 1, enabled: 1 })
aiAutomationRuleSchema.index({ name: 1 }, { unique: true })

export const AIAutomationRule = mongoose.model('AIAutomationRule', aiAutomationRuleSchema)
