import mongoose from 'mongoose'

const subscriptionPlanSchema = new mongoose.Schema(
  {
    type: { type: String, trim: true, lowercase: true, default: 'standard' },
    name: { type: String, required: true, trim: true },
    monthlyPrice: { type: Number, default: 0, min: 0 },
    yearlyPrice: { type: Number, default: 0, min: 0 },
    userLimit: { type: Number, default: 0, min: 0 },
    storageLimit: { type: Number, default: 0, min: 0 },
    features: { type: [String], default: [] },
    status: { type: String, default: 'active', enum: ['active', 'inactive'] }
  },
  { timestamps: true, collection: 'plans' }
)

subscriptionPlanSchema.index({ name: 1 }, { unique: true })

export const SubscriptionPlan = mongoose.model('SubscriptionPlan', subscriptionPlanSchema)
