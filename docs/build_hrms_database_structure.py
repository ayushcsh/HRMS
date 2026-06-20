from pathlib import Path
import sys

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
SKILL_SCRIPTS = Path(r"C:\Users\vikas\.codex\plugins\cache\openai-primary-runtime\documents\26.601.10930\skills\documents\scripts")
if str(SKILL_SCRIPTS) not in sys.path:
    sys.path.append(str(SKILL_SCRIPTS))

from table_geometry import apply_table_geometry, exact_column_widths  # noqa: E402

OUT_DIR = ROOT / "docs"
DOCX_PATH = OUT_DIR / "HRMS_Database_Structure.docx"


def set_run_font(run, name="Calibri", size=11, bold=False, color=None, italic=False):
    run.font.name = name
    run._element.rPr.rFonts.set(qn("w:ascii"), name)
    run._element.rPr.rFonts.set(qn("w:hAnsi"), name)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    if color:
        run.font.color.rgb = RGBColor.from_string(color.replace("#", ""))


def set_paragraph_spacing(paragraph, before=0, after=6, line=1.25):
    fmt = paragraph.paragraph_format
    fmt.space_before = Pt(before)
    fmt.space_after = Pt(after)
    fmt.line_spacing = line


def shade_cell(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def set_cell_text(cell, text, bold=False, size=10, color="000000"):
    cell.text = ""
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    set_paragraph_spacing(p, before=0, after=0, line=1.0)
    run = p.add_run(text)
    set_run_font(run, size=size, bold=bold, color=color)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def add_table(document, headers, rows, widths_dxa, header_fill="E8EEF5"):
    table = document.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.LEFT

    hdr = table.rows[0].cells
    for idx, header in enumerate(headers):
        set_cell_text(hdr[idx], header, bold=True, size=9.5, color="1F3A5F")
        shade_cell(hdr[idx], header_fill)

    for row in rows:
        cells = table.add_row().cells
        for idx, value in enumerate(row):
            set_cell_text(cells[idx], value, size=9.3)

    apply_table_geometry(
        table,
        exact_column_widths(widths_dxa, 9360),
        table_width_dxa=9360,
        indent_dxa=120,
        cell_margins_dxa={"top": 80, "bottom": 80, "start": 120, "end": 120},
    )
    return table


def add_bullet(document, text, level=0):
    p = document.add_paragraph(style="List Bullet")
    if level:
        p.style = "List Bullet"
    set_paragraph_spacing(p, before=0, after=3, line=1.15)
    run = p.add_run(text)
    set_run_font(run, size=10.5)


def add_heading(document, text, level=1):
    p = document.add_paragraph()
    if level == 1:
        p.paragraph_format.space_before = Pt(18)
        p.paragraph_format.space_after = Pt(8)
        run = p.add_run(text)
        set_run_font(run, size=16, bold=True, color="2E74B5")
    elif level == 2:
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(6)
        run = p.add_run(text)
        set_run_font(run, size=13, bold=True, color="2E74B5")
    else:
        p.paragraph_format.space_before = Pt(10)
        p.paragraph_format.space_after = Pt(4)
        run = p.add_run(text)
        set_run_font(run, size=12, bold=True, color="1F4D78")
    return p


def add_intro_note(document):
    p = document.add_paragraph()
    set_paragraph_spacing(p, before=0, after=10, line=1.2)
    r1 = p.add_run("Scope: ")
    set_run_font(r1, size=10.5, bold=True, color="1F3A5F")
    r2 = p.add_run(
        "This document maps the current HRMS data model from the backend Mongoose schemas plus the demo/inferred collections that appear in the UI and mock API."
    )
    set_run_font(r2, size=10.5)

    p = document.add_paragraph()
    set_paragraph_spacing(p, before=0, after=10, line=1.2)
    for idx, text in enumerate([
        "Backend model = actual Mongoose model in backend/src/models.",
        "Embedded = subdocument stored inside a parent record.",
        "Inferred = collection suggested by the demo UI / mock API and suitable for a future real backend."
    ]):
        run = p.add_run(("• " if idx == 0 else "\n• ") + text)
        set_run_font(run, size=10.2)


def build_doc():
    doc = Document()
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(1)
    section.bottom_margin = Inches(1)
    section.left_margin = Inches(1)
    section.right_margin = Inches(1)
    section.header_distance = Inches(0.492)
    section.footer_distance = Inches(0.492)

    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Calibri"
    normal._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    normal._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    normal.font.size = Pt(11)
    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.25

    for style_name, size, color, before, after in [
        ("Heading 1", 16, "2E74B5", 18, 8),
        ("Heading 2", 13, "2E74B5", 12, 6),
        ("Heading 3", 12, "1F4D78", 10, 4),
    ]:
        style = styles[style_name]
        style.font.name = "Calibri"
        style._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
        style._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string(color)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)

    title = doc.add_paragraph()
    set_paragraph_spacing(title, before=0, after=4, line=1.0)
    run = title.add_run("HRMS Database Structure")
    set_run_font(run, size=22, bold=True, color="1F3A5F")

    subtitle = doc.add_paragraph()
    set_paragraph_spacing(subtitle, before=0, after=10, line=1.1)
    run = subtitle.add_run("MongoDB / Mongoose schema map for the current codebase")
    set_run_font(run, size=11.5, color="5A6472")

    add_intro_note(doc)

    add_heading(doc, "1. Current Backend Models", 1)
    add_heading(doc, "Identity & Access", 2)
    add_table(
        doc,
        ["Collection", "Source", "Key fields", "Relationships / notes"],
        [
            ("users", "Backend model", "name, email, role, passwordHash, phone, companyId/companyIds, tokenVersion, lastLogin, activityLogs, status", "Root auth account for platform_admin, admin, hr, manager, and employee."),
            ("admins", "Backend model", "userId, name, email, phone, employeeCode, designation, department, companyId/companyIds, status, activityLogs", "1:1 profile to User; supports multi-company assignment."),
            ("passwordResetTokens", "Backend model + TTL", "token, userId, expiresAt", "Password reset token store; expires via TTL index."),
            ("refreshTokens", "Backend model + TTL", "token, userId, expiresAt", "Session refresh token store; expires via TTL index."),
        ],
        [1.25 * 1440, 0.85 * 1440, 2.05 * 1440, 2.35 * 1440],
    )

    add_heading(doc, "Tenant Core", 2)
    add_table(
        doc,
        ["Collection", "Source", "Key fields", "Relationships / notes"],
        [
            ("companies", "Backend model", "companyName, companyCode, industry, email, phone, address, city/state/country, timezone, currency, gst, pan, plan, employeeLimit, storageLimit, status", "Primary tenant record; owns billing, branding, branches, and activity history."),
            ("companies.branches[]", "Embedded", "name, code, address, city, state, country, manager, phone, status, timestamps", "Tenant branch subdocument array."),
            ("companies.storageUsage", "Embedded", "usedStorage, documentsCount, backupSize", "Storage summary shown in admin UI."),
            ("companies.branding", "Embedded", "logoUrl, primaryColor, secondaryColor, customDomain, loginPageBranding", "Company branding and white-label settings."),
            ("companies.domainSetup", "Embedded", "customDomain, verified, sslStatus", "Custom domain and SSL verification state."),
            ("companies.activityLogs[]", "Embedded", "action, description, dateTime, actorName", "Audit trail stored inside company records."),
        ],
        [1.25 * 1440, 0.85 * 1440, 2.0 * 1440, 2.4 * 1440],
    )

    add_heading(doc, "Billing & Commercial", 2)
    add_table(
        doc,
        ["Collection", "Source", "Key fields", "Relationships / notes"],
        [
            ("plans", "Backend model", "type, name, monthlyPrice, yearlyPrice, userLimit, storageLimit, features[], status", "Subscription plan catalog."),
            ("subscriptions", "Backend model", "company, plan, billingCycle, status, autoRenewal, startDate, endDate", "Links a company to a plan."),
            ("invoices", "Backend model", "company, subscription, invoiceNumber, amount, dueDate, status, couponCode", "Billing document for a tenant subscription."),
            ("payments", "Backend model", "company, invoice, amount, method, status, transactionRef, refundedAt", "Payment ledger with refund tracking."),
            ("coupons", "Backend model", "code, discountType, discountValue, active, expiresAt", "Promo codes used against invoices."),
            ("addons", "Backend model", "name, description, priceMonthly, priceYearly, active", "Commercial add-on catalog."),
        ],
        [1.15 * 1440, 0.85 * 1440, 2.05 * 1440, 2.45 * 1440],
    )

    add_heading(doc, "2. Demo / Inferred Operational Collections", 1)
    add_heading(doc, "HR & Workforce", 2)
    add_table(
        doc,
        ["Collection", "Source", "Key fields", "Relationships / notes"],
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
        [1.15 * 1440, 0.85 * 1440, 2.05 * 1440, 2.45 * 1440],
    )

    add_heading(doc, "Support & Communication", 2)
    add_table(
        doc,
        ["Collection", "Source", "Key fields", "Relationships / notes"],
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
        [1.15 * 1440, 0.85 * 1440, 2.05 * 1440, 2.45 * 1440],
    )

    add_heading(doc, "Platform, Security, and Automation", 2)
    add_table(
        doc,
        ["Collection", "Source", "Key fields", "Relationships / notes"],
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
        [1.15 * 1440, 0.85 * 1440, 2.05 * 1440, 2.45 * 1440],
    )

    add_heading(doc, "3. Relationship Map", 1)
    for text in [
        "User is the root identity record; Admin is a 1:1 admin profile tied back to User via userId.",
        "Company is the tenant root; it owns branches, storage usage, branding, domain setup, and company activity logs.",
        "SubscriptionPlan -> Subscription -> Invoice -> Payment is the main billing chain.",
        "PasswordResetToken and RefreshToken both reference User and use TTL expiry.",
        "Inferred operational collections such as employees, attendance, payroll, tickets, and auditLogs should normally reference Company (and where relevant Employee or User).",
    ]:
        add_bullet(doc, text)

    add_heading(doc, "4. Implementation Notes", 1)
    for text in [
        "The backend currently uses MongoDB with Mongoose schemas and timestamps on core records.",
        "Several collections in the UI are demo-seeded or frontend-only today; they are documented here as the target shape for a fuller backend.",
        "If you want this turned into a production-ready model layer, the next step is to normalize the inferred collections into dedicated Mongoose models or SQL tables.",
        "Recommended indexes already visible in code include unique companyCode, unique email, unique plan name, unique invoiceNumber, and TTL indexes on token collections.",
    ]:
        add_bullet(doc, text)

    doc.save(DOCX_PATH)
    return DOCX_PATH


if __name__ == "__main__":
    path = build_doc()
    print(path)
