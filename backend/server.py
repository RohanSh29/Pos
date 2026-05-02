from fastapi import FastAPI, APIRouter, HTTPException, Query, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Razorpay (optional — only active if keys present)
RAZORPAY_KEY_ID = os.environ.get('RAZORPAY_KEY_ID', '').strip()
RAZORPAY_KEY_SECRET = os.environ.get('RAZORPAY_KEY_SECRET', '').strip()
razorpay_client = None
if RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET:
    try:
        import razorpay
        razorpay_client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))
    except Exception:
        razorpay_client = None

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ============ MODELS ============

class Customer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str  # phone no. or vehicle reg — used as the primary lookup key
    name: Optional[str] = None
    phone: Optional[str] = None
    vehicle_reg: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class CustomerCreate(BaseModel):
    customer_id: str
    name: Optional[str] = None
    phone: Optional[str] = None
    vehicle_reg: Optional[str] = None


class Transaction(BaseModel):
    """Represents a POS transaction. Field names match the spec exactly."""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    Customer_ID: str
    Business_Entity: Literal['Automantra Pitstop', 'Premium Services']
    Amount: float
    Payment_Method: Literal['Card (EDC)', 'UPI', 'Split Payment']
    Status: Literal['Pending', 'Completed', 'Failed'] = 'Pending'
    Timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    # Split payment breakdown (when applicable)
    split_card_amount: Optional[float] = None
    split_upi_amount: Optional[float] = None
    # Razorpay meta (populated if real gateway used)
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    razorpay_qr_id: Optional[str] = None


class TransactionCreate(BaseModel):
    Customer_ID: str
    Business_Entity: Literal['Automantra Pitstop', 'Premium Services']
    Amount: float
    Payment_Method: Literal['Card (EDC)', 'UPI', 'Split Payment']
    split_card_amount: Optional[float] = None
    split_upi_amount: Optional[float] = None


class TransactionStatusUpdate(BaseModel):
    Status: Literal['Pending', 'Completed', 'Failed']


# ---- Vendor model ----

IFSC_REGEX = r'^[A-Z]{4}0[A-Z0-9]{6}$'


class Vendor(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    Vendor_Name: str
    Bank_Name: str = ""
    Account_Number: str
    IFSC_Code: str
    Associated_Entity: Literal['Automantra Pitstop', 'Premium Services']
    Vendor_Phone: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class VendorCreate(BaseModel):
    Vendor_Name: str
    Bank_Name: str
    Account_Number: str
    IFSC_Code: str
    Associated_Entity: Literal['Automantra Pitstop', 'Premium Services']
    Vendor_Phone: str


# ============ HELPERS ============

def _serialize_for_mongo(doc: dict) -> dict:
    out = dict(doc)
    if isinstance(out.get('Timestamp'), datetime):
        out['Timestamp'] = out['Timestamp'].isoformat()
    if isinstance(out.get('created_at'), datetime):
        out['created_at'] = out['created_at'].isoformat()
    return out


def _parse_from_mongo(doc: dict) -> dict:
    out = dict(doc)
    if isinstance(out.get('Timestamp'), str):
        try:
            out['Timestamp'] = datetime.fromisoformat(out['Timestamp'])
        except Exception:
            pass
    if isinstance(out.get('created_at'), str):
        try:
            out['created_at'] = datetime.fromisoformat(out['created_at'])
        except Exception:
            pass
    return out


# ============ ROUTES ============

@api_router.get("/")
async def root():
    return {
        "app": "Automantra POS",
        "razorpay_enabled": razorpay_client is not None,
    }


@api_router.get("/config")
async def config():
    return {
        "razorpay_enabled": razorpay_client is not None,
        "razorpay_key_id": RAZORPAY_KEY_ID if razorpay_client else None,
    }


# ---- Customers ----

@api_router.post("/customers", response_model=Customer)
async def create_customer(payload: CustomerCreate):
    existing = await db.customers.find_one({"customer_id": payload.customer_id}, {"_id": 0})
    if existing:
        return Customer(**_parse_from_mongo(existing))
    cust = Customer(**payload.model_dump())
    await db.customers.insert_one(_serialize_for_mongo(cust.model_dump()))
    return cust


@api_router.get("/customers/{customer_id}", response_model=Customer)
async def get_customer(customer_id: str):
    doc = await db.customers.find_one({"customer_id": customer_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Customer not found")
    return Customer(**_parse_from_mongo(doc))


@api_router.get("/customers", response_model=List[Customer])
async def list_customers(q: Optional[str] = Query(None)):
    query = {}
    if q:
        query = {"customer_id": {"$regex": q, "$options": "i"}}
    docs = await db.customers.find(query, {"_id": 0}).to_list(500)
    return [Customer(**_parse_from_mongo(d)) for d in docs]


# ---- Transactions ----

@api_router.post("/transactions", response_model=Transaction)
async def create_transaction(payload: TransactionCreate):
    if payload.Amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than 0")

    # Auto-upsert customer record so every transaction has a customer reference
    existing_customer = await db.customers.find_one({"customer_id": payload.Customer_ID}, {"_id": 0})
    if not existing_customer:
        cust = Customer(customer_id=payload.Customer_ID)
        await db.customers.insert_one(_serialize_for_mongo(cust.model_dump()))

    tx = Transaction(**payload.model_dump(), Status='Pending')
    await db.transactions.insert_one(_serialize_for_mongo(tx.model_dump()))
    return tx


@api_router.post("/transactions/{tx_id}/complete", response_model=Transaction)
async def complete_transaction(tx_id: str):
    """Mark a transaction as completed. Used by mock mode + by UPI/Split flows after confirmation."""
    doc = await db.transactions.find_one({"id": tx_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Transaction not found")
    await db.transactions.update_one({"id": tx_id}, {"$set": {"Status": "Completed"}})
    doc["Status"] = "Completed"
    return Transaction(**_parse_from_mongo(doc))


@api_router.post("/transactions/{tx_id}/status", response_model=Transaction)
async def update_transaction_status(tx_id: str, payload: TransactionStatusUpdate):
    doc = await db.transactions.find_one({"id": tx_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Transaction not found")
    await db.transactions.update_one({"id": tx_id}, {"$set": {"Status": payload.Status}})
    doc["Status"] = payload.Status
    return Transaction(**_parse_from_mongo(doc))


@api_router.get("/transactions", response_model=List[Transaction])
async def list_transactions(
    customer_id: Optional[str] = Query(None),
    business_entity: Optional[str] = Query(None),
    limit: int = Query(200, le=1000),
):
    query = {}
    if customer_id:
        query["Customer_ID"] = customer_id
    if business_entity:
        query["Business_Entity"] = business_entity
    docs = await db.transactions.find(query, {"_id": 0}).sort("Timestamp", -1).to_list(limit)
    return [Transaction(**_parse_from_mongo(d)) for d in docs]


@api_router.get("/transactions/summary")
async def transactions_summary():
    docs = await db.transactions.find({}, {"_id": 0}).to_list(5000)
    total_amount = sum(float(d.get('Amount', 0)) for d in docs if d.get('Status') == 'Completed')
    by_entity = {}
    by_method = {}
    for d in docs:
        if d.get('Status') != 'Completed':
            continue
        by_entity[d['Business_Entity']] = by_entity.get(d['Business_Entity'], 0) + float(d.get('Amount', 0))
        by_method[d['Payment_Method']] = by_method.get(d['Payment_Method'], 0) + float(d.get('Amount', 0))
    return {
        "count": len(docs),
        "completed_count": sum(1 for d in docs if d.get('Status') == 'Completed'),
        "total_collected": round(total_amount, 2),
        "by_entity": by_entity,
        "by_method": by_method,
    }


# ---- Vendors ----

import re as _re


def _validate_ifsc(code: str) -> str:
    code = (code or '').strip().upper()
    if not _re.match(IFSC_REGEX, code):
        raise HTTPException(status_code=400, detail="Invalid IFSC code (expected format: 4 letters + 0 + 6 alphanumeric, e.g. HDFC0001234)")
    return code


def _normalize_vendor_payload(payload: VendorCreate) -> dict:
    data = payload.model_dump()
    data['IFSC_Code'] = _validate_ifsc(data.get('IFSC_Code', ''))
    data['Vendor_Name'] = data['Vendor_Name'].strip()
    data['Bank_Name'] = (data.get('Bank_Name') or '').strip()
    data['Account_Number'] = data['Account_Number'].strip()
    data['Vendor_Phone'] = data['Vendor_Phone'].strip()
    if not data['Vendor_Name']:
        raise HTTPException(status_code=400, detail="Vendor name is required")
    if not data['Bank_Name']:
        raise HTTPException(status_code=400, detail="Bank name is required")
    if not data['Account_Number']:
        raise HTTPException(status_code=400, detail="Account number is required")
    if not data['Vendor_Phone']:
        raise HTTPException(status_code=400, detail="Vendor phone is required")
    return data


@api_router.post("/vendors", response_model=Vendor)
async def create_vendor(payload: VendorCreate):
    data = _normalize_vendor_payload(payload)
    vendor = Vendor(**data)
    await db.vendors.insert_one(_serialize_for_mongo(vendor.model_dump()))
    return vendor


@api_router.get("/vendors", response_model=List[Vendor])
async def list_vendors(associated_entity: Optional[str] = Query(None)):
    query = {}
    if associated_entity:
        query["Associated_Entity"] = associated_entity
    docs = await db.vendors.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Vendor(**_parse_from_mongo(d)) for d in docs]


@api_router.put("/vendors/{vendor_id}", response_model=Vendor)
async def update_vendor(vendor_id: str, payload: VendorCreate):
    existing = await db.vendors.find_one({"id": vendor_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Vendor not found")
    data = _normalize_vendor_payload(payload)
    await db.vendors.update_one({"id": vendor_id}, {"$set": data})
    merged = {**existing, **data}
    return Vendor(**_parse_from_mongo(merged))


@api_router.delete("/vendors/{vendor_id}")
async def delete_vendor(vendor_id: str):
    res = await db.vendors.delete_one({"id": vendor_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Vendor not found")
    return {"ok": True}


# ---- Razorpay (optional) ----

class RazorpayOrderRequest(BaseModel):
    transaction_id: str


@api_router.post("/razorpay/order")
async def create_razorpay_order(payload: RazorpayOrderRequest):
    if not razorpay_client:
        raise HTTPException(status_code=503, detail="Razorpay is not configured on this server")
    doc = await db.transactions.find_one({"id": payload.transaction_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Transaction not found")
    order = razorpay_client.order.create({
        "amount": int(round(float(doc['Amount']) * 100)),
        "currency": "INR",
        "receipt": payload.transaction_id[:40],
        "payment_capture": 1,
    })
    await db.transactions.update_one(
        {"id": payload.transaction_id},
        {"$set": {"razorpay_order_id": order["id"]}},
    )
    return {"order_id": order["id"], "amount": order["amount"], "currency": order["currency"], "key_id": RAZORPAY_KEY_ID}


class RazorpayVerifyRequest(BaseModel):
    transaction_id: str
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


@api_router.post("/razorpay/verify")
async def verify_razorpay(payload: RazorpayVerifyRequest):
    if not razorpay_client:
        raise HTTPException(status_code=503, detail="Razorpay is not configured on this server")
    try:
        razorpay_client.utility.verify_payment_signature({
            'razorpay_order_id': payload.razorpay_order_id,
            'razorpay_payment_id': payload.razorpay_payment_id,
            'razorpay_signature': payload.razorpay_signature,
        })
    except Exception:
        await db.transactions.update_one(
            {"id": payload.transaction_id},
            {"$set": {"Status": "Failed"}},
        )
        raise HTTPException(status_code=400, detail="Signature verification failed")
    await db.transactions.update_one(
        {"id": payload.transaction_id},
        {"$set": {
            "Status": "Completed",
            "razorpay_order_id": payload.razorpay_order_id,
            "razorpay_payment_id": payload.razorpay_payment_id,
        }},
    )
    return {"ok": True}


# ---- Razorpay Dynamic UPI QR Code (POS in-app flow) ----

class RazorpayQrRequest(BaseModel):
    transaction_id: str


@api_router.post("/razorpay/qr")
async def create_razorpay_qr(payload: RazorpayQrRequest):
    """Create a single-use, fixed-amount UPI QR via Razorpay QR Codes API.

    Reference: https://razorpay.com/docs/api/qr-codes/
    """
    if not razorpay_client:
        raise HTTPException(status_code=503, detail="Razorpay is not configured on this server")
    doc = await db.transactions.find_one({"id": payload.transaction_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Transaction not found")

    amount_paise = int(round(float(doc['Amount']) * 100))
    # close_by must be a unix timestamp in the future; give 15 minutes window
    close_by = int(datetime.now(timezone.utc).timestamp()) + 15 * 60

    try:
        qr = razorpay_client.qrcode.create({
            "type": "upi_qr",
            "name": f"Automantra · {doc['Business_Entity']}",
            "usage": "single_use",
            "fixed_amount": True,
            "payment_amount": amount_paise,
            "description": f"POS payment for {doc['Customer_ID']}",
            "close_by": close_by,
            "notes": {
                "transaction_id": payload.transaction_id,
                "customer_id": doc['Customer_ID'],
                "business_entity": doc['Business_Entity'],
            },
        })
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Razorpay QR create failed: {exc}")

    await db.transactions.update_one(
        {"id": payload.transaction_id},
        {"$set": {"razorpay_qr_id": qr.get("id")}},
    )
    return {
        "qr_id": qr.get("id"),
        "image_url": qr.get("image_url"),
        "payment_amount": qr.get("payment_amount"),
        "status": qr.get("status"),
        "close_by": qr.get("close_by"),
    }


@api_router.get("/razorpay/qr/{qr_id}/status")
async def get_razorpay_qr_status(qr_id: str):
    """Poll QR status. Returns paid=True once Razorpay confirms full payment.

    Frontend should poll this every 3s. When paid, the tagged transaction is
    auto-marked Completed on the backend (idempotent).
    """
    if not razorpay_client:
        raise HTTPException(status_code=503, detail="Razorpay is not configured on this server")
    try:
        qr = razorpay_client.qrcode.fetch(qr_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Razorpay QR fetch failed: {exc}")

    payment_amount = int(qr.get("payment_amount") or 0)
    received = int(qr.get("payments_amount_received") or 0)
    qr_status = qr.get("status")  # 'active' | 'closed'
    paid = received >= payment_amount > 0

    tx_doc = await db.transactions.find_one({"razorpay_qr_id": qr_id}, {"_id": 0})
    if paid and tx_doc and tx_doc.get("Status") != "Completed":
        # Extract latest payment_id if available
        payment_id = None
        try:
            payments = razorpay_client.qrcode.fetch_all_payments(qr_id)
            items = payments.get("items") or []
            if items:
                payment_id = items[0].get("id")
        except Exception:
            pass
        await db.transactions.update_one(
            {"razorpay_qr_id": qr_id},
            {"$set": {
                "Status": "Completed",
                "razorpay_payment_id": payment_id,
            }},
        )
        tx_doc["Status"] = "Completed"
        if payment_id:
            tx_doc["razorpay_payment_id"] = payment_id

    return {
        "qr_id": qr_id,
        "qr_status": qr_status,
        "paid": paid,
        "payment_amount": payment_amount,
        "payments_amount_received": received,
        "transaction": Transaction(**_parse_from_mongo(tx_doc)).model_dump() if tx_doc else None,
    }


@api_router.post("/razorpay/qr/{qr_id}/close")
async def close_razorpay_qr(qr_id: str):
    if not razorpay_client:
        raise HTTPException(status_code=503, detail="Razorpay is not configured on this server")
    try:
        razorpay_client.qrcode.close(qr_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Razorpay QR close failed: {exc}")
    # Mark tagged transaction Failed if still pending
    tx_doc = await db.transactions.find_one({"razorpay_qr_id": qr_id}, {"_id": 0})
    if tx_doc and tx_doc.get("Status") == "Pending":
        await db.transactions.update_one(
            {"razorpay_qr_id": qr_id},
            {"$set": {"Status": "Failed"}},
        )
    return {"ok": True}


# ---- Razorpay webhook (more reliable than polling in production) ----

@api_router.post("/razorpay/webhook")
async def razorpay_webhook(request: Request):
    """Receives `qr_code.credited` events from Razorpay and marks the matching
    transaction Completed. Configure the webhook URL in the Razorpay Dashboard
    with event `qr_code.credited` (and optionally `payment.captured`).
    """
    if not razorpay_client:
        raise HTTPException(status_code=503, detail="Razorpay is not configured on this server")
    payload_bytes = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")
    webhook_secret = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "")
    if webhook_secret:
        try:
            razorpay_client.utility.verify_webhook_signature(
                payload_bytes.decode(), signature, webhook_secret,
            )
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid webhook signature")

    import json as _json
    try:
        event = _json.loads(payload_bytes.decode())
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid payload")

    event_type = event.get("event", "")
    if event_type in ("qr_code.credited", "payment.captured"):
        qr_entity = (event.get("payload") or {}).get("qr_code", {}).get("entity") or {}
        payment_entity = (event.get("payload") or {}).get("payment", {}).get("entity") or {}
        qr_id = qr_entity.get("id") or payment_entity.get("notes", {}).get("qr_id")
        if qr_id:
            tx_doc = await db.transactions.find_one({"razorpay_qr_id": qr_id}, {"_id": 0})
            if tx_doc:
                await db.transactions.update_one(
                    {"razorpay_qr_id": qr_id},
                    {"$set": {
                        "Status": "Completed",
                        "razorpay_payment_id": payment_entity.get("id"),
                    }},
                )
    return {"ok": True}


# ---- Gupshup WhatsApp integration ----

import httpx as _httpx
import json as _json_gs

GUPSHUP_API_KEY = os.environ.get('GUPSHUP_API_KEY', '').strip()
GUPSHUP_APP_NAME = os.environ.get('GUPSHUP_APP_NAME', '').strip()
GUPSHUP_BOT_PHONE = os.environ.get('GUPSHUP_BOT_PHONE', '').strip()
PERSONAL_PHONE = os.environ.get('PERSONAL_PHONE', '').strip()
ACCOUNTANT_PHONE = os.environ.get('ACCOUNTANT_PHONE', '').strip()

GUPSHUP_SEND_URL = "https://api.gupshup.io/wa/api/v1/msg"

_PAY_RE = _re.compile(
    r'^\s*pay\s+(?:₹|rs\.?\s*|inr\s*)?([\d,]+(?:\.\d+)?)\s+to\s+(.+?)\s*$',
    _re.IGNORECASE,
)


def _normalize_phone(value: str) -> str:
    """Normalize to digits-only E.164 without '+' (e.g., '919119311458')."""
    if not value:
        return ""
    digits = _re.sub(r'[^\d]', '', value)
    # If it starts with a 10-digit Indian number, prefix '91'
    if len(digits) == 10:
        digits = "91" + digits
    return digits


def _parse_pay_command(text: str):
    """Returns (amount: float, vendor: str) or None."""
    if not text:
        return None
    m = _PAY_RE.match(text)
    if not m:
        return None
    raw_amount = m.group(1).replace(",", "")
    try:
        amount = float(raw_amount)
    except ValueError:
        return None
    vendor = m.group(2).strip().strip(".").strip()
    if not vendor or amount <= 0:
        return None
    return amount, vendor


async def _gupshup_send_text(destination: str, text: str) -> dict:
    """Send a plain-text WhatsApp message via Gupshup. Returns Gupshup JSON
    (or {'error': ...}).

    Docs: https://docs.gupshup.io/reference/send-message
    Endpoint: POST https://api.gupshup.io/sm/api/v1/msg
    """
    if not (GUPSHUP_API_KEY and GUPSHUP_BOT_PHONE):
        return {"error": "Gupshup is not configured (missing GUPSHUP_API_KEY or GUPSHUP_BOT_PHONE)"}
    dest = _normalize_phone(destination)
    if not dest:
        return {"error": "invalid destination"}
    form = {
        "channel": "whatsapp",
        "source": _normalize_phone(GUPSHUP_BOT_PHONE),
        "destination": dest,
        "message": _json_gs.dumps({"type": "text", "text": text}),
    }
    if GUPSHUP_APP_NAME:
        form["src.name"] = GUPSHUP_APP_NAME
    headers = {
        "apikey": GUPSHUP_API_KEY,
        "Content-Type": "application/x-www-form-urlencoded",
    }
    try:
        async with _httpx.AsyncClient(timeout=15) as hc:
            resp = await hc.post(GUPSHUP_SEND_URL, data=form, headers=headers)
        try:
            body = resp.json()
        except Exception:
            body = {"raw": resp.text}
        body["_http_status"] = resp.status_code
        return body
    except Exception as exc:
        return {"error": f"gupshup request failed: {exc}"}


class WhatsappApprovalRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    accountant_phone: str
    vendor: str
    amount: float
    raw_text: str
    status: Literal['pending', 'approved', 'rejected'] = 'pending'
    approval_reply_from: Optional[str] = None
    approval_reply_text: Optional[str] = None
    gupshup_send_response: Optional[dict] = None
    payout_response: Optional[dict] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    responded_at: Optional[datetime] = None


# ---- Vendor payout execution (Cashfree Payouts — KYC pending) ----

async def executeCashfreePayout(amount: float, vendor: str) -> dict:
    """Execute a vendor payout via Cashfree Payouts.

    Currently a DRY-RUN STUB — Cashfree KYC is pending. Wire the real
    `https://payout-api.cashfree.com/payout/v1/requestTransfer` call here
    once credentials are in place. Until then this just logs to the server
    console and returns a mock response so the upstream WhatsApp flow is
    fully exercised end-to-end.
    """
    logger.info("[MOCK PAYOUT TRIGGERED] \u20b9%s to %s", f"{amount:g}", vendor)
    return {
        "mode": "dry_run",
        "ok": True,
        "amount": amount,
        "vendor": vendor,
        "note": "Cashfree API pending KYC — payout was logged only.",
    }


@api_router.get("/whatsapp/config")
async def whatsapp_config():
    """Report which env vars are set (without revealing secrets)."""
    return {
        "gupshup_configured": bool(GUPSHUP_API_KEY and GUPSHUP_BOT_PHONE),
        "app_name": GUPSHUP_APP_NAME or None,
        "bot_phone": _normalize_phone(GUPSHUP_BOT_PHONE) or None,
        "personal_phone": _normalize_phone(PERSONAL_PHONE) or None,
        "accountant_phone": _normalize_phone(ACCOUNTANT_PHONE) or None,
    }


@api_router.post("/whatsapp-webhook")
async def whatsapp_webhook(request: Request):
    """Gupshup inbound webhook.

    Handles TWO payload shapes Gupshup may send:
    1) Legacy Gupshup shape:
       { type:"message", payload:{ type:"text", payload:{text}, sender:{phone} } }
    2) Meta WhatsApp Cloud API shape (used by Gupshup's newer /wa/api platform):
       { entry:[{ changes:[{ field:"messages",
          value:{ contacts:[{wa_id}], messages:[{from, text:{body}, type:"text"}] } }]}]}
    """
    try:
        body = await request.json()
    except Exception:
        return {"ok": True, "ignored": "invalid_json"}

    # Always log the raw event
    await db.whatsapp_events.insert_one({
        "id": str(uuid.uuid4()),
        "received_at": datetime.now(timezone.utc).isoformat(),
        "body": body,
    })

    if not isinstance(body, dict):
        return {"ok": True}

    # --- Extract text + sender phone from either payload shape -----------------
    text = ""
    sender_phone = ""

    # Shape 2: Meta Cloud API (check first since it's the current Gupshup default)
    if isinstance(body.get("entry"), list) and body["entry"]:
        try:
            changes = body["entry"][0].get("changes") or []
            if changes:
                value = changes[0].get("value") or {}
                msgs = value.get("messages") or []
                if msgs and msgs[0].get("type") == "text":
                    text = (msgs[0].get("text") or {}).get("body", "").strip()
                    sender_phone = _normalize_phone(msgs[0].get("from", ""))
                # Status events (delivery, read, failed) have no `messages` key — ignore silently
        except Exception:
            pass

    # Shape 1: Legacy
    if not text and body.get("type") == "message":
        payload = body.get("payload") or {}
        if payload.get("type") == "text":
            inner = payload.get("payload") or {}
            text = (inner.get("text") or "").strip()
            sender_phone = _normalize_phone((payload.get("sender") or {}).get("phone", ""))

    if not text or not sender_phone:
        return {"ok": True, "ignored": "no_text_or_sender"}

    accountant = _normalize_phone(ACCOUNTANT_PHONE)
    personal = _normalize_phone(PERSONAL_PHONE)

    # --- Branch 1: accountant → Pay command ----------------------------------
    if accountant and sender_phone == accountant:
        parsed = _parse_pay_command(text)
        if not parsed:
            return {"ok": True, "skipped": "not a pay command", "text": text}
        amount, vendor = parsed

        approval = WhatsappApprovalRequest(
            accountant_phone=sender_phone,
            vendor=vendor,
            amount=amount,
            raw_text=text,
        )

        out_text = f"Approval Request: 🟢 Pay ₹{amount:g} to {vendor}. Reply YES to execute."
        send_resp = await _gupshup_send_text(personal or "", out_text) if personal else {"error": "PERSONAL_PHONE not configured"}

        approval_dict = approval.model_dump()
        approval_dict["gupshup_send_response"] = send_resp
        approval_dict["created_at"] = approval_dict["created_at"].isoformat()
        await db.whatsapp_approvals.insert_one(approval_dict)

        return {
            "ok": True,
            "parsed": {"amount": amount, "vendor": vendor},
            "outgoing": send_resp,
            "approval_id": approval.id,
        }

    # --- Branch 2: owner (personal phone) → YES/NO ---------------------------
    if personal and sender_phone == personal and text.upper().strip() in ("YES", "Y", "NO", "N"):
        decision = "approved" if text.upper().strip() in ("YES", "Y") else "rejected"
        latest = await db.whatsapp_approvals.find_one(
            {"status": "pending"},
            {"_id": 0},
            sort=[("created_at", -1)],
        )
        if latest:
            await db.whatsapp_approvals.update_one(
                {"id": latest["id"]},
                {"$set": {
                    "status": decision,
                    "approval_reply_from": sender_phone,
                    "approval_reply_text": text,
                    "responded_at": datetime.now(timezone.utc).isoformat(),
                }},
            )
            if decision == "approved":
                # Trigger the (mocked) payout. Logs to server console.
                payout_result = await executeCashfreePayout(latest["amount"], latest["vendor"])
                await db.whatsapp_approvals.update_one(
                    {"id": latest["id"]},
                    {"$set": {"payout_response": payout_result}},
                )
                ack = (
                    f"\u2705 Payment of \u20b9{latest['amount']:g} to {latest['vendor']} "
                    f"approved and logged. (Dry Run Mode - Cashfree API Pending)"
                )
                accountant_msg = (
                    f"\u2705 The boss has approved the payment of \u20b9{latest['amount']:g} "
                    f"to {latest['vendor']}."
                )
            else:
                ack = f"Cancelled: \u20b9{latest['amount']:g} to {latest['vendor']}."
                accountant_msg = (
                    f"\u274c Rejected by owner: \u20b9{latest['amount']:g} "
                    f"to {latest['vendor']}. Do not proceed."
                )
            await _gupshup_send_text(sender_phone, ack)
            if accountant:
                await _gupshup_send_text(accountant, accountant_msg)
            return {"ok": True, "decision": decision, "approval_id": latest["id"]}
        return {"ok": True, "skipped": "no pending approval"}

    return {"ok": True, "skipped": "sender not allowlisted", "sender": sender_phone, "text": text}


@api_router.get("/whatsapp-approvals", response_model=List[WhatsappApprovalRequest])
async def list_whatsapp_approvals(limit: int = Query(50, le=500)):
    docs = await db.whatsapp_approvals.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    out = []
    for d in docs:
        # parse dates
        for k in ("created_at", "responded_at"):
            v = d.get(k)
            if isinstance(v, str):
                try:
                    d[k] = datetime.fromisoformat(v)
                except Exception:
                    pass
        out.append(WhatsappApprovalRequest(**d))
    return out


class WhatsappTestSend(BaseModel):
    to: str
    text: str


@api_router.post("/whatsapp-test-send")
async def whatsapp_test_send(payload: WhatsappTestSend):
    """Dev helper: send a text from the bot to an arbitrary number so you can
    verify your Gupshup key/app/source setup without waiting for the accountant
    to message in."""
    resp = await _gupshup_send_text(payload.to, payload.text)
    return {"ok": True, "response": resp}


# ============ APP ============

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
)
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()