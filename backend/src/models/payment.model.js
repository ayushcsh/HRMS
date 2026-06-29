import mongoose from 'mongoose'

const paymentSchema = new mongoose.Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
    amount: { type: Number, default: 0, min: 0 },
    method: { type: String, default: 'card', enum: ['card', 'bank', 'upi', 'cash', 'wallet'] },
    status: { type: String, default: 'completed', enum: ['completed', 'paid', 'success', 'pending', 'failed', 'refunded'] },
    transactionRef: { type: String, trim: true, default: '' },
    transactionDate: { type: Date, default: Date.now },
    refundedAt: { type: Date, default: null }
  },
  { timestamps: true, collection: 'payments' }
)

export const Payment = mongoose.model('Payment', paymentSchema)
