import mongoose from 'mongoose'

const aiInsightSchema = new mongoose.Schema(
  {
    module: { type: String, required: true, trim: true, index: true },
    score: { type: Number, default: 0, min: 0, max: 100 },
    trend: { type: String, trim: true, default: '0%' },
    confidence: { type: Number, default: 0, min: 0, max: 100 },
    highlights: { type: [String], default: [] },
    metrics: { type: Object, default: {} },
    dataSources: { type: [String], default: [] },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    generatedByName: { type: String, trim: true, default: 'System' },
    generatedAt: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'ai_insights' }
)

aiInsightSchema.index({ module: 1, generatedAt: -1 })

export const AIInsight = mongoose.model('AIInsight', aiInsightSchema)
