import mongoose from 'mongoose'

const permissionSchema = new mongoose.Schema(
  {
    module: { type: String, trim: true, required: true },
    view: { type: Boolean, default: false },
    create: { type: Boolean, default: false },
    edit: { type: Boolean, default: false },
    delete: { type: Boolean, default: false },
    approve: { type: Boolean, default: false },
    export: { type: Boolean, default: false }
  },
  { _id: false }
)

const adminRoleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true, index: true },
    permissions: { type: [permissionSchema], default: [] }
  },
  { timestamps: true, collection: 'admin_roles' }
)

export const AdminRole = mongoose.model('AdminRole', adminRoleSchema)
