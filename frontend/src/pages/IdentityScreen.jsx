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
            className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-10 px-8 md:px-16 py-12 md:py-16 items-center"
        >
            {/* LEFT: heading */}
            <div className="flex flex-col justify-center">
                <div className="flex items-center gap-3 mb-6">
                    <div className="h-[2px] w-12 bg-[#FF7B00]" />
                    <span className="text-[10px] font-bold uppercase tracking-[0.4em] text-[#FF7B00]">
                        Bay Intake
                    </span>
                </div>
                <h1
                    data-testid="identity-title"
                    className="font-display text-7xl md:text-8xl leading-[0.85] font-black uppercase text-white"
                >
                    Tag the
                    <br />
                    <span className="text-[#FF7B00]">Customer.</span>
                </h1>
            </div>

            {/* RIGHT: form */}
            <form
                onSubmit={handleNext}
                className="flex flex-col gap-5 w-full max-w-xl md:ml-auto"
            >
                <label
                    htmlFor="identity-input"
                    className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#8A8A8A]"
                    data-testid="identity-input-label"
                >
                    Enter Customer Phone No. or Vehicle Reg
                </label>
                <input
                    id="identity-input"
                    ref={inputRef}
                    data-testid="identity-input"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="+91 98XXXXXX00 / MH12AB1234"
                    autoComplete="off"
                    spellCheck="false"
                    className="w-full h-24 bg-[#121212] border border-white/10 text-3xl font-display font-semibold tracking-wider px-7 text-white placeholder:text-[#555] focus:outline-none focus:border-[#FF7B00] focus:shadow-[0_0_0_1px_#FF7B00] uppercase"
                />

                <button
                    type="submit"
                    data-testid="identity-next-button"
                    disabled={submitting}
                    className="relative h-20 w-full bg-[#FF7B00] text-black font-display font-black text-2xl uppercase tracking-[0.3em] flex items-center justify-center gap-4 active:scale-[0.98] transition-transform disabled:opacity-50 mt-2"
                >
                    {submitting ? "Checking…" : "Next"}
                    <ArrowRight className="h-6 w-6" strokeWidth={3} />
                    <span className="absolute inset-y-0 right-0 w-2 bg-black/20" />
                </button>
            </form>
        </section>
    );
}
