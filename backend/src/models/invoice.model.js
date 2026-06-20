import mongoose from 'mongoose'

const invoiceSchema = new mongoose.Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    subscription: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription', default: null },
    invoiceNumber: { type: String, required: true, trim: true, unique: true },
    amount: { type: Number, default: 0, min: 0 },
    dueDate: { type: Date, default: null },
    status: { type: String, default: 'pending', enum: ['pending', 'paid', 'overdue', 'cancelled'] },
    couponCode: { type: String, trim: true, default: '' }
  },
  { timestamps: true, collection: 'invoices' }
)

export const Invoice = mongoose.model('Invoice', invoiceSchema)
