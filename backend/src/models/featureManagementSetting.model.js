import mongoose from 'mongoose'

const featureManagementSettingSchema = new mongoose.Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    features: { type: Object, default: {} },
    featureFlags: { type: Object, default: {} },
    roleModuleAccess: { type: Object, default: {} },
    usageLimits: { type: Object, default: {} },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true, collection: 'feature_management_settings' }
)

featureManagementSettingSchema.index({ company: 1 }, { unique: true })

export const FeatureManagementSetting = mongoose.model('FeatureManagementSetting', featureManagementSettingSchema)
