import mongoose from 'mongoose'

const reportJobSchema = new mongoose.Schema(
  {
    reportType: { type: String, required: true, trim: true },
    group: { type: String, required: true, trim: true },
    fromDate: { type: Date, required: true },
    toDate: { type: Date, required: true },
    format: { type: String, enum: ['csv', 'json'], default: 'csv' },
    status: { type: String, enum: ['success', 'failed'], default: 'success' },
    resultSummary: { type: String, trim: true, default: '' },
    rowCount: { type: Number, default: 0, min: 0 },
    fileName: { type: String, trim: true, default: '' },
    mimeType: { type: String, trim: true, default: 'text/csv' },
    fileSize: { type: Number, default: 0, min: 0 },
    fileContent: { type: String, default: '' },
    criteria: { type: Object, default: {} },
    errorMessage: { type: String, trim: true, default: '' },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    generatedByName: { type: String, trim: true, default: 'Super Admin' },
    dateTime: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'report_jobs' }
)

reportJobSchema.index({ dateTime: -1 })
reportJobSchema.index({ reportType: 1, dateTime: -1 })
reportJobSchema.index({ group: 1, dateTime: -1 })

export const ReportJob = mongoose.model('ReportJob', reportJobSchema)
