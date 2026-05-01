"""Backend tests for Automantra POS."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://speed-invoice-2.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def s():
    return requests.Session()


# --- Config ---
def test_config_has_razorpay_flag(s):
    r = s.get(f"{API}/config")
    assert r.status_code == 200
    j = r.json()
    assert "razorpay_enabled" in j
    assert j["razorpay_enabled"] is False  # mock mode expected


# --- Customers ---
def test_customer_create_get_404(s):
    cid = "TEST_KA01TEST9999"
    r = s.post(f"{API}/customers", json={"customer_id": cid, "name": "TEST_user"})
    assert r.status_code == 200
    assert r.json()["customer_id"] == cid

    r2 = s.get(f"{API}/customers/{cid}")
    assert r2.status_code == 200
    assert r2.json()["customer_id"] == cid

    r3 = s.get(f"{API}/customers/TEST_DOES_NOT_EXIST_XYZ")
    assert r3.status_code == 404


# --- Transactions ---
def test_transaction_amount_validation(s):
    r = s.post(f"{API}/transactions", json={
        "Customer_ID": "TEST_VAL", "Business_Entity": "Automantra Pitstop",
        "Amount": 0, "Payment_Method": "UPI"
    })
    assert r.status_code == 400


def test_transaction_create_complete_status(s):
    r = s.post(f"{API}/transactions", json={
        "Customer_ID": "TEST_TX1", "Business_Entity": "Automantra Pitstop",
        "Amount": 250.50, "Payment_Method": "Card (EDC)"
    })
    assert r.status_code == 200
    tx = r.json()
    assert tx["Status"] == "Pending"
    assert tx["Customer_ID"] == "TEST_TX1"
    assert tx["Amount"] == 250.50
    assert "Timestamp" in tx
    tx_id = tx["id"]

    r2 = s.post(f"{API}/transactions/{tx_id}/complete")
    assert r2.status_code == 200
    assert r2.json()["Status"] == "Completed"

    r3 = s.post(f"{API}/transactions/{tx_id}/status", json={"Status": "Failed"})
    assert r3.status_code == 200
    assert r3.json()["Status"] == "Failed"


def test_transaction_split_payment(s):
    r = s.post(f"{API}/transactions", json={
        "Customer_ID": "TEST_TX2", "Business_Entity": "Premium Services",
        "Amount": 500, "Payment_Method": "Split Payment",
        "split_card_amount": 300, "split_upi_amount": 200
    })
    assert r.status_code == 200
    j = r.json()
    assert j["split_card_amount"] == 300
    assert j["split_upi_amount"] == 200


def test_transaction_list_filters_and_sort(s):
    # Create 2 txns for filtering
    s.post(f"{API}/transactions", json={
        "Customer_ID": "TEST_FILT", "Business_Entity": "Premium Services",
        "Amount": 100, "Payment_Method": "UPI"
    })
    r = s.get(f"{API}/transactions", params={"customer_id": "TEST_FILT"})
    assert r.status_code == 200
    lst = r.json()
    assert len(lst) >= 1
    assert all(t["Customer_ID"] == "TEST_FILT" for t in lst)

    r2 = s.get(f"{API}/transactions", params={"business_entity": "Premium Services"})
    assert r2.status_code == 200
    assert all(t["Business_Entity"] == "Premium Services" for t in r2.json())

    # Sort desc by Timestamp
    r3 = s.get(f"{API}/transactions")
    ts = [t["Timestamp"] for t in r3.json()]
    assert ts == sorted(ts, reverse=True)


def test_transaction_summary(s):
    r = s.get(f"{API}/transactions/summary")
    assert r.status_code == 200
    j = r.json()
    for k in ("count", "completed_count", "total_collected", "by_entity", "by_method"):
        assert k in j


# --- Razorpay ---
def test_razorpay_order_503_when_unconfigured(s):
    r = s.post(f"{API}/razorpay/order", json={"transaction_id": "fake"})
    assert r.status_code == 503
