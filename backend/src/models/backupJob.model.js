import mongoose from 'mongoose'

const backupJobSchema = new mongoose.Schema(
  {
    type: { type: String, trim: true, default: 'Zip Backup' },
    mode: { type: String, enum: ['manual', 'automatic', 'scheduled'], default: 'manual' },
    scope: { type: String, enum: ['full_platform', 'company', 'module', 'files'], default: 'full_platform' },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    modules: { type: [String], default: [] },
    target: { type: String, trim: true, default: '' },
    storageProvider: { type: String, trim: true, default: 'local' },
    fileUrl: { type: String, trim: true, default: '' },
    fileSize: { type: Number, default: 0, min: 0 },
    checksum: { type: String, trim: true, default: '' },
    encrypted: { type: Boolean, default: false },
    status: { type: String, enum: ['pending', 'running', 'success', 'failed'], default: 'pending' },
    manifest: { type: Object, default: {} },
    details: { type: String, trim: true, default: '' },
    errorMessage: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdByName: { type: String, trim: true, default: 'System' },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    dateTime: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'backup_jobs' }
)

backupJobSchema.index({ dateTime: -1 })
backupJobSchema.index({ type: 1, status: 1, dateTime: -1 })

export const BackupJob = mongoose.model('BackupJob', backupJobSchema)
