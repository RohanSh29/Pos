# Automantra POS — PRD

## Original Problem Statement
Build a mobile-responsive, dark-themed web app for a performance car workshop POS system.
- Database: `Transactions` with fields `Customer_ID`, `Business_Entity`, `Amount`, `Payment_Method`, `Status`, `Timestamp`.
- UI Step 1 (Identity Screen): large input labeled "Enter Customer Phone No. or Vehicle Reg" + "Next" button. Payment UI hidden.
- UI Step 2 (Payment Screen): header "Payment tagged to: [Customer_ID]", on-screen numerical keypad updating a "Total Due" display, entity toggle (Automantra Pitstop / Premium Services), three touch-friendly buttons: Pay via Card (EDC), Pay via UPI, Split Payment.

## User Choices
- Payment gateway: **Razorpay** (keys deferred → **mock mode** active)
- Auth: **None** (open POS terminal)
- History: **Transactions history view included**
- Customer lookup: **Maintained customers collection**
- Design: **Sleek industrial dark (carbon + amber accents)**

## Architecture
- **Backend**: FastAPI + MongoDB (motor). Routes prefixed `/api`.
- **Frontend**: React + React Router + Tailwind CSS. Layout simulates a POS terminal (`max-w-md`, `100dvh`).
- **Fonts**: Barlow Condensed (display/numbers) + IBM Plex Sans (body) via Google Fonts.
- **Payments**: Razorpay integration scaffolded but inactive (mock completion flow when keys absent); checkout.js lazy-loaded; signature verified server-side.

## User Personas
- **Service advisor / bay manager** — collects payment on shop floor via tablet/phone.

## Core Requirements (Static)
- Transaction schema matches spec exactly.
- Identity & Payment screens separated; payment hidden until ID entered.
- Entity toggle, keypad-driven total, three payment CTAs.
- Mobile responsive, dark industrial theme, touch targets ≥ 64px.

## Implemented (Feb 2026)
- ✅ `Transactions` collection + pydantic model (Customer_ID, Business_Entity, Amount, Payment_Method, Status, Timestamp + split & Razorpay meta fields).
- ✅ `Customers` collection + lookup endpoint with auto-upsert on transaction creation.
- ✅ Endpoints: `/api/config`, `/api/customers`, `/api/customers/{id}`, `/api/transactions`, `/api/transactions/{id}/complete`, `/api/transactions/{id}/status`, `/api/transactions/summary`, `/api/razorpay/order`, `/api/razorpay/verify`.
- ✅ Identity Screen (phone/reg input, Next button).
- ✅ Payment Screen (entity toggle, amber-glow Total Due, 12-key numerical keypad with . and backspace, Card/UPI/Split CTAs).
- ✅ Split Payment dialog with slider + card/UPI split.
- ✅ Success dialog with transaction details.
- ✅ History Screen (filter by entity, summary tiles: total collected / count / completed / avg).
- ✅ Razorpay scaffold (activates automatically when RAZORPAY_KEY_ID/SECRET added to backend/.env).
- ✅ 100% backend + frontend test coverage via testing_agent_v3.

## Backlog
### P0
- Add Razorpay live keys and verify end-to-end UPI/Card flow.

### P1
- Receipt printing / WhatsApp-share of success dialog.
- Staff PIN lock for refunds/void.
- Vehicle-reg auto-formatting (Indian plate patterns).

### P2
- Daily cash-up/settlement report.
- Customer profile screen (service history, total spend).
- GST breakdown on invoices.
- Export CSV of transactions.

## Next Tasks
1. Collect Razorpay keys → enable real gateway.
2. Add receipt view / share.
3. Staff PIN for sensitive actions.
