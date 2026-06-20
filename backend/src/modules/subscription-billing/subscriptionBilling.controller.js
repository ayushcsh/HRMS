import {
  createAddon,
  createCompanyCustomPlan,
  createCoupon,
  createInvoice,
  createPayment,
  createPlan,
  createSubscription,
  deleteCompanyCustomPlan,
  deleteAddon,
  deleteCoupon,
  deleteInvoice,
  deletePayment,
  deletePlan,
  deleteSubscription,
  generateInvoice,
  listCompanyCustomPlans,
  listAddons,
  listCoupons,
  listInvoices,
  listPayments,
  listPlans,
  listSubscriptions,
  refundPayment,
  setAutoRenewal,
  updateCompanyCustomPlan,
  updateAddon,
  updateCoupon,
  updateInvoice,
  updatePayment,
  updatePlan,
  updateSubscription,
  upgradeDowngrade
} from './subscriptionBilling.service.js'

export const listPlansHandler = async (req, res, next) => { try { res.json(await listPlans(req.query)) } catch (error) { next(error) } }
export const createPlanHandler = async (req, res, next) => { try { res.status(201).json(await createPlan(req.body)) } catch (error) { next(error) } }
export const updatePlanHandler = async (req, res, next) => { try { res.json(await updatePlan(req.params.id, req.body)) } catch (error) { next(error) } }
export const deletePlanHandler = async (req, res, next) => { try { res.json(await deletePlan(req.params.id)) } catch (error) { next(error) } }
export const listCompanyCustomPlansHandler = async (req, res, next) => { try { res.json(await listCompanyCustomPlans(req.query)) } catch (error) { next(error) } }
export const createCompanyCustomPlanHandler = async (req, res, next) => { try { res.status(201).json(await createCompanyCustomPlan(req.body)) } catch (error) { next(error) } }
export const updateCompanyCustomPlanHandler = async (req, res, next) => { try { res.json(await updateCompanyCustomPlan(req.params.id, req.body)) } catch (error) { next(error) } }
export const deleteCompanyCustomPlanHandler = async (req, res, next) => { try { res.json(await deleteCompanyCustomPlan(req.params.id)) } catch (error) { next(error) } }

export const listSubscriptionsHandler = async (req, res, next) => { try { res.json(await listSubscriptions(req.query)) } catch (error) { next(error) } }
export const createSubscriptionHandler = async (req, res, next) => { try { res.status(201).json(await createSubscription(req.body)) } catch (error) { next(error) } }
export const updateSubscriptionHandler = async (req, res, next) => { try { res.json(await updateSubscription(req.params.id, req.body)) } catch (error) { next(error) } }
export const deleteSubscriptionHandler = async (req, res, next) => { try { res.json(await deleteSubscription(req.params.id)) } catch (error) { next(error) } }
export const upgradeDowngradeHandler = async (req, res, next) => { try { res.json(await upgradeDowngrade(req.params.id, req.body)) } catch (error) { next(error) } }
export const setAutoRenewalHandler = async (req, res, next) => { try { res.json(await setAutoRenewal(req.params.id, req.body?.autoRenewal)) } catch (error) { next(error) } }

export const listInvoicesHandler = async (req, res, next) => { try { res.json(await listInvoices(req.query)) } catch (error) { next(error) } }
export const createInvoiceHandler = async (req, res, next) => { try { res.status(201).json(await createInvoice(req.body)) } catch (error) { next(error) } }
export const generateInvoiceHandler = async (req, res, next) => { try { res.status(201).json(await generateInvoice(req.body)) } catch (error) { next(error) } }
export const updateInvoiceHandler = async (req, res, next) => { try { res.json(await updateInvoice(req.params.id, req.body)) } catch (error) { next(error) } }
export const deleteInvoiceHandler = async (req, res, next) => { try { res.json(await deleteInvoice(req.params.id)) } catch (error) { next(error) } }

export const listPaymentsHandler = async (req, res, next) => { try { res.json(await listPayments(req.query)) } catch (error) { next(error) } }
export const createPaymentHandler = async (req, res, next) => { try { res.status(201).json(await createPayment(req.body)) } catch (error) { next(error) } }
export const updatePaymentHandler = async (req, res, next) => { try { res.json(await updatePayment(req.params.id, req.body)) } catch (error) { next(error) } }
export const deletePaymentHandler = async (req, res, next) => { try { res.json(await deletePayment(req.params.id)) } catch (error) { next(error) } }
export const refundPaymentHandler = async (req, res, next) => { try { res.json(await refundPayment(req.params.id)) } catch (error) { next(error) } }

export const listCouponsHandler = async (req, res, next) => { try { res.json(await listCoupons(req.query)) } catch (error) { next(error) } }
export const createCouponHandler = async (req, res, next) => { try { res.status(201).json(await createCoupon(req.body)) } catch (error) { next(error) } }
export const updateCouponHandler = async (req, res, next) => { try { res.json(await updateCoupon(req.params.id, req.body)) } catch (error) { next(error) } }
export const deleteCouponHandler = async (req, res, next) => { try { res.json(await deleteCoupon(req.params.id)) } catch (error) { next(error) } }

export const listAddonsHandler = async (req, res, next) => { try { res.json(await listAddons(req.query)) } catch (error) { next(error) } }
export const createAddonHandler = async (req, res, next) => { try { res.status(201).json(await createAddon(req.body)) } catch (error) { next(error) } }
export const updateAddonHandler = async (req, res, next) => { try { res.json(await updateAddon(req.params.id, req.body)) } catch (error) { next(error) } }
export const deleteAddonHandler = async (req, res, next) => { try { res.json(await deleteAddon(req.params.id)) } catch (error) { next(error) } }
