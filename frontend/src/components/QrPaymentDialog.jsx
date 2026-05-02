import React, { useEffect, useRef, useState } from "react";
import { X, Smartphone, Loader2, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api";

const formatINR = (n) =>
    new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(
        Number(n || 0),
    );

/**
 * QrPaymentDialog
 *
 * Displays a Razorpay dynamic UPI QR code and polls /api/razorpay/qr/{qr_id}/status
 * every 3 seconds until Razorpay reports `paid: true`. On success, the backend
 * already marks the transaction Completed; we surface the tx upstream via onPaid.
 *
 * Props:
 *   qr        - { qr_id, image_url, payment_amount }
 *   amount    - rupee amount (for display)
 *   customerId
 *   onPaid    - (transaction) => void
 *   onClose   - () => void   (user-cancelled)
 */
export default function QrPaymentDialog({
    qr,
    amount,
    customerId,
    onPaid,
    onClose,
}) {
    const [elapsed, setElapsed] = useState(0);
    const [paid, setPaid] = useState(false);
    const timerRef = useRef(null);
    const tickRef = useRef(null);
    const doneRef = useRef(false);

    useEffect(() => {
        if (!qr?.qr_id) return;
        doneRef.current = false;

        // Poll every 3s
        const poll = async () => {
            if (doneRef.current) return;
            try {
                const { data } = await api.get(
                    `/razorpay/qr/${qr.qr_id}/status`,
                );
                if (data?.paid) {
                    doneRef.current = true;
                    setPaid(true);
                    clearInterval(timerRef.current);
                    clearInterval(tickRef.current);
                    // brief victory pause before handing control back
                    setTimeout(() => onPaid(data.transaction), 900);
                }
            } catch (e) {
                // transient errors — keep polling
            }
        };
        timerRef.current = setInterval(poll, 3000);
        // Elapsed counter (visual)
        tickRef.current = setInterval(
            () => setElapsed((e) => e + 1),
            1000,
        );
        // Also fire one immediate poll so status is fresh
        poll();

        return () => {
            doneRef.current = true;
            clearInterval(timerRef.current);
            clearInterval(tickRef.current);
        };
    }, [qr?.qr_id, onPaid]);

    const handleCancel = async () => {
        doneRef.current = true;
        clearInterval(timerRef.current);
        clearInterval(tickRef.current);
        try {
            if (qr?.qr_id) await api.post(`/razorpay/qr/${qr.qr_id}/close`);
        } catch {
            /* ignore */
        }
        onClose();
    };

    if (!qr) return null;

    return (
        <div
            data-testid="qr-dialog"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-5"
        >
            <div className="w-full max-w-md bg-[#0a0a0a] border border-[#FF7B00]/40">
                <div className="flex items-center justify-between border-b border-white/10 px-5 h-12">
                    <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] font-bold text-[#FF7B00]">
                        <Smartphone className="h-3.5 w-3.5" />
                        Scan with any UPI app
                    </div>
                    <button
                        data-testid="qr-close-button"
                        onClick={handleCancel}
                        className="h-8 w-8 flex items-center justify-center border border-white/10 hover:bg-white/5"
                        aria-label="Cancel"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="p-6 flex flex-col items-center">
                    {/* QR code image */}
                    <div className="bg-white p-4 mb-5">
                        <img
                            data-testid="qr-image"
                            src={qr.image_url}
                            alt="Razorpay UPI QR"
                            className="w-60 h-60 block"
                        />
                    </div>

                    <div className="text-[10px] uppercase tracking-[0.3em] text-[#8A8A8A]">
                        Amount
                    </div>
                    <div className="font-display text-5xl font-black tracking-tight text-white mt-1">
                        <span className="text-[#FF7B00] text-3xl mr-1">
                            ₹
                        </span>
                        {formatINR(amount)}
                    </div>
                    <div className="text-xs text-[#8A8A8A] mt-1">
                        Customer · {customerId}
                    </div>

                    <div className="amber-divider w-full my-5" />

                    {!paid && (
                        <div
                            data-testid="qr-waiting-status"
                            className="flex items-center gap-3 text-sm text-white"
                        >
                            <Loader2 className="h-5 w-5 text-[#FF7B00] animate-spin" />
                            <span className="uppercase tracking-[0.2em] text-xs font-bold">
                                Waiting for payment · {elapsed}s
                            </span>
                        </div>
                    )}
                    {paid && (
                        <div
                            data-testid="qr-paid-status"
                            className="flex items-center gap-3 text-[#00FF66]"
                        >
                            <CheckCircle2 className="h-6 w-6" />
                            <span className="uppercase tracking-[0.2em] text-xs font-bold">
                                Payment received
                            </span>
                        </div>
                    )}
                    <div className="text-[10px] uppercase tracking-[0.25em] text-[#555] mt-3">
                        Polling every 3s · Razorpay
                    </div>
                </div>

                <div className="p-4 border-t border-white/10">
                    <button
                        data-testid="qr-cancel-button"
                        onClick={handleCancel}
                        disabled={paid}
                        className="h-12 w-full bg-[#121212] border border-white/10 text-white font-display font-bold uppercase tracking-[0.25em] active:scale-[0.98] transition disabled:opacity-40"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}
