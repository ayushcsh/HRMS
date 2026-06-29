import mongoose from 'mongoose'

const auditLogSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, trim: true, default: 'System' },
    actorEmail: { type: String, trim: true, lowercase: true, default: '' },
    actorRole: { type: String, trim: true, default: '' },
    panel: { type: String, trim: true, default: 'super_admin' },
    category: { type: String, trim: true, default: 'Security Logs' },
    module: { type: String, trim: true, default: 'Audit & Security' },
    action: { type: String, trim: true, required: true },
    targetType: { type: String, trim: true, default: '' },
    targetId: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    before: { type: Object, default: null },
    after: { type: Object, default: null },
    changedFields: { type: [String], default: [] },
    ipAddress: { type: String, trim: true, default: '' },
    userAgent: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['success', 'failed'], default: 'success' },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'low' },
    dateTime: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'audit_logs' }
)

auditLogSchema.index({ dateTime: -1 })
auditLogSchema.index({ category: 1, dateTime: -1 })
auditLogSchema.index({ module: 1, action: 1, dateTime: -1 })
auditLogSchema.index({ actorUserId: 1, dateTime: -1 })
auditLogSchema.index({ companyId: 1, dateTime: -1 })

export const AuditLog = mongoose.model('AuditLog', auditLogSchema)
