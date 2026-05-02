import React, { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import VendorManagement from "@/components/VendorManagement";

const ADMIN_PASSWORD = "2904";
const SESSION_KEY = "automantra_admin_session";

export default function AdminScreen() {
    const [authed, setAuthed] = useState(false);
    const [pin, setPin] = useState("");
    const [shake, setShake] = useState(false);

    useEffect(() => {
        if (sessionStorage.getItem(SESSION_KEY) === "ok") setAuthed(true);
    }, []);

    const submit = (e) => {
        e.preventDefault();
        if (pin === ADMIN_PASSWORD) {
            sessionStorage.setItem(SESSION_KEY, "ok");
            setAuthed(true);
            toast.success("Admin unlocked");
        } else {
            setShake(true);
            setTimeout(() => setShake(false), 500);
            toast.error("Incorrect password");
            setPin("");
        }
    };

    const logout = () => {
        sessionStorage.removeItem(SESSION_KEY);
        setAuthed(false);
        setPin("");
    };

    if (!authed) {
        return (
            <section
                data-testid="admin-lock-screen"
                className="flex-1 flex items-center justify-center px-8 py-12"
            >
                <form
                    onSubmit={submit}
                    className={`w-full max-w-md flex flex-col gap-5 ${shake ? "animate-pulse" : ""}`}
                >
                    <div className="flex items-center gap-3 mb-2">
                        <div className="h-10 w-10 flex items-center justify-center bg-[#FF7B00] text-black">
                            <Lock className="h-5 w-5" strokeWidth={2.5} />
                        </div>
                        <div>
                            <div className="text-[10px] uppercase tracking-[0.4em] font-bold text-[#FF7B00]">
                                Admin Console
                            </div>
                            <div className="font-display text-2xl font-black uppercase text-white tracking-tight">
                                Restricted
                            </div>
                        </div>
                    </div>

                    <label
                        htmlFor="admin-pin"
                        className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#8A8A8A]"
                    >
                        Enter Admin Password
                    </label>
                    <input
                        id="admin-pin"
                        data-testid="admin-pin-input"
                        type="password"
                        inputMode="numeric"
                        autoFocus
                        value={pin}
                        onChange={(e) => setPin(e.target.value)}
                        className="w-full h-16 bg-[#121212] border border-white/10 text-2xl font-display font-bold tracking-[0.4em] px-6 text-white text-center focus:outline-none focus:border-[#FF7B00] focus:shadow-[0_0_0_1px_#FF7B00]"
                        placeholder="• • • •"
                    />
                    <button
                        type="submit"
                        data-testid="admin-unlock-button"
                        className="h-14 w-full bg-[#FF7B00] text-black font-display font-black text-lg uppercase tracking-[0.25em] active:scale-[0.98] transition"
                    >
                        Unlock
                    </button>
                </form>
            </section>
        );
    }

    return (
        <section
            data-testid="admin-screen"
            className="flex-1 flex flex-col px-8 lg:px-12 py-8"
        >
            <div className="flex items-center justify-between mb-6">
                <div>
                    <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.4em] font-bold text-[#FF7B00] mb-2">
                        <Lock className="h-3.5 w-3.5" />
                        Admin · Console
                    </div>
                    <h1 className="font-display text-4xl lg:text-5xl font-black uppercase text-white tracking-tight">
                        Vendor Management
                    </h1>
                </div>
                <button
                    data-testid="admin-logout-button"
                    onClick={logout}
                    className="h-10 px-4 border border-white/10 text-[10px] uppercase tracking-[0.25em] font-bold text-white hover:bg-white/5 active:scale-95 transition"
                >
                    Lock
                </button>
            </div>
            <VendorManagement />
        </section>
    );
}
