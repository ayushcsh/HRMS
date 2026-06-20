import mongoose from 'mongoose'

const subscriptionSchema = new mongoose.Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    plan: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionPlan', default: null },
    customPlan: { type: mongoose.Schema.Types.ObjectId, ref: 'CompanyCustomPlan', default: null },
    planSource: { type: String, default: 'plan', enum: ['plan', 'custom'] },
    billingCycle: { type: String, default: 'monthly', enum: ['monthly', 'yearly'] },
    status: { type: String, default: 'active', enum: ['active', 'trial', 'expired', 'cancelled'] },
    autoRenewal: { type: Boolean, default: false },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date, default: null }
  },
  { timestamps: true, collection: 'subscriptions' }
)

export const Subscription = mongoose.model('Subscription', subscriptionSchema)
