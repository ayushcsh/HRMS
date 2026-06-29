import {
  getFeatureFlags,
  getRoleModuleAccess,
  getUsageLimits,
  updateFeatureFlags,
  updateRoleModuleAccess,
  updateUsageLimits
} from './featureManagement.service.js'

const getActor = (req) => ({
  userId: req.user?.id || null,
  actorName: req.user?.name || 'Super Admin'
})

export const getFeatureFlagsHandler = async (req, res, next) => {
  try {
    res.json(await getFeatureFlags(req.query.companyId))
  } catch (error) {
    next(error)
  }
}

export const updateFeatureFlagsHandler = async (req, res, next) => {
  try {
    res.json(await updateFeatureFlags(req.body, getActor(req)))
  } catch (error) {
    next(error)
  }
}

export const getRoleModuleAccessHandler = async (req, res, next) => {
  try {
    res.json(await getRoleModuleAccess(req.query))
  } catch (error) {
    next(error)
  }
}

export const updateRoleModuleAccessHandler = async (req, res, next) => {
  try {
    res.json(await updateRoleModuleAccess(req.body, getActor(req)))
  } catch (error) {
    next(error)
  }
}

export const getUsageLimitsHandler = async (req, res, next) => {
  try {
    res.json(await getUsageLimits(req.query.companyId))
  } catch (error) {
    next(error)
  }
}

export const updateUsageLimitsHandler = async (req, res, next) => {
  try {
    res.json(await updateUsageLimits(req.body, getActor(req)))
  } catch (error) {
    next(error)
  }
}
