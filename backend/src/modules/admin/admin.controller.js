import {
  assignCompanies,
  assignRoleToAdmin,
  createAdmin,
  createRole,
  deleteAdmin,
  getAdminActivityLogs,
  getAdminById,
  listAdmins,
  fetchRoles,
  resetAdminPassword,
  updateAdmin,
  updateAdminStatus,
  updateRolePermissions
} from './admin.service.js'

const getActor = (req) => ({
  userId: req.user?.id,
  actorName: req.user?.name || 'Super Admin'
})

export const listAdminsHandler = async (req, res, next) => {
  try {
    const payload = await listAdmins(req.query)
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const getAdminByIdHandler = async (req, res, next) => {
  try {
    const payload = await getAdminById(req.params.id)
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const createAdminHandler = async (req, res, next) => {
  try {
    const payload = await createAdmin(req.body, getActor(req))
    res.status(201).json(payload)
  } catch (error) {
    next(error)
  }
}

export const updateAdminHandler = async (req, res, next) => {
  try {
    const payload = await updateAdmin(req.params.id, req.body, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const deleteAdminHandler = async (req, res, next) => {
  try {
    const payload = await deleteAdmin(req.params.id, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const updateAdminStatusHandler = async (req, res, next) => {
  try {
    const payload = await updateAdminStatus(req.params.id, req.body?.status, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const resetAdminPasswordHandler = async (req, res, next) => {
  try {
    const payload = await resetAdminPassword(req.params.id, req.body?.password, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const assignCompaniesHandler = async (req, res, next) => {
  try {
    const payload = await assignCompanies(req.params.id, req.body?.companyIds || [], getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const assignRoleToAdminHandler = async (req, res, next) => {
  try {
    const payload = await assignRoleToAdmin(req.params.id, req.body?.role, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const fetchRolesHandler = async (_req, res, next) => {
  try {
    res.json(await fetchRoles())
  } catch (error) {
    next(error)
  }
}

export const createRoleHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createRole(req.body))
  } catch (error) {
    next(error)
  }
}

export const updateRolePermissionsHandler = async (req, res, next) => {
  try {
    res.json(await updateRolePermissions(req.params.id, req.body?.permissions || []))
  } catch (error) {
    next(error)
  }
}

export const getAdminActivityLogsHandler = async (_req, res, next) => {
  try {
    const payload = await getAdminActivityLogs()
    res.json(payload)
  } catch (error) {
    next(error)
  }
}
