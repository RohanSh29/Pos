import React, { useEffect, useState } from "react";
import { X, CreditCard, Smartphone } from "lucide-react";

const formatINR = (n) =>
    new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(
        Number(n || 0)
    );

export default function SplitPaymentDialog({ open, total, onClose, onConfirm }) {
    const [cardAmount, setCardAmount] = useState(0);

    useEffect(() => {
        if (open) setCardAmount(Math.round((total / 2) * 100) / 100);
    }, [open, total]);

    if (!open) return null;
    const upiAmount = Math.max(0, Math.round((total - cardAmount) * 100) / 100);
    const cardPct = total > 0 ? Math.round((cardAmount / total) * 100) : 0;

    return (
        <div
            data-testid="split-dialog"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="w-full max-w-md mx-auto bg-[#0a0a0a] border-t border-white/10 sm:border sm:border-white/10"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-5 h-12 border-b border-white/10">
                    <div className="text-[10px] uppercase tracking-[0.3em] font-bold text-[#FF7B00]">
                        Split Payment
                    </div>
                    <button
                        onClick={onClose}
                        data-testid="split-close-button"
                        className="h-8 w-8 flex items-center justify-center border border-white/10 hover:bg-white/5"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="p-5">
                    <div className="text-xs text-[#8A8A8A] uppercase tracking-[0.2em] mb-1">
                        Total
                    </div>
                    <div className="font-display text-4xl font-black tracking-tight text-white mb-5">
                        ₹ {formatINR(total)}
                    </div>

                    <label className="text-[10px] uppercase tracking-[0.3em] font-bold text-[#8A8A8A]">
                        Card (EDC) portion
                    </label>
                    <div className="flex items-center gap-3 mt-2 mb-4">
                        <CreditCard className="h-5 w-5 text-[#FF7B00]" />
                        <input
                            data-testid="split-card-input"
                            type="number"
                            value={cardAmount}
                            min={0}
                            max={total}
                            step="0.01"
                            onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                const clamped = Math.max(
                                    0,
                                    Math.min(total, isNaN(v) ? 0 : v)
                                );
                                setCardAmount(
                                    Math.round(clamped * 100) / 100
                                );
                            }}
                            className="flex-1 h-14 bg-[#121212] border border-white/10 px-4 font-display text-2xl font-bold text-white focus:outline-none focus:border-[#FF7B00]"
                        />
                    </div>

                    <input
                        type="range"
                        data-testid="split-slider"
                        min={0}
                        max={total}
                        step="0.01"
                        value={cardAmount}
                        onChange={(e) =>
                            setCardAmount(parseFloat(e.target.value))
                        }
                        className="w-full accent-[#FF7B00] mb-5"
                    />

                    <div className="grid grid-cols-2 gap-3 mb-5">
                        <div className="bg-[#121212] border border-white/10 p-3">
                            <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-[#8A8A8A]">
                                <CreditCard className="h-3.5 w-3.5 text-[#FF7B00]" />
                                Card · {cardPct}%
                            </div>
                            <div
                                data-testid="split-card-display"
                                className="font-display text-2xl font-black mt-1"
                            >
                                ₹{formatINR(cardAmount)}
                            </div>
                        </div>
                        <div className="bg-[#121212] border border-white/10 p-3">
                            <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-[#8A8A8A]">
                                <Smartphone className="h-3.5 w-3.5 text-[#FF7B00]" />
                                UPI · {100 - cardPct}%
                            </div>
                            <div
                                data-testid="split-upi-display"
                                className="font-display text-2xl font-black mt-1"
                            >
                                ₹{formatINR(upiAmount)}
                            </div>
                        </div>
                    </div>

                    <button
                        data-testid="split-confirm-button"
                        onClick={() =>
                            onConfirm({ cardAmount, upiAmount })
                        }
                        className="h-14 w-full bg-[#FF7B00] text-black font-display font-black uppercase tracking-[0.2em] active:scale-[0.98] transition"
                    >
                        Confirm Split
                    </button>
                </div>
            </div>
        </div>
    );
}
