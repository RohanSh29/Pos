import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
    CreditCard,
    Smartphone,
    SplitSquareHorizontal,
    Delete,
} from "lucide-react";
import { toast } from "sonner";
import {
    createTransaction,
    completeTransaction,
    updateTransactionStatus,
    getConfig,
    createRazorpayOrder,
    verifyRazorpay,
} from "@/lib/api";
import SplitPaymentDialog from "@/components/SplitPaymentDialog";
import SuccessDialog from "@/components/SuccessDialog";

const ENTITIES = ["Automantra Pitstop", "Premium Services"];

const formatINR = (n) =>
    new Intl.NumberFormat("en-IN", {
        maximumFractionDigits: 2,
    }).format(Number(n || 0));

const formatAmountStr = (s) => {
    if (!s) return "0";
    const [intPart, decPart] = s.split(".");
    const intNum = parseInt(intPart || "0", 10);
    const grouped = new Intl.NumberFormat("en-IN").format(
        isNaN(intNum) ? 0 : intNum,
    );
    return decPart !== undefined ? `${grouped}.${decPart}` : grouped;
};

export default function PaymentScreen() {
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        if (!location.state?.customerId) {
            navigate("/", { replace: true });
        }
    }, [location.state, navigate]);

    const customerId = location.state?.customerId || "";

    const [entity, setEntity] = useState(ENTITIES[0]);
    const [amountStr, setAmountStr] = useState("0");
    const [razorpayEnabled, setRazorpayEnabled] = useState(false);
    const [razorpayKey, setRazorpayKey] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [splitOpen, setSplitOpen] = useState(false);
    const [success, setSuccess] = useState(null);

    useEffect(() => {
        getConfig()
            .then((c) => {
                setRazorpayEnabled(!!c.razorpay_enabled);
                setRazorpayKey(c.razorpay_key_id || null);
            })
            .catch(() => {});
    }, []);

    useEffect(() => {
        if (razorpayEnabled && !window.Razorpay) {
            const s = document.createElement("script");
            s.src = "https://checkout.razorpay.com/v1/checkout.js";
            s.async = true;
            document.body.appendChild(s);
        }
    }, [razorpayEnabled]);

    const amountNum = useMemo(() => {
        const parsed = parseFloat(amountStr || "0");
        return Number.isFinite(parsed) ? parsed : 0;
    }, [amountStr]);

    const pressKey = (key) => {
        setAmountStr((prev) => {
            if (key === "clear") return "0";
            if (key === "back") {
                if (prev.length <= 1) return "0";
                return prev.slice(0, -1);
            }
            if (key === ".") {
                if (prev.includes(".")) return prev;
                return prev + ".";
            }
            if (prev === "0") return key;
            if (prev.replace(".", "").length >= 9) return prev;
            if (prev.includes(".")) {
                const [, dec] = prev.split(".");
                if ((dec || "").length >= 2) return prev;
            }
            return prev + key;
        });
    };

    const guardAmount = () => {
        if (!amountNum || amountNum <= 0) {
            toast.error("Enter an amount first");
            return false;
        }
        return true;
    };

    const recordTransaction = async (method, extra = {}) => {
        return createTransaction({
            Customer_ID: customerId,
            Business_Entity: entity,
            Amount: amountNum,
            Payment_Method: method,
            ...extra,
        });
    };

    const handleCardEDC = async () => {
        if (!guardAmount()) return;
        setProcessing(true);
        try {
            const tx = await recordTransaction("Card (EDC)");
            await completeTransaction(tx.id);
            setSuccess({ ...tx, Status: "Completed" });
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Failed to record transaction");
        } finally {
            setProcessing(false);
        }
    };

    const handleUPI = async () => {
        if (!guardAmount()) return;
        setProcessing(true);
        try {
            const tx = await recordTransaction("UPI");

            if (razorpayEnabled && window.Razorpay) {
                const order = await createRazorpayOrder(tx.id);
                const rzp = new window.Razorpay({
                    key: order.key_id || razorpayKey,
                    amount: order.amount,
                    currency: order.currency,
                    order_id: order.order_id,
                    name: entity,
                    description: `Customer ${customerId}`,
                    theme: { color: "#FF7B00" },
                    method: { upi: true },
                    handler: async (resp) => {
                        try {
                            await verifyRazorpay({
                                transaction_id: tx.id,
                                razorpay_order_id: resp.razorpay_order_id,
                                razorpay_payment_id: resp.razorpay_payment_id,
                                razorpay_signature: resp.razorpay_signature,
                            });
                            setSuccess({ ...tx, Status: "Completed" });
                        } catch (err) {
                            toast.error("Payment verification failed");
                        }
                    },
                    modal: {
                        ondismiss: async () => {
                            await updateTransactionStatus(tx.id, "Failed");
                        },
                    },
                });
                rzp.open();
            } else {
                await completeTransaction(tx.id);
                setSuccess({ ...tx, Status: "Completed" });
            }
        } catch (e) {
            toast.error(e?.response?.data?.detail || "UPI flow failed");
        } finally {
            setProcessing(false);
        }
    };

    const handleSplit = () => {
        if (!guardAmount()) return;
        setSplitOpen(true);
    };

    const onSplitConfirm = async ({ cardAmount, upiAmount }) => {
        setSplitOpen(false);
        setProcessing(true);
        try {
            const tx = await recordTransaction("Split Payment", {
                split_card_amount: cardAmount,
                split_upi_amount: upiAmount,
            });
            await completeTransaction(tx.id);
            setSuccess({ ...tx, Status: "Completed" });
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Split payment failed");
        } finally {
            setProcessing(false);
        }
    };

    const resetForNext = () => {
        setSuccess(null);
        setAmountStr("0");
        navigate("/");
    };

    const keypadKeys = [
        "1",
        "2",
        "3",
        "4",
        "5",
        "6",
        "7",
        "8",
        "9",
        ".",
        "0",
        "back",
    ];

    return (
        <section
            data-testid="payment-screen"
            className="flex-1 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-0"
        >
            {/* LEFT: customer + entity + total + actions */}
            <div className="flex flex-col px-8 lg:px-12 py-8 lg:py-10 gap-7 lg:border-r lg:border-white/10">
                {/* Customer tag */}
                <div
                    data-testid="customer-tag"
                    className="flex items-center justify-between border border-white/10 bg-[#0f0f0f] px-5 h-14"
                >
                    <div className="text-[10px] uppercase tracking-[0.3em] text-[#8A8A8A]">
                        Payment tagged to
                    </div>
                    <div
                        className="font-display font-bold text-white text-lg tracking-wider"
                        data-testid="customer-id-display"
                    >
                        {customerId}
                    </div>
                </div>

                {/* Entity toggle */}
                <div>
                    <div className="text-[10px] uppercase tracking-[0.3em] text-[#8A8A8A] mb-2">
                        Business Entity
                    </div>
                    <div
                        className="flex p-1 bg-[#121212] border border-white/10"
                        data-testid="entity-toggle"
                        role="tablist"
                    >
                        {ENTITIES.map((opt) => {
                            const active = entity === opt;
                            return (
                                <button
                                    key={opt}
                                    role="tab"
                                    aria-selected={active}
                                    data-testid={`entity-${opt.toLowerCase().replace(/\s+/g, "-")}`}
                                    onClick={() => setEntity(opt)}
                                    className={`flex-1 h-12 text-xs uppercase font-bold tracking-[0.2em] transition-colors ${
                                        active
                                            ? "bg-[#1A1A1A] text-white border-b-2 border-[#FF7B00]"
                                            : "text-[#8A8A8A] hover:text-white"
                                    }`}
                                >
                                    {opt}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Total Due */}
                <div>
                    <div className="text-[10px] uppercase tracking-[0.3em] text-[#8A8A8A]">
                        Total Due
                    </div>
                    <div
                        data-testid="total-due-display"
                        className="font-display text-7xl lg:text-8xl font-black tracking-tighter text-white amber-glow mt-2 leading-none break-all"
                    >
                        <span className="text-[#FF7B00] text-5xl align-top mr-2 font-bold">
                            ₹
                        </span>
                        {formatAmountStr(amountStr)}
                    </div>
                    <div className="amber-divider mt-4" />
                </div>

                {/* Action buttons */}
                <div className="flex flex-col gap-3 mt-auto">
                    <button
                        data-testid="pay-card-button"
                        onClick={handleCardEDC}
                        disabled={processing}
                        className="h-16 w-full bg-[#FF7B00] text-black font-display font-black text-lg uppercase tracking-[0.2em] flex items-center justify-center gap-3 active:scale-[0.98] transition-transform disabled:opacity-60"
                    >
                        <CreditCard className="h-5 w-5" strokeWidth={2.5} />
                        Pay via Card (EDC)
                    </button>
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            data-testid="pay-upi-button"
                            onClick={handleUPI}
                            disabled={processing}
                            className="h-16 bg-[#121212] border border-white/10 text-white font-display font-bold text-base uppercase tracking-[0.15em] flex items-center justify-center gap-2 hover:bg-white/5 active:scale-[0.98] transition disabled:opacity-60"
                        >
                            <Smartphone className="h-5 w-5 text-[#FF7B00]" />
                            Pay via UPI
                        </button>
                        <button
                            data-testid="pay-split-button"
                            onClick={handleSplit}
                            disabled={processing}
                            className="h-16 bg-[#121212] border border-white/10 text-white font-display font-bold text-base uppercase tracking-[0.15em] flex items-center justify-center gap-2 hover:bg-white/5 active:scale-[0.98] transition disabled:opacity-60"
                        >
                            <SplitSquareHorizontal
                                className="h-5 w-5 text-[#FF7B00]"
                            />
                            Split Payment
                        </button>
                    </div>
                    {!razorpayEnabled && (
                        <div
                            data-testid="mock-mode-notice"
                            className="text-[10px] text-[#8A8A8A] uppercase tracking-[0.25em] text-center pt-1"
                        >
                            Mock mode · Razorpay keys not configured
                        </div>
                    )}
                </div>
            </div>

            {/* RIGHT: Keypad */}
            <div className="flex flex-col">
                <div className="px-8 lg:px-12 pt-8 lg:pt-10 pb-3 flex items-center justify-between border-t lg:border-t-0 border-white/10">
                    <div className="text-[10px] uppercase tracking-[0.3em] text-[#8A8A8A]">
                        Numerical Keypad
                    </div>
                    <button
                        data-testid="keypad-clear"
                        onClick={() => pressKey("clear")}
                        className="text-[10px] uppercase tracking-[0.25em] font-bold text-[#FF7B00] hover:text-[#FF9533] transition"
                    >
                        Clear
                    </button>
                </div>
                <div
                    className="grid grid-cols-3 flex-1 border-t border-white/10"
                    data-testid="keypad"
                >
                    {keypadKeys.map((k) => {
                        const label =
                            k === "back" ? <Delete className="h-8 w-8" /> : k;
                        const testIdKey =
                            k === "back" ? "backspace" : k === "." ? "dot" : k;
                        return (
                            <button
                                key={k}
                                data-testid={`keypad-${testIdKey}`}
                                onClick={() => pressKey(k)}
                                className={`keypad-cell min-h-24 flex items-center justify-center text-5xl lg:text-6xl font-display font-medium text-white active:bg-[#FF7B00]/20 hover:bg-white/5 transition-colors ${
                                    k === "back" ? "text-[#FF7B00]" : ""
                                }`}
                            >
                                {label}
                            </button>
                        );
                    })}
                </div>
            </div>

            <SplitPaymentDialog
                open={splitOpen}
                total={amountNum}
                onClose={() => setSplitOpen(false)}
                onConfirm={onSplitConfirm}
            />
            <SuccessDialog tx={success} onClose={resetForNext} />
        </section>
    );
}
