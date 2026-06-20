import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import {
  createAddonHandler,
  createCompanyCustomPlanHandler,
  createCouponHandler,
  createInvoiceHandler,
  createPaymentHandler,
  createPlanHandler,
  createSubscriptionHandler,
  deleteCompanyCustomPlanHandler,
  deleteAddonHandler,
  deleteCouponHandler,
  deleteInvoiceHandler,
  deletePaymentHandler,
  deletePlanHandler,
  deleteSubscriptionHandler,
  generateInvoiceHandler,
  listCompanyCustomPlansHandler,
  listAddonsHandler,
  listCouponsHandler,
  listInvoicesHandler,
  listPaymentsHandler,
  listPlansHandler,
  listSubscriptionsHandler,
  refundPaymentHandler,
  setAutoRenewalHandler,
  updateCompanyCustomPlanHandler,
  updateAddonHandler,
  updateCouponHandler,
  updateInvoiceHandler,
  updatePaymentHandler,
  updatePlanHandler,
  updateSubscriptionHandler,
  upgradeDowngradeHandler
} from './subscriptionBilling.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['platform_admin']))

router.get('/subscription-plans', listPlansHandler)
router.post('/subscription-plans', createPlanHandler)
router.put('/subscription-plans/:id', updatePlanHandler)
router.delete('/subscription-plans/:id', deletePlanHandler)

router.get('/company-custom-plans', listCompanyCustomPlansHandler)
router.post('/company-custom-plans', createCompanyCustomPlanHandler)
router.put('/company-custom-plans/:id', updateCompanyCustomPlanHandler)
router.delete('/company-custom-plans/:id', deleteCompanyCustomPlanHandler)

router.get('/subscriptions', listSubscriptionsHandler)
router.post('/subscriptions', createSubscriptionHandler)
router.put('/subscriptions/:id', updateSubscriptionHandler)
router.delete('/subscriptions/:id', deleteSubscriptionHandler)
router.patch('/subscriptions/:id/upgrade-downgrade', upgradeDowngradeHandler)
router.patch('/subscriptions/:id/auto-renewal', setAutoRenewalHandler)

router.get('/invoices', listInvoicesHandler)
router.post('/invoices', createInvoiceHandler)
router.post('/invoices/generate', generateInvoiceHandler)
router.put('/invoices/:id', updateInvoiceHandler)
router.delete('/invoices/:id', deleteInvoiceHandler)

router.get('/payments', listPaymentsHandler)
router.post('/payments', createPaymentHandler)
router.put('/payments/:id', updatePaymentHandler)
router.delete('/payments/:id', deletePaymentHandler)
router.patch('/payments/:id/refund', refundPaymentHandler)

router.get('/coupons', listCouponsHandler)
router.post('/coupons', createCouponHandler)
router.put('/coupons/:id', updateCouponHandler)
router.delete('/coupons/:id', deleteCouponHandler)

router.get('/addons', listAddonsHandler)
router.post('/addons', createAddonHandler)
router.put('/addons/:id', updateAddonHandler)
router.delete('/addons/:id', deleteAddonHandler)

export default router
