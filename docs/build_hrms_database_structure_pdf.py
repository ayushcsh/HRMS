from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = Path(__file__).resolve().parents[1]
OUT_PATH = ROOT / "docs" / "HRMS_Database_Structure.pdf"

SECTION_ROWS = [
    (
        "Identity & Access",
        [
            ("users", "Backend model", "name, email, role, passwordHash, phone, companyId/companyIds, tokenVersion, lastLogin, activityLogs, status", "Root auth account for platform_admin, admin, hr, manager, and employee."),
            ("admins", "Backend model", "userId, name, email, phone, employeeCode, designation, department, companyId/companyIds, status, activityLogs", "1:1 profile to User; supports multi-company assignment."),
            ("passwordResetTokens", "Backend model + TTL", "token, userId, expiresAt", "Password reset token store; expires via TTL index."),
            ("refreshTokens", "Backend model + TTL", "token, userId, expiresAt", "Session refresh token store; expires via TTL index."),
        ],
    ),
    (
        "Tenant Core",
        [
            ("companies", "Backend model", "companyName, companyCode, industry, email, phone, address, city/state/country, timezone, currency, gst, pan, plan, employeeLimit, storageLimit, status", "Primary tenant record; owns billing, branding, branches, and activity history."),
            ("companies.branches[]", "Embedded", "name, code, address, city, state, country, manager, phone, status, timestamps", "Tenant branch subdocument array."),
            ("companies.storageUsage", "Embedded", "usedStorage, documentsCount, backupSize", "Storage summary shown in admin UI."),
            ("companies.branding", "Embedded", "logoUrl, primaryColor, secondaryColor, customDomain, loginPageBranding", "Company branding and white-label settings."),
            ("companies.domainSetup", "Embedded", "customDomain, verified, sslStatus", "Custom domain and SSL verification state."),
            ("companies.activityLogs[]", "Embedded", "action, description, dateTime, actorName", "Audit trail stored inside company records."),
        ],
    ),
    (
        "Billing & Commercial",
        [
            ("plans", "Backend model", "type, name, monthlyPrice, yearlyPrice, userLimit, storageLimit, features[], status", "Subscription plan catalog."),
            ("subscriptions", "Backend model", "company, plan, billingCycle, status, autoRenewal, startDate, endDate", "Links a company to a plan."),
            ("invoices", "Backend model", "company, subscription, invoiceNumber, amount, dueDate, status, couponCode", "Billing document for a tenant subscription."),
            ("payments", "Backend model", "company, invoice, amount, method, status, transactionRef, refundedAt", "Payment ledger with refund tracking."),
            ("coupons", "Backend model", "code, discountType, discountValue, active, expiresAt", "Promo codes used against invoices."),
            ("addons", "Backend model", "name, description, priceMonthly, priceYearly, active", "Commercial add-on catalog."),
        ],
    ),
    (
        "HR & Workforce",
        [
            ("departments", "Inferred", "name, manager", "Company department structure."),
            ("employees", "Inferred", "employeeId, name, role, departmentId, status", "Employee roster used across HR views."),
            ("attendance", "Inferred", "employeeId, date, checkIn, checkOut, status, workingHours", "Daily attendance records."),
            ("leaves", "Inferred", "employeeName, type, status, fromDate, toDate", "Leave requests and approvals."),
            ("documents", "Inferred", "title, employeeId, category, status, verified, fileUrl, createdAt", "Employee document vault."),
            ("payroll", "Inferred", "employeeId, employeeName, month, grossSalary, deductions, tax, netSalary, status", "Monthly pay statements."),
            ("tasks", "Inferred", "title, status, dueDate, priority", "Work items and reminders."),
            ("announcements", "Inferred", "title, message, priority, createdAt", "Company-wide announcements."),
            ("recruitment", "Inferred", "name, stage, status", "Applicant pipeline."),
        ],
    ),
    (
        "Support & Communication",
        [
            ("tickets", "Inferred", "ticketNo, subject, description, status, priority, category, createdAt, messages[]", "Support issue tracker."),
            ("supportAgents", "Inferred", "name", "Assignment pool for tickets."),
            ("supportCategories", "Inferred", "name", "Ticket category lookup."),
            ("managerMessages", "Inferred", "module, action, subject, message, status, createdAt", "Manager-facing notification feed."),
            ("managerNotifications", "Inferred", "title, message, status", "Unread/read notification inbox."),
            ("managerMeetings", "Inferred", "title, date", "Meeting schedule data."),
            ("managerRequests", "Inferred", "title, status", "Approvals and requests queue."),
            ("globalUsers", "Inferred", "name, email, status", "Cross-tenant user list in demo data."),
            ("superAdmins", "Inferred", "name, email, status", "Platform owner / super-admin identity seed."),
        ],
    ),
    (
        "Platform, Security, and Automation",
        [
            ("auditLogs", "Inferred", "category, action, actorName, createdAt", "Global audit trail and security log feed."),
            ("systemSettings", "Inferred", "key, value", "General platform configuration."),
            ("featureFlags", "Inferred", "key, enabled", "Module / feature control switchboard."),
            ("dashboardWidgets", "Inferred", "section, title, value", "Summary widget data for dashboards."),
            ("aiSettings", "Inferred", "key, value", "AI center configuration."),
            ("automationRules", "Inferred", "name, enabled", "Workflow automation rules."),
            ("backupLogs", "Inferred", "type, status, createdAt", "Backup execution history."),
            ("integrations", "Inferred", "name, status", "Integration catalog; current UI keeps Zoom and related connectors."),
            ("platformOverview", "Inferred", "metric, value", "Platform health / overview metrics."),
            ("roles", "Inferred", "name, permissions[]", "Role seed list used by admin-facing views."),
        ],
    ),
]


def header_footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor("#D9E2F2"))
    canvas.setLineWidth(0.6)
    canvas.line(doc.leftMargin, doc.height + doc.topMargin - 8, doc.pagesize[0] - doc.rightMargin, doc.height + doc.topMargin - 8)
    canvas.setFont("Helvetica", 8.5)
    canvas.setFillColor(colors.HexColor("#6B7280"))
    canvas.drawString(doc.leftMargin, 24, "HRMS Database Structure")
    canvas.drawRightString(doc.pagesize[0] - doc.rightMargin, 24, f"Page {canvas.getPageNumber()}")
    canvas.restoreState()


def p(text, style):
    return Paragraph(text, style)


def build_pdf():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="TitleHRMS",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=22,
        leading=26,
        textColor=colors.HexColor("#1F3A5F"),
        alignment=TA_LEFT,
        spaceAfter=6,
        spaceBefore=0,
    ))
    styles.add(ParagraphStyle(
        name="SubHRMS",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=11.5,
        leading=14,
        textColor=colors.HexColor("#5A6472"),
        spaceAfter=10,
    ))
    styles.add(ParagraphStyle(
        name="BodyHRMS",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=10.2,
        leading=12.2,
        textColor=colors.black,
        spaceAfter=4,
    ))
    styles.add(ParagraphStyle(
        name="SectionHRMS",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=15.5,
        leading=18,
        textColor=colors.HexColor("#2E74B5"),
        spaceBefore=12,
        spaceAfter=6,
    ))
    styles.add(ParagraphStyle(
        name="SubsectionHRMS",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12.5,
        leading=15,
        textColor=colors.HexColor("#1F4D78"),
        spaceBefore=10,
        spaceAfter=4,
    ))
    styles.add(ParagraphStyle(
        name="TableCell",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=8.6,
        leading=10.2,
        textColor=colors.black,
    ))
    styles.add(ParagraphStyle(
        name="TableHeader",
        parent=styles["BodyText"],
        fontName="Helvetica-Bold",
        fontSize=8.8,
        leading=10.4,
        textColor=colors.HexColor("#1F3A5F"),
        alignment=TA_CENTER,
    ))

    doc = SimpleDocTemplate(
        str(OUT_PATH),
        pagesize=letter,
        leftMargin=1 * inch,
        rightMargin=1 * inch,
        topMargin=1 * inch,
        bottomMargin=1 * inch,
        title="HRMS Database Structure",
        author="Codex",
        subject="HRMS database structure and schema reference",
    )

    story = []
    story.append(p("HRMS Database Structure", styles["TitleHRMS"]))
    story.append(p("MongoDB / Mongoose schema map for the current codebase", styles["SubHRMS"]))
    story.append(p(
        "<b>Scope:</b> This document maps the current backend Mongoose schemas plus the demo/inferred collections visible in the UI and mock API.",
        styles["BodyHRMS"],
    ))
    story.append(p(
        "<b>Legend:</b> Backend model = actual Mongoose model. Embedded = subdocument stored inside a parent record. Inferred = collection suggested by demo data/UI and suitable for a future backend.",
        styles["BodyHRMS"],
    ))
    story.append(Spacer(1, 0.12 * inch))

    for idx, (section_title, rows) in enumerate(SECTION_ROWS):
        if idx > 0:
            story.append(PageBreak())
        story.append(p(section_title, styles["SectionHRMS"]))
        if section_title == "Identity & Access":
            story.append(p("Authentication roots, admin profiles, and token storage.", styles["BodyHRMS"]))
        elif section_title == "Tenant Core":
            story.append(p("Tenant identity, branch structure, branding, and company-level audit state.", styles["BodyHRMS"]))
        elif section_title == "Billing & Commercial":
            story.append(p("Plan catalog, subscriptions, invoices, payments, coupons, and add-ons.", styles["BodyHRMS"]))
        elif section_title == "HR & Workforce":
            story.append(p("Operational records inferred from the current HR / manager / employee screens.", styles["BodyHRMS"]))
        elif section_title == "Support & Communication":
            story.append(p("Support queues, manager notifications, meetings, and request workflows.", styles["BodyHRMS"]))
        else:
            story.append(p("Platform settings, audit, integrations, automation, and dashboard metadata.", styles["BodyHRMS"]))

        table_data = [[p("Collection", styles["TableHeader"]), p("Source", styles["TableHeader"]), p("Key fields", styles["TableHeader"]), p("Relationships / notes", styles["TableHeader"])]]
        for collection, source, fields, notes in rows:
            table_data.append([
                p(collection, styles["TableCell"]),
                p(source, styles["TableCell"]),
                p(fields, styles["TableCell"]),
                p(notes, styles["TableCell"]),
            ])

        table = Table(table_data, colWidths=[1.2 * inch, 0.85 * inch, 2.05 * inch, 2.4 * inch], repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E8EEF5")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#1F3A5F")),
            ("ALIGN", (0, 0), (-1, 0), "CENTER"),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, 0), 8.8),
            ("LEADING", (0, 0), (-1, -1), 10.2),
            ("GRID", (0, 0), (-1, -1), 0.6, colors.HexColor("#B8C5D6")),
            ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#B8C5D6")),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(table)
        story.append(Spacer(1, 0.15 * inch))

    story.append(PageBreak())
    story.append(p("Relationship Map", styles["SectionHRMS"]))
    for line in [
        "User is the root identity record; Admin is a 1:1 profile tied back to User via userId.",
        "Company is the tenant root; it owns branches, storage usage, branding, domain setup, and company activity logs.",
        "SubscriptionPlan -> Subscription -> Invoice -> Payment is the main billing chain.",
        "PasswordResetToken and RefreshToken both reference User and use TTL expiry.",
        "Inferred operational collections such as employees, attendance, payroll, tickets, and auditLogs should normally reference Company and, where relevant, Employee or User.",
    ]:
        story.append(p(f"• {line}", styles["BodyHRMS"]))

    story.append(Spacer(1, 0.1 * inch))
    story.append(p("Implementation Notes", styles["SectionHRMS"]))
    for line in [
        "The backend currently uses MongoDB with Mongoose schemas and timestamps on core records.",
        "Several collections in the UI are demo-seeded or frontend-only today; they are documented here as the target shape for a fuller backend.",
        "If you want this turned into a production-ready model layer, the next step is to normalize the inferred collections into dedicated Mongoose models or SQL tables.",
        "Recommended indexes visible in code include unique companyCode, unique email, unique plan name, unique invoiceNumber, and TTL indexes on token collections.",
    ]:
        story.append(p(f"• {line}", styles["BodyHRMS"]))

    doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)


if __name__ == "__main__":
    build_pdf()
    print(OUT_PATH)
