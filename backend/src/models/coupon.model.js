import mongoose from 'mongoose'

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, uppercase: true, unique: true },
    discountType: { type: String, default: 'percent', enum: ['percent', 'flat'] },
    discountValue: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true },
    expiresAt: { type: Date, default: null }
  },
  { timestamps: true, collection: 'coupons' }
)

export const Coupon = mongoose.model('Coupon', couponSchema)
