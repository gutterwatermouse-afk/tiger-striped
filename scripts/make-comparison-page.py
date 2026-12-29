#!/usr/bin/env python3
"""Builds the unbiased Tiger Striped comparison page.

Output: files/comparison/index.html (self-contained; no external scripts or fonts).
All competitor facts come from official public pages checked on December 20, 2026.
Tiger Striped facts come from direct inspection of this project's source and demo.
"""
import html
import json
import os

OUT = os.path.abspath("files/comparison/index.html")
os.makedirs(os.path.dirname(OUT), exist_ok=True)
esc = html.escape

COMPANIES = [
    {"id": "Tiger", "name": "Tiger Striped", "short": "Tiger Striped", "type": "This app build",
     "color": "#c96a2b", "note": "Inspected directly in this project (source code, demo gallery, payroll rules, accounting posting)."},
    {"id": "Buildertrend", "name": "Buildertrend", "short": "Buildertrend", "type": "Construction management",
     "color": "#4c78a8", "note": "Residential builder / remodeler platform; public pages checked Dec 20, 2026."},
    {"id": "AccuLynx", "name": "AccuLynx", "short": "AccuLynx", "type": "Roofing software",
     "color": "#e08b2f", "note": "Roofing contractor platform; public pages checked Dec 20, 2026."},
    {"id": "Jobber", "name": "Jobber", "short": "Jobber", "type": "Field service software",
     "color": "#5b9a52", "note": "Home and field service platform; public pages checked Dec 20, 2026."},
    {"id": "Housecall", "name": "Housecall Pro", "short": "Housecall Pro", "type": "Field service software",
     "color": "#9a6aa0", "note": "Home service platform; public pages checked Dec 20, 2026."},
    {"id": "Procore", "name": "Procore", "short": "Procore", "type": "Commercial construction",
     "color": "#c8514e", "note": "Commercial construction platform; public pages checked Dec 20, 2026."},
    {"id": "Roofr", "name": "Roofr", "short": "Roofr", "type": "Roofing software",
     "color": "#3f9a97", "note": "Roofing sales and estimating software; public pages checked Dec 20, 2026."},
]

FEATURES = [
    {"id": "quote_request", "name": "Public quote-request / lead form",
     "detail": "A public web form (or website embed) that lets a homeowner ask for work or book a quote without calling."},
    {"id": "roofing_measure", "name": "Roofing estimating, takeoff & roof measurement",
     "detail": "Built-in estimating/takeoff for roofing, including aerial or photo/satellite roof measurement."},
    {"id": "sub_bidding", "name": "Subcontractor bidding / auction marketplace",
     "detail": "Work is posted so multiple subcontractors can compete with bids, or an auction-style award exists."},
    {"id": "partner_portal", "name": "Dedicated subcontractor / partner portal",
     "detail": "A separate login for subcontractors or partners to see work, bids, jobs, documents and messages."},
    {"id": "crew_checkin", "name": "Crew mobile check-in & safety sign-off",
     "detail": "Field crews use a phone to check in on site (GPS, QR or similar) and sign safety/checklist papers."},
    {"id": "customer_portal", "name": "Customer self-service portal",
     "detail": "Homeowners can see quotes, sign contracts, follow progress, view documents, pay or message in one portal."},
    {"id": "escrow", "name": "Built-in escrow / trust-fund management",
     "detail": "Customer money is held in a job escrow/trust ledger and released by rule (for materials, completion, refund)."},
    {"id": "invoice_pdf", "name": "Invoicing & receipts with PDF",
     "detail": "The app creates invoices and payment receipts and can save or share them as PDF files."},
    {"id": "bookkeeping", "name": "Built-in double-entry accounting / bookkeeping",
     "detail": "A real general ledger with journal entries, profit and loss, balance sheet and job costs inside the product."},
    {"id": "payroll_ca", "name": "Canadian payroll: CPP/EI/tax, T4 & remittance",
     "detail": "Calculates Canadian payroll deductions (CPP, EI, federal/provincial tax) and produces T4 and PD7A remittance papers."},
    {"id": "multi_trade", "name": "Multi-trade coverage",
     "detail": "Covers roofing plus many other construction or home-service trades in one product."},
    {"id": "scheduling", "name": "Scheduling / dispatch / job calendar",
     "detail": "A job calendar with dispatch, crew scheduling, route planning or drag-and-drop booking."},
    {"id": "job_chat", "name": "Job-linked messaging / chat",
     "detail": "Messages or chat threads connected to a specific job, customer or crew."},
    {"id": "integrations", "name": "Third-party integrations / open API",
     "detail": "Connectors such as QuickBooks, Xero, Zapier or a public API/app marketplace for other systems."},
    {"id": "native_apps", "name": "Native iOS / Android mobile apps",
     "detail": "Separate downloadable apps in the Apple App Store and Google Play (not only a mobile website or PWA)."},
    {"id": "insurance", "name": "Insurance-claim / insurance-job workflow",
     "detail": "Tracks a property insurance claim on the job: payer/claim/adjuster fields, supplements, Xactimate/ESX or restoration steps."},
]

# Theme grouping used for the side-by-side chart.
THEMES = [
    {"id": "win", "name": "Win the job & deliver it", "features": ["quote_request", "roofing_measure", "sub_bidding", "partner_portal", "customer_portal", "invoice_pdf", "job_chat"]},
    {"id": "money", "name": "Money, risk & compliance", "features": ["escrow", "bookkeeping", "payroll_ca", "insurance"]},
    {"id": "field", "name": "Field operations", "features": ["crew_checkin", "scheduling"]},
    {"id": "platform", "name": "Platform & ecosystem", "features": ["multi_trade", "integrations", "native_apps"]},
]

# ratings[company][feature] = [rating, evidence note]
# rating: yes | partial | no | notfound
R = {}

R["Tiger"] = {
    "quote_request": ["yes", "Built-in public quote request form: customer picks one or more of 16 trades, gets a confirmation, and the request lands in the office quote inbox."],
    "roofing_measure": ["yes", "Estimator with takeoff, satellite/building-outline measurement from the address, and roof-from-photo measurement. Satellite lookup needs an internet connection; pitch is confirmed by the office."],
    "sub_bidding": ["yes", "Partners bid on posted jobs in a sealed-bid auction with a bid fee; the office awards the lowest compliant bid."],
    "partner_portal": ["yes", "Separate partner login: auction portal, open jobs, bidding, work orders, jobs in progress, partner money, receipts, crew, safety, agreements and support."],
    "crew_checkin": ["yes", "Installable mobile web app (PWA): QR check-in stamps arrival time, daily safety plan is signed by foreman and crew before work starts."],
    "customer_portal": ["yes", "Customer portal shows estimates, electronic quote and contract signatures, progress updates, documents, disputes, job chat and auctions."],
    "escrow": ["yes", "Escrow register and ledger: customer funds held as an escrow liability, exact material cost released after supplier payment, completion payment and refund tracked."],
    "invoice_pdf": ["yes", "App generates customer invoice PDFs and customer receipt PDFs (escrow funded and escrow closed) and files them on the job."],
    "bookkeeping": ["yes", "Double-entry ledger posts every job money event: journal entries, chart of accounts, P&L, balance sheet, job costing, GST, month-end close and exports."],
    "payroll_ca": ["yes", "Payroll calculates 2026 CPP/CPP2/EI and federal/Alberta tax and produces T4 slips and PD7A remittance papers. Caveat: other TD1 amounts are not applied yet and direct CRA e-filing was not verified."],
    "multi_trade": ["yes", "16 trades in one system, including roofing, siding, masonry, solar, HVAC, electrical, plumbing, steamfitting, carpentry, drywall, welding, windows, eavestrough, painting, insulation and concrete."],
    "scheduling": ["partial", "Job dates, crew assignment, job map, on-site status and check-in exist. A drag-and-drop scheduling/dispatch calendar was not found in the app."],
    "job_chat": ["yes", "Job chat for customer, partner and crew plus office Messenger threads tied to jobs."],
    "integrations": ["partial", "Stripe/PayPal payments, SMTP/Resend email, SMS and mapping/geocoding integrations exist. No QuickBooks/Xero/Zapier connector or public open API was found."],
    "native_apps": ["no", "Installable PWA only (home-screen app via browser). No separate iOS or Android store app exists in this project."],
    "insurance": ["partial", "Office can set the insurance company as payer, keep claim number and adjuster, and send notes to customer and insurer together. No Xactimate/ESX export, adjuster portal or supplement tracking found."],
}

R["Jobber"] = {
    "quote_request": ["yes", "Custom online request, assessment-booking and job-booking forms; submissions become Requests."],
    "roofing_measure": ["partial", "Native quoting/estimating including roofing proposals. Aerial measurement only through an EagleView marketplace integration; no built-in roof takeoff found."],
    "sub_bidding": ["notfound", "No official subcontractor bid or auction marketplace documentation found."],
    "partner_portal": ["notfound", "No dedicated external subcontractor portal found. Client Hub is for customers."],
    "crew_checkin": ["partial", "Native app has GPS waypoints, geofenced timers and checklists with signatures (safety checklists are a listed use). No QR-code check-in or dedicated safety sign-off found; GPS and checklists are plan-dependent."],
    "customer_portal": ["partial", "Client Hub lets customers request work, approve/request changes to quotes, see appointment details, pay invoices and download receipts. Contracts, documents and project progress are not documented in help pages."],
    "escrow": ["notfound", "No escrow or trust-fund ledger documentation found."],
    "invoice_pdf": ["yes", "Invoices can be printed/saved as PDF; Client Hub lets clients download quotes, invoices and receipts as PDF; payment receipts are emailed."],
    "bookkeeping": ["partial", "Jobber Bookkeeping is a US-only add-on delivered with a third-party bookkeeping provider. Public docs do not establish a native double-entry general ledger."],
    "payroll_ca": ["partial", "Jobber does not run payroll. Approved timesheets sync to QuickBooks Online or Xero; no Canadian source-deduction or CRA filing capability documented."],
    "multi_trade": ["yes", "50+ home and commercial service industries, including roofing, construction, renovation and general contracting. Not an enterprise construction ERP."],
    "scheduling": ["yes", "Job and crew scheduling, drag-and-drop calendar, routing, live vehicle GPS and team notifications."],
    "job_chat": ["partial", "Two-way client SMS is available on Grow and Plus. Conversations are grouped by client; no per-job internal chat thread found."],
    "integrations": ["partial", "App Marketplace, public GraphQL API, QuickBooks Online, Xero and Zapier. QuickBooks Online requires Connect plan or higher."],
    "native_apps": ["yes", "Native iOS and Android apps in the App Store and Google Play."],
    "insurance": ["notfound", "No dedicated property-insurance claim workflow found; marketing mentions organising storm-damage documents, which is document storage."],
}

R["Housecall"] = {
    "quote_request": ["yes", "Customisable Lead Form embedded on a website creates a Lead in the pipeline; 24/7 Online Booking is also available."],
    "roofing_measure": ["partial", "Native estimates from price book, templates, photos and e-signature. No aerial roof measurement or takeoff found; measurement-based pricing is limited to a Sherwin-Williams partner programme."],
    "sub_bidding": ["notfound", "No subcontractor bidding or auction marketplace found. Partner Jobs API is lead/work-order distribution."],
    "partner_portal": ["notfound", "No dedicated external subcontractor portal documented."],
    "crew_checkin": ["partial", "Native app has employee GPS tracking, clock in/out and checklists with required Pass/Flag/Fail fields and photos, including safety templates. No QR check-in or dedicated safety sign-off found; GPS is plan-dependent."],
    "customer_portal": ["partial", "Customer Portal supports booking, rescheduling, appointment history, estimate approval, invoices/payments and messages. Contracts, project documents and progress tracking are not documented there."],
    "escrow": ["notfound", "No escrow or trust-fund management found."],
    "invoice_pdf": ["yes", "Invoices include payment history and can be printed or saved as PDF; customers receive payment receipts."],
    "bookkeeping": ["partial", "HCP Accounting is a managed bookkeeping add-on synced to Housecall Pro; public docs do not describe a native double-entry general ledger."],
    "payroll_ca": ["partial", "HCP Payroll is built in/add-on for US federal/state/local payroll taxes, W-2 and 1099. No Canadian source deductions or CRA filings found."],
    "multi_trade": ["yes", "50+ industries including roofing, HVAC, plumbing, electrical, general contractor and remodeling. Home-service focused, not large construction ERP."],
    "scheduling": ["yes", "Drag-and-drop calendar, dispatch, recurring jobs and online booking; route optimisation is a MAX feature."],
    "job_chat": ["yes", "Inbox has Customers and Employees channels, internal notes, and job notifications route to the assigned field tech."],
    "integrations": ["partial", "QuickBooks Online/Desktop, Zapier and open API exist. API is documented as a MAX-plan feature and QuickBooks Online onboarding needs Essentials or MAX."],
    "native_apps": ["yes", "Native iOS and Android apps with offline mode."],
    "insurance": ["notfound", "No property-insurance claim workflow found. Its Insurance feature is the contractor's own business insurance."],
}

R["Roofr"] = {
    "quote_request": ["yes", "Instant Estimator lets homeowners get a priced estimate and sends their details to the roofer as a lead."],
    "roofing_measure": ["partial", "Proposals use measurement data for material and labour calculations; measurement reports are ordered through Roofr, not documented as an in-house aerial imagery engine. Full takeoff not found."],
    "sub_bidding": ["no", "Public material documents assigning crews and sending work orders, not competitive subcontractor bidding or an auction marketplace."],
    "partner_portal": ["no", "No dedicated subcontractor portal or crew app found; crews receive work orders by SMS/email."],
    "crew_checkin": ["no", "Mobile browser access and crew work-order approval exist; no crew app with GPS/QR check-in or safety sign-off found."],
    "customer_portal": ["partial", "Customers receive proposals and can view/download invoices; a unified portal for project status and documents was not documented."],
    "escrow": ["notfound", "No escrow or trust-fund feature found; payments are invoice payments."],
    "invoice_pdf": ["partial", "Invoices can be downloaded as PDFs. Downloadable payment receipt PDFs were not documented."],
    "bookkeeping": ["partial", "QuickBooks Online integration/export is documented; no native double-entry books."],
    "payroll_ca": ["notfound", "No payroll or Canadian tax-filing capability found."],
    "multi_trade": ["partial", "Roofing-focused; crew records and work orders can cover adjacent trades, but not documented as a broad multi-trade platform."],
    "scheduling": ["yes", "Calendar and job events are listed; plan details may vary."],
    "job_chat": ["partial", "SMS is available from job cards and is plan-dependent; a full chat product was not established."],
    "integrations": ["partial", "Zapier, CompanyCam, supplier integrations and QuickBooks Online are listed; no public open API documentation found."],
    "native_apps": ["no", "Roofr runs as a mobile-optimised browser/PWA and states it is not a separate App Store or Google Play app."],
    "insurance": ["partial", "Supports insurance job workflows and ESX reports for Xactimate estimates; ESX is an optional added report, not a full claims/supplement suite."],
}

R["AccuLynx"] = {
    "quote_request": ["partial", "Embedded web forms are listed for the Elite plan, not Pro."],
    "roofing_measure": ["yes", "Estimating is built in; aerial measurements are ordered through connected providers such as EagleView, Hover and RoofSnap."],
    "sub_bidding": ["no", "Documents labour assignment and crew scheduling, not a competitive bid/auction marketplace."],
    "partner_portal": ["yes", "Crew App gives crews/subcontractors job assignments, work orders, documents, messages and checklists."],
    "crew_checkin": ["partial", "Crew App listing documents check-in/out and checklists; GPS/QR-based check-in and safety-specific sign-off were not verified."],
    "customer_portal": ["yes", "Customer Portal shows job status, appointments, documents, billing, payments, financing and messages. Listed as an add-on."],
    "escrow": ["notfound", "No escrow or trust-fund feature found; AccuPay is payment processing."],
    "invoice_pdf": ["partial", "Invoices can be emailed as PDFs; generated PDF payment receipts were not documented as standard."],
    "bookkeeping": ["partial", "Job costing plus QuickBooks/Sage Intacct integrations sync accounting data; not built-in double-entry books."],
    "payroll_ca": ["notfound", "No payroll or Canadian source-deduction capability found."],
    "multi_trade": ["partial", "Estimates can include additional trades, but AccuLynx is presented and packaged as roofing software."],
    "scheduling": ["partial", "Production scheduling/calendar is listed for Elite, not Pro."],
    "job_chat": ["yes", "Job messaging and communications history are listed; SMS/text messaging is an add-on."],
    "integrations": ["partial", "Broad integrations and an API are documented, but API keys and select connections require the AppConnections add-on."],
    "native_apps": ["yes", "Separate Field and Crew apps; Field App is listed on iOS and Android."],
    "insurance": ["yes", "Insurance estimates, supplement tracking and restoration workflows are documented; some related features are plan-dependent."],
}

R["Buildertrend"] = {
    "quote_request": ["yes", "Website lead contact form automatically creates a Lead Opportunity; not an instant-priced quote engine."],
    "roofing_measure": ["partial", "Blueprint takeoff and estimates with roofer use cases; no native aerial roof measurement. Takeoff packaging varies by source/add-on."],
    "sub_bidding": ["partial", "Bid packages, RFQs and bid comparison exist; no public auction/reverse-auction marketplace found."],
    "partner_portal": ["yes", "Free Sub Portal login lets subs, trades and vendors see schedules, files, bids and job communications."],
    "crew_checkin": ["partial", "Geofenced GPS time clock, mobile app, QR codes for files/plans, e-signatures and checklists. Native QR check-in and dedicated safety sign-off were not found."],
    "customer_portal": ["yes", "Client Portal shows schedule/progress, documents, selections, invoices, payments, messages and contract signing."],
    "escrow": ["notfound", "Deposits, online payments and Bill Pay exist; no escrow/trust-fund ledger found."],
    "invoice_pdf": ["yes", "Invoices, progress invoices, print/PDF output and payment records exist; separate receipt-specific PDF not verified."],
    "bookkeeping": ["no", "Accounting is external via QuickBooks, Xero or Sage Intacct; official FAQ says it does not exactly replace QuickBooks."],
    "payroll_ca": ["no", "Time clock syncs to Gusto/QuickBooks payroll; no native payroll or Canadian CRA filing found."],
    "multi_trade": ["yes", "Roofers, specialty trades, home builders and commercial GCs."],
    "scheduling": ["yes", "Gantt/calendar scheduling, dependencies and Google/Outlook sync; no dedicated dispatch module found."],
    "job_chat": ["yes", "Job-tied Messages, Chat, Comments and RFIs."],
    "integrations": ["yes", "QuickBooks, Xero, Sage Intacct, Gusto, HubSpot and others; open API is early-access/limited."],
    "native_apps": ["yes", "Native iOS and Android apps."],
    "insurance": ["partial", "US-only Builder's Risk insurance add-on with policy/claims management; no insurance-restoration job workflow found."],
}

R["Procore"] = {
    "quote_request": ["notfound", "No public customer lead-capture/quote-request form found in reviewed product pages."],
    "roofing_measure": ["partial", "Takeoff/estimating with automated area takeoff usable for roofing; no native aerial roof measurement found."],
    "sub_bidding": ["partial", "Bid Management, bid leveling, partner network and prequalification; no auction marketplace found."],
    "partner_portal": ["partial", "Subs/payees use invited Procore accounts or Procore Pay payee access; no free standalone sub portal found."],
    "crew_checkin": ["partial", "Mobile app with GPS-stamped photos, timecards, Forms/Inspections e-sign. No native QR check-in; QR check-in exists via marketplace add-ons."],
    "customer_portal": ["notfound", "No native customer portal found; owner/client typically must be an invited Procore user."],
    "escrow": ["notfound", "Procore Pay has funding/deposit accounts and an FBO disbursement account (US only); not trust-fund accounting."],
    "invoice_pdf": ["yes", "Invoice Management with custom PDF builder and payment records."],
    "bookkeeping": ["no", "ERP/accounting integrations only; no native general ledger/double-entry accounting found."],
    "payroll_ca": ["no", "Timecards export to payroll/ADP/Sage; no native payroll or Canadian CRA filing found."],
    "multi_trade": ["yes", "Owners, general contractors and specialty contractors across trades."],
    "scheduling": ["yes", "Project scheduling, P6/MS Project import, lookaheads and calendar; no dedicated dispatch module found."],
    "job_chat": ["yes", "Conversations for projects and supported items; item-level chat is limited to supported tools."],
    "integrations": ["yes", "QuickBooks, Xero, Zapier, 500+ marketplace and open Procore API."],
    "native_apps": ["yes", "Native iOS and Android apps; active subscription required and features vary by plan."],
    "insurance": ["notfound", "COI/insurance compliance and risk tools exist; no insurance-claim/restoration job workflow found."],
}

SOURCES = {
    "Tiger": [
        ("This project: source code (src/js/views, accounting.js, payroll rules) and the demo gallery built from the running app", ""),
        ("Quote request, partner auction, escrow, invoicing, double-entry books, Canadian payroll, customer/partner/crew portals and 16 trade pages were inspected directly", ""),
    ],
    "Jobber": [
        ("Online booking / requests", "https://help.getjobber.com/en/articles/online-booking/"),
        ("Request basics", "https://help.getjobber.com/en/articles/request-basics"),
        ("Roofing software", "https://www.getjobber.com/industries/roofing-software/"),
        ("Scheduling", "https://www.getjobber.com/features/scheduling/"),
        ("Client Hub help", "https://help.getjobber.com/en/articles/what-do-your-clients-see-in-client-hub/"),
        ("GPS waypoints", "https://help.getjobber.com/en/articles/gps-waypoint-tracking/"),
        ("Checklists", "https://help.getjobber.com/en/articles/checklists"),
        ("Bookkeeping add-on", "https://help.getjobber.com/en/articles/jobber-bookkeeping"),
        ("QuickBooks sync", "https://www.getjobber.com/features/quickbooks-sync"),
        ("Developer API", "https://developer.getjobber.com/docs"),
        ("iOS app", "https://apps.apple.com/us/app/jobber-field-service-software/id1014146758"),
    ],
    "Housecall": [
        ("Lead Form", "https://help.housecallpro.com/en/articles/10028154-lead-form"),
        ("Roofing software", "https://www.housecallpro.com/industries/roofing-software"),
        ("Customer Portal", "https://www.housecallpro.com/features/customer-portal/"),
        ("Employee GPS", "https://help.housecallpro.com/en/articles/2810583-employee-gps-tracking-hcp-map"),
        ("Checklists", "https://help.housecallpro.com/en/articles/9528709-checklists-overview"),
        ("Inbox messaging", "https://help.housecallpro.com/en/articles/5981299-messaging-within-your-housecall-pro-inbox"),
        ("Invoicing / receipts", "https://help.housecallpro.com/en/articles/2785726-taking-payments"),
        ("Accounting add-on", "https://help.housecallpro.com/en/articles/9207665-housecall-pro-accounting"),
        ("Payroll", "https://www.housecallpro.com/features/payroll"),
        ("Scheduling", "https://www.housecallpro.com/features/scheduling-software/"),
        ("API docs", "https://docs.housecallpro.com/"),
        ("iOS app", "https://apps.apple.com/us/app/housecall-pro/id692833651"),
    ],
    "Roofr": [
        ("Instant Estimator", "https://roofr.com/estimator"),
        ("Product suite", "https://roofr.com/products"),
        ("Proposals", "https://roofr.com/proposals"),
        ("Mobile experience", "https://roofr.com/mobile-experience"),
        ("Pricing and plan features", "https://roofr.com/pricing"),
        ("Invoice help", "https://roofr.com/help/how-to-send-an-invoice"),
        ("QuickBooks Online help", "https://intercom.help/roofr-a34d9a26ccc1/en/articles/15601898-how-to-connect-roofr-with-quickbooks-online"),
        ("Insurance workflow", "https://roofr.com/masterclass/building-roofr-workflows"),
        ("ESX reports", "https://roofr.com/product-blog/order-esx-reports-directly-in-roofr"),
    ],
    "AccuLynx": [
        ("Plan options", "https://acculynx.com/plan-options"),
        ("Roof estimating", "https://acculynx.com/features/roof-estimating-software"),
        ("Crew App", "https://acculynx.com/mobile-crew-app"),
        ("Customer Portal", "https://acculynx.com/features/customer-portal-software"),
        ("Add-ons", "https://acculynx.com/add-ons"),
        ("Integrations", "http://acculynx.com/integrations"),
        ("AppConnections / API", "https://acculynx.com/appconnections"),
        ("Field App", "https://acculynx.com/roofing-app"),
        ("Insurance restoration", "https://acculynx.com/5-ways-acculynx-can-help-streamline-your-insurance-restoration-process/"),
    ],
    "Buildertrend": [
        ("Lead Opportunities", "https://buildertrend.com/help-article/lead-opportunities-overview"),
        ("Takeoff", "https://buildertrend.com/financial-tools/construction-takeoff"),
        ("Sub Portal", "https://buildertrend.com/communication/subcontractor-software/"),
        ("Client Portal", "https://buildertrend.com/communication/construction-client-portal"),
        ("Invoicing", "https://buildertrend.com/financial-tools/construction-invoice-software"),
        ("Payroll / Marketplace FAQ", "https://buildertrend.com/help-article/buildertrend-marketplace-faqs"),
        ("Scheduling", "https://buildertrend.com/project-management/scheduling"),
        ("Messaging", "https://buildertrend.com/help-article/messaging-overview"),
        ("Open API", "https://developer.buildertrend.com/apis/open-api"),
        ("iOS app", "https://apps.apple.com/us/app/buildertrend/id504370616"),
    ],
    "Procore": [
        ("What is Procore", "https://www.procore.com/what-is-procore"),
        ("Takeoff", "https://www.procore.com/fc/takeoff"),
        ("Bid Management", "https://www.procore.com/bid-management"),
        ("Invoicing", "https://www.procore.com/invoice-management"),
        ("Accounting integrations", "https://www.procore.com/accounting-integrations"),
        ("Procore API", "https://www.procore.com/platform/procore-api"),
        ("Marketplace", "https://marketplace.procore.com/apps"),
        ("Scheduling", "https://www.procore.com/project-management/schedule"),
        ("Conversations", "https://support.procore.com/products/online/user-guide/company-level/conversations"),
        ("iOS app", "https://apps.apple.com/us/app/procore/id374930542"),
    ],
}

SCORE = {"yes": 1.0, "partial": 0.5, "no": 0.0, "notfound": 0.0}


def compute():
    scores, totals, pct = {}, {}, {}
    for c in COMPANIES:
        cid = c["id"]
        rows = R[cid]
        total = sum(SCORE[rows[f["id"]][0]] for f in FEATURES)
        scores[cid] = total
        totals[cid] = len(FEATURES)
        pct[cid] = round(100.0 * total / len(FEATURES), 1)
    theme_scores = {}
    for th in THEMES:
        theme_scores[th["id"]] = {}
        for c in COMPANIES:
            cid = c["id"]
            got = sum(SCORE[R[cid][fid][0]] for fid in th["features"])
            theme_scores[th["id"]][cid] = {"got": got, "max": len(th["features"]), "pct": round(100.0 * got / len(th["features"]), 1)}
    return scores, totals, pct, theme_scores


def build():
    scores, totals, pct, theme_scores = compute()
    comps = COMPANIES
    comp_ids = [c["id"] for c in comps]
    comp_avg = round(sum(scores[c] for c in comp_ids if c != "Tiger") / 6, 2)
    comp_avg_pct = round(100.0 * comp_avg / len(FEATURES), 1)
    best_comp_id = max((c for c in comp_ids if c != "Tiger"), key=lambda c: scores[c])
    best_comp = next(c for c in comps if c["id"] == best_comp_id)
    tiger_more_avg = round(scores["Tiger"] - comp_avg, 2)
    tiger_more_pct = round(100.0 * (scores["Tiger"] / comp_avg - 1), 0) if comp_avg else 0
    tiger_lead_best = round(scores["Tiger"] - scores[best_comp_id], 2)
    ranked = sorted(comps, key=lambda c: (-scores[c["id"]], c["name"]))

    data = {
        "companies": comps,
        "features": FEATURES,
        "themes": THEMES,
        "ratings": R,
        "scores": scores,
        "pct": pct,
        "themeScores": theme_scores,
        "scoreMap": SCORE,
        "sources": SOURCES,
    }

    overall_rows = []
    for c in ranked:
        cid = c["id"]
        cls = "is-tiger" if cid == "Tiger" else ""
        overall_rows.append(
            f'<div class="bar-row {cls}">'
            f'<div class="bar-name"><span class="dot" style="background:{c["color"]}"></span><span>{esc(c["name"])}</span><small>{esc(c["type"])}</small></div>'
            f'<div class="bar-track" aria-label="{esc(c["name"])} {scores[cid]} of {totals[cid]}"><div class="bar-fill" style="width:{pct[cid]}%;background:{c["color"]}"></div></div>'
            f'<div class="bar-val"><b>{scores[cid]:g} / {totals[cid]}</b><span>{pct[cid]:.0f}%</span></div>'
            f'</div>'
        )

    # Theme score table (also readable without hovering the chart)
    theme_table_rows = []
    for c in ranked:
        cid = c["id"]
        cells = []
        for th in THEMES:
            v = theme_scores[th["id"]][cid]
            cells.append(f'<td>{v["got"]:g} / {v["max"]}<span class="pct">{v["pct"]:.0f}%</span></td>')
        theme_table_rows.append(
            f'<tr class="{"is-tiger" if cid == "Tiger" else ""}"><th scope="row"><span class="dot" style="background:{c["color"]}"></span>{esc(c["name"])}</th>{"".join(cells)}<td class="total">{scores[cid]:g} / {totals[cid]}</td></tr>'
        )

    # Matrix header + rows
    head_cells = "".join(
        f'<th scope="col"><span class="dot" style="background:{c["color"]}"></span>{esc(c["name"])}<small>{scores[c["id"]]:g} / {totals[c["id"]]}</small></th>'
        for c in comps
    )
    matrix_rows = []
    for f in FEATURES:
        cells = []
        for c in comps:
            cid = c["id"]
            rating, note = R[cid][f["id"]]
            cells.append(
                f'<td class="cell {rating}" data-company="{esc(c["name"])}" data-feature="{esc(f["name"])}" '
                f'data-rating="{rating}" data-note="{esc(note)}" data-color="{c["color"]}" tabindex="0" role="button" '
                f'aria-label="{esc(c["name"])} — {esc(f["name"])}: {rating}. {esc(note)}">'
                f'<span class="mark">{ {"yes":"✓","partial":"◐","no":"✗","notfound":"?"}[rating] }</span>'
                f'<span class="rt">{ {"yes":"Yes","partial":"Partial","no":"No","notfound":"Not found"}[rating] }</span>'
                f'</td>'
            )
        matrix_rows.append(
            f'<tr><th scope="row" class="feature-name"><b>{esc(f["name"])}</b><small>{esc(f["detail"])}</small></th>{"".join(cells)}</tr>'
        )

    sources_html = []
    for c in comps:
        items = []
        for label, url in SOURCES[c["id"]]:
            if url:
                items.append(f'<li><a href="{esc(url)}" target="_blank" rel="noopener">{esc(label)}</a></li>')
            else:
                items.append(f'<li>{esc(label)}</li>')
        sources_html.append(f'<div class="src-card" id="src-{esc(c["id"])}"><h3><span class="dot" style="background:{c["color"]}"></span>{esc(c["name"])}</h3><ul>{"".join(items)}</ul></div>')

    legend = ''.join(
        f'<span class="legend-item"><span class="dot" style="background:{c["color"]}"></span>{esc(c["short"])}</span>' for c in comps
    )

    page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tiger Striped vs roofing &amp; construction software — unbiased side-by-side graph</title>
<style>
:root {{ color-scheme: light; --bg:#f6f3ef; --paper:#ffffff; --ink:#1f2428; --muted:#5c6670; --line:#ded8d0; --copper:#c96a2b; --green:#1f7a4d; --green-bg:#e7f5ec; --amber:#8a5a00; --amber-bg:#fff3d6; --red:#9b2c2c; --red-bg:#fde8e8; --gray:#59616d; --gray-bg:#edf0f4; --blue:#2a4f7a; }}
* {{ box-sizing:border-box; }}
html {{ scroll-behavior:smooth; }}
body {{ margin:0; background:var(--bg); color:var(--ink); font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif; }}
a {{ color:#8b4513; }}
.wrap {{ max-width:1320px; margin:0 auto; padding:28px 22px 80px; }}
header.hero {{ background:linear-gradient(135deg,#1d1713 0%,#2b2118 55%,#3a2a1c 100%); color:#f7ede2; border-radius:18px; padding:32px 34px 28px; box-shadow:0 10px 30px rgba(40,25,10,.16); }}
header.hero .eyebrow {{ color:#e7a56d; font-size:12px; font-weight:800; letter-spacing:.16em; text-transform:uppercase; }}
header.hero h1 {{ margin:8px 0 10px; font-size:34px; line-height:1.16; max-width:1000px; }}
header.hero p {{ margin:0; color:#e1d1c1; max-width:1040px; }}
.badges {{ display:flex; flex-wrap:wrap; gap:8px; margin-top:16px; }}
.badge {{ display:inline-block; border:1px solid rgba(255,255,255,.2); background:rgba(255,255,255,.06); color:#f2dfcc; border-radius:999px; padding:4px 11px; font-size:12px; }}
.notice {{ margin-top:18px; border-left:4px solid #e7a56d; background:rgba(255,255,255,.07); padding:11px 14px; border-radius:0 8px 8px 0; font-size:14px; color:#f0e2d3; }}
.summary {{ display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin:20px 0 0; }}
.stat {{ background:var(--paper); border:1px solid var(--line); border-radius:14px; padding:16px 18px; }}
.stat .k {{ font-size:12px; text-transform:uppercase; letter-spacing:.08em; color:var(--muted); font-weight:700; }}
.stat .v {{ font-size:29px; font-weight:800; line-height:1.15; margin-top:4px; }}
.stat .s {{ color:var(--muted); font-size:13px; margin-top:3px; }}
.stat.tiger {{ border-color:#e3b28c; background:#fff8f2; }}
section {{ background:var(--paper); border:1px solid var(--line); border-radius:16px; padding:24px 26px; margin-top:22px; }}
section h2 {{ margin:0 0 4px; font-size:24px; }}
section .sub {{ color:var(--muted); margin:0 0 18px; max-width:1050px; }}
.legend {{ display:flex; flex-wrap:wrap; gap:12px 16px; align-items:center; margin:10px 0 18px; font-size:13px; color:#3d454d; }}
.legend-item {{ display:inline-flex; align-items:center; gap:6px; white-space:nowrap; }}
.dot {{ display:inline-block; width:10px; height:10px; border-radius:50%; flex:0 0 auto; }}
.chart-note {{ font-size:12px; color:var(--muted); margin-top:10px; }}
.bar-chart {{ margin-top:8px; }}
.bar-row {{ display:grid; grid-template-columns:190px minmax(160px,1fr) 112px; gap:12px; align-items:center; padding:8px 4px; border-bottom:1px dashed #ece6df; }}
.bar-row:last-child {{ border-bottom:0; }}
.bar-row.is-tiger {{ background:#fff7f0; border-radius:8px; }}
.bar-name {{ display:grid; grid-template-columns:14px 1fr; column-gap:7px; align-items:center; font-weight:700; font-size:14px; }}
.bar-name .dot {{ grid-row:span 2; }}
.bar-name small {{ grid-column:2; color:var(--muted); font-weight:500; font-size:11px; line-height:1.25; }}
.bar-track {{ height:22px; background:#efeae4; border-radius:6px; overflow:hidden; }}
.bar-fill {{ height:100%; border-radius:6px; min-width:2px; }}
.bar-val {{ text-align:right; font-size:13px; display:flex; justify-content:flex-end; gap:7px; align-items:baseline; white-space:nowrap; }}
.bar-val b {{ font-size:14px; }} .bar-val span {{ color:var(--muted); }}
.axis {{ display:grid; grid-template-columns:190px minmax(160px,1fr) 112px; gap:12px; margin-top:2px; }}
.axis .ticks {{ display:flex; justify-content:space-between; font-size:11px; color:var(--muted); border-top:1px solid #cfc7be; padding-top:3px; }}
.chart-wrap {{ overflow-x:auto; }}
#themeChart {{ width:100%; min-width:1040px; height:auto; display:block; }}
.theme-key {{ display:flex; flex-wrap:wrap; gap:10px 16px; margin:8px 0 0; font-size:13px; color:#3d454d; }}
.theme-key span {{ display:inline-flex; align-items:center; gap:6px; }}
table.theme-table {{ width:100%; min-width:720px; border-collapse:collapse; font-size:13px; }}
.table-scroll {{ overflow-x:auto; margin-top:16px; }}
table.theme-table th, table.theme-table td {{ padding:8px 10px; border-bottom:1px solid var(--line); text-align:center; }}
table.theme-table thead th {{ background:#f4efe9; font-size:12px; color:#39424b; }}
table.theme-table th[scope=row] {{ text-align:left; font-weight:700; white-space:nowrap; }}
table.theme-table td {{ font-variant-numeric:tabular-nums; }}
table.theme-table td .pct {{ color:var(--muted); font-size:11px; margin-left:5px; }}
table.theme-table td.total {{ font-weight:800; background:#fbf8f4; }}
table.theme-table tr.is-tiger {{ background:#fff7f0; }}
.matrix-wrap {{ overflow-x:auto; border:1px solid var(--line); border-radius:12px; margin-top:8px; }}
table.matrix {{ width:100%; min-width:1210px; border-collapse:collapse; font-size:12.5px; }}
table.matrix th, table.matrix td {{ border-bottom:1px solid #ece7e0; border-right:1px solid #f0ebe4; }}
table.matrix thead th {{ background:#f4efe9; padding:9px 7px; vertical-align:bottom; font-size:12.5px; }}
table.matrix thead th small {{ display:block; color:var(--muted); font-weight:500; margin-top:2px; }}
table.matrix th.feature-name {{ text-align:left; width:270px; min-width:270px; padding:10px 12px; background:#fbf8f4; vertical-align:top; }}
table.matrix th.feature-name b {{ display:block; font-size:13px; line-height:1.3; }}
table.matrix th.feature-name small {{ display:block; color:var(--muted); font-weight:400; font-size:11.5px; margin-top:3px; line-height:1.35; }}
table.matrix td.cell {{ text-align:center; padding:7px 5px; cursor:pointer; user-select:none; vertical-align:middle; outline-offset:-2px; }}
table.matrix td.cell:hover, table.matrix td.cell:focus {{ filter:brightness(.97); box-shadow:inset 0 0 0 2px #2b2b2b; }}
td.cell .mark {{ display:block; font-size:16px; font-weight:800; line-height:1.1; }}
td.cell .rt {{ display:block; font-size:10.5px; font-weight:700; text-transform:uppercase; letter-spacing:.03em; margin-top:1px; }}
td.cell.yes {{ background:var(--green-bg); color:var(--green); }}
td.cell.partial {{ background:var(--amber-bg); color:var(--amber); }}
td.cell.no {{ background:var(--red-bg); color:var(--red); }}
td.cell.notfound {{ background:var(--gray-bg); color:var(--gray); }}
.matrix-legend {{ display:flex; flex-wrap:wrap; gap:10px 18px; align-items:center; margin:12px 0 0; font-size:12.5px; }}
.matrix-legend span {{ display:inline-flex; align-items:center; gap:6px; }}
.chip {{ display:inline-flex; width:20px; height:20px; align-items:center; justify-content:center; border-radius:5px; font-weight:800; font-size:12px; }}
.chip.yes {{ background:var(--green-bg); color:var(--green); }} .chip.partial {{ background:var(--amber-bg); color:var(--amber); }} .chip.no {{ background:var(--red-bg); color:var(--red); }} .chip.notfound {{ background:var(--gray-bg); color:var(--gray); }}
#detail {{ margin-top:14px; padding:13px 15px; border:1px dashed #cdbfb0; border-radius:10px; background:#fbf8f4; font-size:14px; }}
#detail b {{ display:inline-block; }}
#detail .drating {{ display:inline-block; padding:1px 7px; border-radius:999px; font-size:11px; font-weight:800; text-transform:uppercase; margin-left:6px; }}
#detail .hint {{ color:var(--muted); }}
.two-col {{ display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:6px; }}
.card {{ border:1px solid var(--line); border-radius:12px; padding:16px 18px; background:#fdfbf9; }}
.card h3 {{ margin:0 0 8px; font-size:17px; }}
.card ul {{ margin:0; padding-left:19px; }} .card li {{ margin:5px 0; }}
.card.tiger-card {{ border-color:#e3b28c; background:#fff8f2; }}
.card h4 {{ margin:12px 0 4px; font-size:13px; text-transform:uppercase; letter-spacing:.05em; color:var(--muted); }}
.fit-grid {{ display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin-top:6px; }}
.fit {{ border:1px solid var(--line); border-radius:11px; padding:13px 14px; background:#fdfbf9; }}
.fit b {{ display:block; margin-bottom:3px; }} .fit span {{ font-size:13px; color:#4c5560; }}
.method-list {{ margin:6px 0 0; padding-left:20px; }} .method-list li {{ margin:6px 0; }}
.sources-grid {{ display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; margin-top:8px; }}
.src-card {{ border:1px solid var(--line); border-radius:11px; padding:13px 15px; background:#fdfbf9; }}
.src-card h3 {{ margin:0 0 6px; font-size:15px; display:flex; align-items:center; gap:7px; }}
.src-card ul {{ margin:0; padding-left:18px; font-size:12.5px; }} .src-card li {{ margin:3px 0; }}
footer {{ color:var(--muted); font-size:12px; margin-top:22px; text-align:center; }}
@media (max-width:1000px) {{ .summary {{ grid-template-columns:1fr 1fr; }} .fit-grid {{ grid-template-columns:1fr 1fr; }} .two-col {{ grid-template-columns:1fr; }} }}
@media (max-width:700px) {{ .wrap {{ padding:14px 12px 50px; }} .axis .ticks span:nth-child(2), .axis .ticks span:nth-child(4) {{ display:none; }} header.hero {{ padding:22px 18px; }} header.hero h1 {{ font-size:26px; }} section {{ padding:18px 15px; }} .summary {{ grid-template-columns:1fr; }} .fit-grid, .sources-grid {{ grid-template-columns:1fr; }} .bar-row, .axis {{ grid-template-columns:128px minmax(90px,1fr) 80px; }} .bar-name small {{ display:none; }} .bar-val {{ flex-direction:column; gap:0; }} }}
@media print {{ body {{ background:#fff; }} .wrap {{ max-width:none; padding:0; }} section, header.hero {{ box-shadow:none; break-inside:avoid; }} }}
</style>
</head>
<body>
<div class="wrap">
<header class="hero">
  <div class="eyebrow">Unbiased capability comparison · checked December 20, 2026</div>
  <h1>Tiger Striped vs. established roofing &amp; construction software — side by side on one graph</h1>
  <p>Seven products, one checklist, the same 16 capabilities. This page shows what each product has, what it does not have, and where each one leads. It is a documented feature comparison — not a speed test, price quote or usability review.</p>
  <div class="badges">
    <span class="badge">7 products</span><span class="badge">16 capabilities</span><span class="badge">Official public sources for competitors</span><span class="badge">Tiger Striped inspected directly in this project</span>
  </div>
  <div class="notice"><b>How to read the score:</b> Yes = 1, Partial = 0.5, No or Not found = 0. Every capability has the same weight. “Not found” means no public official documentation was located — it is not proof that the feature is absent. Tiger Striped is the app built in this project (inspected directly); competitors were checked from their public help, feature and pricing pages only. That difference in verification can favour Tiger Striped, so read the notes before treating any score as “better”.</div>
</header>

<div class="summary">
  <div class="stat tiger"><div class="k">Tiger Striped on this checklist</div><div class="v">{scores["Tiger"]:g} / 16</div><div class="s">{pct["Tiger"]:.0f}% of the capabilities listed</div></div>
  <div class="stat"><div class="k">Average of the 6 competitors</div><div class="v">{comp_avg:g} / 16</div><div class="s">{comp_avg_pct:.0f}% · Tiger is +{tiger_more_avg:g} capabilities (about {tiger_more_pct:.0f}% more on this list)</div></div>
  <div class="stat"><div class="k">Closest competitor</div><div class="v">{esc(best_comp["name"])} · {scores[best_comp_id]:g} / 16</div><div class="s">{pct[best_comp_id]:.0f}% · Tiger is +{tiger_lead_best:g} ahead on this list</div></div>
  <div class="stat"><div class="k">What this score is NOT</div><div class="v" style="font-size:17px;line-height:1.35">Not a quality, price or speed ranking</div><div class="s">No hands-on trial of competitors; no timing or ROI test.</div></div>
</div>

<section id="overall">
  <h2>1 · Overall documented capability coverage</h2>
  <p class="sub">Higher bar = more of the 16 capabilities are built in (or available through a documented add-on/partner; partial credit). This measures breadth only. A product can score lower here and still be the better choice for a business that mainly needs scheduling, dispatch or accounting integrations.</p>
  <div class="legend">{legend}</div>
  <div class="bar-chart">{"".join(overall_rows)}</div>
  <div class="axis"><div></div><div class="ticks"><span>0</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div><div></div></div>
  <div class="chart-note">Scores: {", ".join(f"{esc(c['name'])} {scores[c['id']]:g}" for c in ranked)} (out of 16). Tiger Striped covers about {tiger_more_avg:g} more capabilities than the six-competitor average ({comp_avg:g}); {esc(best_comp['name'])} is the closest established product at {scores[best_comp_id]:g}.</div>
</section>

<section id="themes">
  <h2>2 · Side-by-side graph by area — where each product is stronger</h2>
  <p class="sub">The same data grouped into four areas. Each bar is the percentage of points earned inside that area (so areas with fewer capabilities compare fairly). Hover or tap a bar for its value; the table below shows every number.</p>
  <div class="theme-key">{''.join(f'<span><span class="dot" style="background:{c["color"]}"></span>{esc(c["short"])}</span>' for c in comps)}</div>
  <div class="chart-wrap"><svg id="themeChart" viewBox="0 0 1120 390" role="img" aria-label="Grouped bar chart comparing seven products across four capability areas"></svg></div>
  <div class="chart-note">How to read: Tiger Striped leads this list in <b>Win the job &amp; deliver it</b> and <b>Money, risk &amp; compliance</b>, ties or nearly ties in <b>Field operations</b>, and trails <b>Buildertrend, Procore, Jobber and Housecall Pro</b> on <b>Platform &amp; ecosystem</b> (native apps, integrations and multi-trade reach). All values are counts from the matrix below.</div>
  <div class="table-scroll"><table class="theme-table">
    <thead><tr><th>Product</th>{"".join(f'<th>{esc(th["name"])}<br><small>({len(th["features"])} capabilities)</small></th>' for th in THEMES)}<th>All 16</th></tr></thead>
    <tbody>{"".join(theme_table_rows)}</tbody>
  </table></div>
</section>

<section id="matrix">
  <h2>3 · Feature-by-feature scoreboard — what each company has and does not have</h2>
  <p class="sub">Click any cell to read the evidence note for that product and feature. <span style="white-space:nowrap"><span class="chip yes">✓</span> Yes</span> = built in or standard; <span style="white-space:nowrap"><span class="chip partial">◐</span> Partial</span> = add-on, integration, higher plan or limited form; <span style="white-space:nowrap"><span class="chip no">✗</span> No</span> = official docs show another system or not native; <span style="white-space:nowrap"><span class="chip notfound">?</span> Not found</span> = no official public documentation located.</p>
  <div class="matrix-legend">
    <span><span class="chip yes">✓</span> Yes = 1 point</span>
    <span><span class="chip partial">◐</span> Partial = 0.5 point</span>
    <span><span class="chip no">✗</span> No = 0</span>
    <span><span class="chip notfound">?</span> Not found = 0 (not proof of absence)</span>
  </div>
  <div class="matrix-wrap">
    <table class="matrix">
      <thead><tr><th class="feature-name" style="background:#f4efe9">Capability</th>{head_cells}</tr></thead>
      <tbody>{"".join(matrix_rows)}</tbody>
    </table>
  </div>
  <div id="detail" aria-live="polite"><span class="hint">Click a cell in the table to see the detailed evidence note here.</span></div>
</section>

<section id="verdict">
  <h2>4 · The fair reading — what Tiger Striped does better, what the others do better</h2>
  <p class="sub">A high score on this checklist does not mean Tiger Striped is the best app for every company. It means Tiger Striped bundles more of the 16 listed capabilities into one place. Here is the other side, with the same weight.</p>
  <div class="two-col">
    <div class="card tiger-card">
      <h3>Where Tiger Striped is ahead on this checklist</h3>
      <ul>
        <li><b>One connected job-to-cash path.</b> Public quote request → estimator/takeoff → customer e-sign → partner auction → contract → invoice PDF → escrow → supplier/material release → crew safety + QR check-in → progress → both acceptances → contractor pay + holdback → receipts. The demo runs one roofing job through all of it.</li>
        <li><b>Partner bidding is built in.</b> Sealed-bid partner auction with a bid fee and award step. Buildertrend and Procore document bid packages and bid levelling (partial credit), but none of the six competitors documents a competitive auction-style marketplace on this checklist.</li>
        <li><b>Escrow is built in.</b> Customer money is held as an escrow liability and released by rule (exact material cost after supplier payment, completion pay, holdback, refund). No competitor documents a built-in escrow/trust ledger.</li>
        <li><b>Books are built in.</b> Double-entry journal, P&amp;L, balance sheet, job costing, GST and month-end close post automatically from job buttons. Jobber, Housecall Pro, Roofr and AccuLynx offer accounting/bookkeeping as add-ons or integrations; Buildertrend and Procore do not replace books.</li>
        <li><b>Canadian payroll is built in.</b> CPP/CPP2/EI, federal and Alberta tax, T4 slips and PD7A remittance papers. Competitors document US payroll or payroll exports only.</li>
        <li><b>16 trades on one flow.</b> Roofing, siding, stone, solar, HVAC, electrical, plumbing, steamfitting, carpentry, drywall, welding, windows, eavestrough, painting, insulation and concrete share the same quote/work-order engine.</li>
        <li><b>Customer and crew self-service are deep.</b> Homeowners get estimates, e-signature contracts, progress, documents and job chat; crews get QR check-in and signed safety papers. Competitors often cover only part of this (e.g. Jobber/HCP customer portals do not document contracts and project progress).</li>
      </ul>
      <h4>Where Tiger Striped is behind</h4>
      <ul>
        <li><b>No native iOS/Android store app.</b> It is an installable web app (PWA). Jobber, Housecall Pro, AccuLynx, Buildertrend and Procore all have native apps.</li>
        <li><b>No public open API, QuickBooks/Xero or Zapier connectors found.</b> It has payment (Stripe/PayPal), email, SMS and mapping integrations only. Procore documents 500+ marketplace apps and an open API; Jobber, HCP, AccuLynx and Buildertrend connect to accounting, payroll and other tools.</li>
        <li><b>No drag-and-drop scheduling/dispatch calendar found.</b> It has job dates, crew assignment, map and on-site check-in. Jobber and Housecall Pro document mature scheduling, routing and GPS dispatch.</li>
        <li><b>Insurance workflow is lighter.</b> Claim number, adjuster, insurer payer and notes exist, but no Xactimate/ESX export, adjuster portal or supplement tracking like AccuLynx and Roofr.</li>
        <li><b>Less proven at scale.</b> This page verified Tiger Striped from its own source and demo; it has not been tested here against live customer volumes, and it has no published app-store reviews or integration marketplace.</li>
      </ul>
    </div>
    <div class="card">
      <h3>Where the established products are ahead</h3>
      <ul>
        <li><b>Jobber:</b> native iOS/Android apps, scheduling/dispatch/routing, live vehicle GPS, geofenced timers, app marketplace, GraphQL API, QuickBooks/Xero/Zapier, and EagleView measurement integration. Stronger for day-to-day field service operations.</li>
        <li><b>Housecall Pro:</b> native apps with offline mode, mature dispatch/scheduling and route optimisation, job-linked customer/employee Inbox, US payroll with tax filing, managed accounting add-on and business-insurance add-on.</li>
        <li><b>AccuLynx:</b> roofing-specific depth — built-in estimating with EagleView/Hover/RoofSnap measurements, Field + Crew apps, an add-on Customer Portal, job messaging, and insurance-restoration/supplement workflows.</li>
        <li><b>Roofr:</b> roofing lead-to-proposal speed (Instant Estimator), measurement-linked proposals, supplier ordering integrations and optional ESX reports for Xactimate. Good for a roofing sales team that keeps accounting elsewhere.</li>
        <li><b>Buildertrend:</b> residential builder workflow with free Sub Portal, Client Portal with selections and contract signing, Gantt scheduling, job-tied messages/RFIs, and QuickBooks/Xero/Sage Intacct/Gusto/HubSpot connections.</li>
        <li><b>Procore:</b> enterprise preconstruction and financial controls — Bid Management and bid levelling, project scheduling with P6/MS Project import, owner invoicing PDF builder, 500+ app marketplace and open API. Built for commercial GCs, not small roofing offices.</li>
      </ul>
      <h4>Are the others “more efficient”?</h4>
      <p style="margin:6px 0 0;color:#4c5560;font-size:14px">This comparison can show that Tiger Striped does more of these 16 tasks inside one app, which can mean fewer separate systems and fewer re-typed entries. It <b>cannot show measured time or cost savings</b>. No timed workflow test, pricing comparison or user survey was run. Established products may be faster or cheaper for specific jobs, especially dispatch-heavy work or commercial construction.</p>
    </div>
  </div>
  <h3 style="margin:20px 0 8px;font-size:17px">Which product fits which type of company (neutral guide)</h3>
  <div class="fit-grid">
    <div class="fit"><b>All-in-one Alberta trades contractor</b><span>Tiger Striped fits best when you want quote → partner bid → escrow → invoicing → payroll and books in one app, especially multi-trade and Canadian payroll.</span></div>
    <div class="fit"><b>Dispatch-heavy home service company</b><span>Jobber or Housecall Pro fit better when scheduling, routing, native mobile apps and QuickBooks/Xero/Zapier integrations matter most. Housecall Pro adds US payroll and managed accounting.</span></div>
    <div class="fit"><b>Roofing insurance restoration</b><span>AccuLynx fits better for supplements, insurance restoration and established roofing field apps. Roofr fits roofing sales teams that want fast instant estimates and proposals.</span></div>
    <div class="fit"><b>Residential builder / remodeler</b><span>Buildertrend fits better for client selections, free subcontractor portal, Gantt scheduling and job messages, with external accounting.</span></div>
    <div class="fit"><b>Commercial general contractor</b><span>Procore fits better for bid levelling, commitments, pay applications, scheduling and an open API/app marketplace.</span></div>
    <div class="fit"><b>Small crew that mostly needs quotes + books</b><span>Tiger Striped has a clear breadth advantage on this list; still verify live reliability, support and any legal/tax compliance with your accountant before switching.</span></div>
  </div>
</section>

<section id="method">
  <h2>5 · Method, limits and sources</h2>
  <p class="sub">The goal is a fair comparison, so the rules are written down where anyone can check them.</p>
  <ul class="method-list">
    <li><b>Same 16 capabilities for every product.</b> Each capability was defined before scoring and applied to all seven products.</li>
    <li><b>Scoring:</b> Yes = 1; Partial = 0.5 (add-on, integration, higher plan or limited form); No or Not found = 0. Every capability has equal weight — no weighting was chosen to favour any product.</li>
    <li><b>Tiger Striped evidence:</b> direct inspection of this project’s source code, payroll rules, accounting posting and the screenshot gallery produced from the app (298 screenshots, including one roofing job run end to end).</li>
    <li><b>Competitor evidence:</b> official public help, feature, pricing and developer pages, plus official Apple App Store / Google Play listings checked on December 20, 2026. No hands-on competitor trial, no paid analyst report, no third-party review sites.</li>
    <li><b>“Not found” is not “does not exist”.</b> A feature may be private, beta, partner-only, enterprise-negotiated or simply not listed publicly. Confirm with a sales demo and contract before buying.</li>
    <li><b>Plans change and gate features.</b> Many competitor capabilities depend on plan or add-on (for example Housecall Pro API is MAX-plan; Jobber QuickBooks needs Connect or higher; AccuLynx Customer Portal and web forms are add-on/Elite).</li>
    <li><b>Not measured:</b> price, value for money, speed, reliability, support quality, security certification, usability, customer satisfaction, tax-filing accuracy or market share. This is a documented feature-coverage comparison, not an audit.</li>
    <li><b>You make the call.</b> If your business mostly needs dispatch and a native phone app, the established products may be better. If you want most of the quote-to-books workflow in one app, Tiger Striped covers more of this list.</li>
  </ul>
  <div class="sources-grid">{"".join(sources_html)}</div>
  <p class="chart-note" style="margin-top:14px">Page built December 20, 2026. All product names are the property of their owners. Sources were checked directly on official pages; no claim is made that any list is exhaustive.</p>
</section>

<footer>Tiger Striped comparison page · feature coverage only · not a price, quality or speed ranking</footer>
</div>

<script>
const DATA = {json.dumps(data, ensure_ascii=False)};
const COMPANIES = DATA.companies;
const THEMES = DATA.themes;
const FEATURES = DATA.features;
const RATINGS = DATA.ratings;
const SCORE = DATA.scoreMap;
const COLORS = Object.fromEntries(COMPANIES.map(c => [c.id, c.color]));

/* grouped side-by-side theme chart */
(function drawThemeChart() {{
  const svg = document.getElementById('themeChart');
  if (!svg) return;
  const W = 1120, H = 412, m = {{ l: 48, r: 12, t: 44, b: 96 }};
  const plotW = W - m.l - m.r, plotH = H - m.t - m.b;
  const ns = 'http://www.w3.org/2000/svg';
  const add = (tag, attrs, text) => {{
    const el = document.createElementNS(ns, tag);
    Object.entries(attrs || {{}}).forEach(([k, v]) => el.setAttribute(k, v));
    if (text !== undefined) el.textContent = text;
    svg.appendChild(el);
    return el;
  }};
  add('rect', {{ x: 0, y: 0, width: W, height: H, fill: '#ffffff' }});
  for (let p = 0; p <= 100; p += 25) {{
    const y = m.t + plotH - (p / 100) * plotH;
    add('line', {{ x1: m.l, y1: y, x2: W - m.r, y2: y, stroke: p === 0 ? '#b7ada2' : '#ebe5de', 'stroke-width': p === 0 ? 1.3 : 1 }});
    add('text', {{ x: m.l - 8, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#66707a' }}, p + '%');
  }}
  const groupW = plotW / THEMES.length;
  const barW = 13, gap = 3.5;
  THEMES.forEach((th, gi) => {{
    const groupCenter = m.l + groupW * gi + groupW / 2;
    const totalBarsW = COMPANIES.length * barW + (COMPANIES.length - 1) * gap;
    const x0 = groupCenter - totalBarsW / 2;
    COMPANIES.forEach((c, ci) => {{
      const v = DATA.themeScores[th.id][c.id];
      const h = Math.max(2, (v.pct / 100) * plotH);
      const x = x0 + ci * (barW + gap);
      const y = m.t + plotH - h;
      const rect = add('rect', {{ x: x, y: y, width: barW, height: h, rx: 2.5, fill: c.color, style: 'cursor:default' }});
      const tip = `${{c.name}} — ${{th.name}}: ${{v.got}}/${{v.max}} (${{Math.round(v.pct)}}%)`;
      const t = document.createElementNS(ns, 'title'); t.textContent = tip; rect.appendChild(t);
      const lbl = add('text', {{ x: x + barW / 2 + 3, y: y - 4, 'text-anchor': 'start', 'font-size': 8, fill: '#4c5560', 'font-weight': 600, transform: `rotate(-90 ${{x + barW / 2 + 3}} ${{y - 4}})` }}, Math.round(v.pct) + '%');
      lbl.setAttribute('pointer-events', 'none');
    }});
    const lines = th.name.split(' & ');
    lines.forEach((line, li) => {{
      add('text', {{ x: groupCenter, y: m.t + plotH + 22 + li * 14, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 700, fill: '#26303a' }}, line + (li < lines.length - 1 ? ' &' : ''));
    }});
    add('text', {{ x: groupCenter, y: m.t + plotH + 22 + lines.length * 14 + 2, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#6a737c' }}, `${{th.features.length}} capabilities`);
  }});
  add('text', {{ x: 14, y: 14, 'font-size': 10.5, fill: '#6a737c' }}, 'Percent of capabilities in each area');
}})();

/* clickable matrix details */
(function matrixDetails() {{
  const detail = document.getElementById('detail');
  const cells = document.querySelectorAll('td.cell');
  const labelMap = {{ yes: 'Yes', partial: 'Partial', no: 'No', notfound: 'Not found' }};
  const colors = {{ yes: ['#1f7a4d', '#e7f5ec'], partial: ['#8a5a00', '#fff3d6'], no: ['#9b2c2c', '#fde8e8'], notfound: ['#59616d', '#edf0f4'] }};
  function show(cell) {{
    const c = cell.dataset.company, f = cell.dataset.feature, r = cell.dataset.rating, note = cell.dataset.note;
    const [fg, bg] = colors[r] || ['#59616d', '#edf0f4'];
    detail.innerHTML = `<div style="font-size:15px"><b>${{c}}</b> · <b>${{f}}</b><span class="drating" style="background:${{bg}};color:${{fg}}">${{labelMap[r] || r}}</span></div><div style="margin-top:6px">${{note}}</div><div class="hint" style="margin-top:6px;font-size:12px">${{c === 'Tiger Striped' ? 'Source: direct inspection of this project’s source code and demo gallery — see section 5.' : `Source: official public documentation for ${{c}} — links in section 5.`}}</div>`;
  }}
  cells.forEach(cell => {{
    cell.addEventListener('click', () => show(cell));
    cell.addEventListener('keydown', e => {{ if (e.key === 'Enter' || e.key === ' ') {{ e.preventDefault(); show(cell); }} }});
  }});
}})();
</script>
</body>
</html>"""
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write(page)
    print("wrote", OUT, "bytes", os.path.getsize(OUT))
    print("scores", {c["name"]: scores[c["id"]] for c in ranked})
    print("avg competitor", comp_avg, "tiger lead avg", tiger_more_avg, "closest", best_comp["name"], scores[best_comp_id])


if __name__ == "__main__":
    build()
