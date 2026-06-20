import mongoose from 'mongoose'

const companyCustomPlanSchema = new mongoose.Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true },
    monthlyPrice: { type: Number, default: 0, min: 0 },
    yearlyPrice: { type: Number, default: 0, min: 0 },
    userLimit: { type: Number, default: 0, min: 0 },
    storageLimit: { type: Number, default: 0, min: 0 },
    features: { type: [String], default: [] },
    status: { type: String, default: 'active', enum: ['active', 'inactive'] },
    notes: { type: String, default: '', trim: true }
  },
  { timestamps: true, collection: 'company_custom_plans' }
)

companyCustomPlanSchema.index({ company: 1, name: 1 }, { unique: true })

export const CompanyCustomPlan = mongoose.model('CompanyCustomPlan', companyCustomPlanSchema)
