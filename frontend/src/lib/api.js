import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({
    baseURL: API,
    headers: { "Content-Type": "application/json" },
});

export const getConfig = () => api.get("/config").then((r) => r.data);

export const lookupCustomer = (customerId) =>
    api
        .get(`/customers/${encodeURIComponent(customerId)}`)
        .then((r) => r.data)
        .catch(() => null);

export const createTransaction = (payload) =>
    api.post("/transactions", payload).then((r) => r.data);

export const completeTransaction = (txId) =>
    api.post(`/transactions/${txId}/complete`).then((r) => r.data);

export const updateTransactionStatus = (txId, status) =>
    api
        .post(`/transactions/${txId}/status`, { Status: status })
        .then((r) => r.data);

export const listTransactions = (params = {}) =>
    api.get("/transactions", { params }).then((r) => r.data);

export const getSummary = () =>
    api.get("/transactions/summary").then((r) => r.data);

export const createRazorpayOrder = (transactionId) =>
    api.post("/razorpay/order", { transaction_id: transactionId }).then((r) => r.data);

export const verifyRazorpay = (payload) =>
    api.post("/razorpay/verify", payload).then((r) => r.data);

export const createRazorpayQr = (transactionId) =>
    api.post("/razorpay/qr", { transaction_id: transactionId }).then((r) => r.data);

export const fetchRazorpayQrStatus = (qrId) =>
    api.get(`/razorpay/qr/${qrId}/status`).then((r) => r.data);

export const closeRazorpayQr = (qrId) =>
    api.post(`/razorpay/qr/${qrId}/close`).then((r) => r.data);
