import React from "react";
import { CheckCircle2, Receipt } from "lucide-react";

const formatINR = (n) =>
    new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(
        Number(n || 0)
    );

export default function SuccessDialog({ tx, onClose }) {
    if (!tx) return null;
    const ts = new Date(tx.Timestamp);

    return (
        <div
            data-testid="success-dialog"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-5"
        >
            <div className="w-full max-w-md bg-[#0a0a0a] border border-[#FF7B00]/40">
                <div className="border-b border-white/10 px-5 h-12 flex items-center justify-between">
                    <div className="text-[10px] uppercase tracking-[0.3em] font-bold text-[#00FF66]">
                        Transaction Recorded
                    </div>
                    <Receipt className="h-4 w-4 text-[#8A8A8A]" />
                </div>
                <div className="p-6 flex flex-col items-center text-center">
                    <div className="relative mb-4">
                        <CheckCircle2
                            className="h-16 w-16 text-[#00FF66]"
                            strokeWidth={1.5}
                        />
                    </div>
                    <div className="font-display text-5xl font-black text-white tracking-tight">
                        ₹ {formatINR(tx.Amount)}
                    </div>
                    <div className="text-xs text-[#8A8A8A] uppercase tracking-[0.25em] mt-2">
                        {tx.Payment_Method} · {tx.Status}
                    </div>
                    <div className="amber-divider w-full my-5" />
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3 w-full text-left">
                        <div>
                            <div className="text-[9px] uppercase tracking-[0.3em] text-[#555]">
                                Customer
                            </div>
                            <div
                                className="font-display font-bold text-white text-sm mt-0.5"
                                data-testid="success-customer"
                            >
                                {tx.Customer_ID}
                            </div>
                        </div>
                        <div>
                            <div className="text-[9px] uppercase tracking-[0.3em] text-[#555]">
                                Entity
                            </div>
                            <div className="font-display font-bold text-white text-sm mt-0.5">
                                {tx.Business_Entity}
                            </div>
                        </div>
                        <div className="col-span-2">
                            <div className="text-[9px] uppercase tracking-[0.3em] text-[#555]">
                                Timestamp
                            </div>
                            <div className="font-mono-tabular text-white text-xs mt-0.5">
                                {ts.toLocaleString()}
                            </div>
                        </div>
                    </div>
                </div>
                <div className="p-4 border-t border-white/10">
                    <button
                        data-testid="success-done-button"
                        onClick={onClose}
                        className="h-14 w-full bg-[#FF7B00] text-black font-display font-black uppercase tracking-[0.25em] active:scale-[0.98] transition"
                    >
                        Next Customer
                    </button>
                </div>
            </div>
        </div>
    );
}
