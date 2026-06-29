import mongoose from 'mongoose'

const platformOverviewItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    status: { type: String, trim: true, default: 'Active' },
    owner: { type: String, trim: true, default: 'Platform Team' },
    value: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' }
  },
  { timestamps: true, collection: 'platform_overview_items' }
)

platformOverviewItemSchema.index({ name: 'text', owner: 'text', status: 'text' })

export const PlatformOverviewItem = mongoose.model('PlatformOverviewItem', platformOverviewItemSchema)
