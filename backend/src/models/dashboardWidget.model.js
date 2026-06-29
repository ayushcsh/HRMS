import mongoose from 'mongoose'

const dashboardWidgetSchema = new mongoose.Schema(
  {
    sectionKey: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    status: { type: String, trim: true, default: 'Active' },
    owner: { type: String, trim: true, default: 'Platform Team' },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
    config: { type: Object, default: {} }
  },
  { timestamps: true, collection: 'dashboard_widgets' }
)

dashboardWidgetSchema.index({ sectionKey: 1, name: 1 })
dashboardWidgetSchema.index({ name: 'text', owner: 'text', status: 'text' })

export const DashboardWidget = mongoose.model('DashboardWidget', dashboardWidgetSchema)
