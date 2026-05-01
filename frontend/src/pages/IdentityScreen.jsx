import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { lookupCustomer } from "@/lib/api";

export default function IdentityScreen() {
    const navigate = useNavigate();
    const [value, setValue] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const inputRef = useRef(null);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const handleNext = async (e) => {
        e?.preventDefault?.();
        const id = value.trim().toUpperCase();
        if (!id) {
            toast.error("Enter phone number or vehicle registration");
            return;
        }
        if (id.length < 4) {
            toast.error("ID too short — enter a valid phone or reg number");
            return;
        }
        setSubmitting(true);
        const existing = await lookupCustomer(id);
        setSubmitting(false);
        navigate("/payment", {
            state: { customerId: id, existing: !!existing },
        });
    };

    return (
        <section
            data-testid="identity-screen"
            className="flex-1 flex flex-col px-6 pt-12 pb-8"
        >
            <h1
                data-testid="identity-title"
                className="font-display text-5xl leading-[0.9] font-black uppercase text-white mb-10"
            >
                Tag the
                <br />
                <span className="text-[#FF7B00]">Customer.</span>
            </h1>

            <form onSubmit={handleNext} className="flex flex-col gap-4 flex-1">
                <label
                    htmlFor="identity-input"
                    className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#8A8A8A]"
                    data-testid="identity-input-label"
                >
                    Enter Customer Phone No. or Vehicle Reg
                </label>
                <div className="relative group">
                    <input
                        id="identity-input"
                        ref={inputRef}
                        data-testid="identity-input"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        placeholder="+91 98XXXXXX00 / MH12AB1234"
                        autoComplete="off"
                        spellCheck="false"
                        className="w-full h-20 bg-[#121212] border border-white/10 text-2xl font-display font-semibold tracking-wider px-6 text-white placeholder:text-[#555] focus:outline-none focus:border-[#FF7B00] focus:ring-0 focus:shadow-[0_0_0_1px_#FF7B00] uppercase"
                    />
                </div>

                <div className="flex-1" />

                <button
                    type="submit"
                    data-testid="identity-next-button"
                    disabled={submitting}
                    className="relative h-16 w-full bg-[#FF7B00] text-black font-display font-black text-xl uppercase tracking-[0.25em] flex items-center justify-center gap-3 active:scale-[0.98] transition-transform disabled:opacity-50"
                >
                    {submitting ? "Checking…" : "Next"}
                    <ArrowRight className="h-5 w-5" strokeWidth={3} />
                    <span className="absolute inset-y-0 right-0 w-2 bg-black/20" />
                </button>
            </form>
        </section>
    );
}
