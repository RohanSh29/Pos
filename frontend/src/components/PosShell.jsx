import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, History, Wrench, ShieldCheck } from "lucide-react";

export default function PosShell({ children }) {
    const location = useLocation();
    const navigate = useNavigate();
    const onIdentity = location.pathname === "/";
    const onHistory = location.pathname === "/history";
    const onAdmin = location.pathname === "/admin";

    return (
        <div className="relative z-10 min-h-[100dvh] w-full flex items-stretch justify-center">
            <div
                data-testid="pos-shell"
                className="w-full max-w-6xl mx-auto min-h-[100dvh] flex flex-col bg-[#0a0a0a] relative border-x border-white/10 overflow-hidden"
            >
                {/* Top bar */}
                <header
                    data-testid="pos-header"
                    className="flex items-center justify-between px-8 h-16 border-b border-white/10 bg-[#0a0a0a]/80 backdrop-blur-sm"
                >
                    <div className="flex items-center gap-3">
                        {!onIdentity && (
                            <button
                                data-testid="back-button"
                                onClick={() => navigate(-1)}
                                className="h-10 w-10 flex items-center justify-center border border-white/10 hover:bg-white/5 active:scale-95 transition"
                                aria-label="Back"
                            >
                                <ChevronLeft className="h-5 w-5 text-white" />
                            </button>
                        )}
                        <div className="flex items-center gap-3">
                            <div className="h-9 w-9 flex items-center justify-center bg-[#FF7B00] text-black">
                                <Wrench className="h-5 w-5" strokeWidth={2.5} />
                            </div>
                            <div className="leading-none">
                                <div
                                    className="font-display text-xl font-extrabold tracking-wide uppercase text-white"
                                    data-testid="brand-name"
                                >
                                    Automantra
                                </div>
                                <div className="text-[10px] uppercase tracking-[0.35em] text-[#8A8A8A] mt-1">
                                    POS · Workshop
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            data-testid="admin-nav-button"
                            onClick={() => navigate(onAdmin ? "/" : "/admin")}
                            className={`h-10 px-4 flex items-center gap-2 border border-white/10 hover:bg-white/5 active:scale-95 transition ${onIdentity && !onAdmin ? "" : ""}`}
                        >
                            <ShieldCheck className="h-4 w-4 text-[#FF7B00]" />
                            <span className="text-xs uppercase tracking-[0.25em] font-bold text-white">
                                {onAdmin ? "Exit" : "Admin"}
                            </span>
                        </button>
                        <button
                            data-testid="history-nav-button"
                            onClick={() => navigate(onHistory ? "/" : "/history")}
                            className={`h-10 px-4 flex items-center gap-2 border border-white/10 hover:bg-white/5 active:scale-95 transition ${onIdentity || onAdmin ? "hidden" : ""}`}
                        >
                            <History className="h-4 w-4 text-[#FF7B00]" />
                            <span className="text-xs uppercase tracking-[0.25em] font-bold text-white">
                                {onHistory ? "New" : "Log"}
                            </span>
                        </button>
                    </div>
                </header>

                <main className="flex-1 flex flex-col relative">{children}</main>

                <footer
                    data-testid="pos-footer"
                    className="h-7 border-t border-white/10 flex items-center justify-between px-8 text-[10px] uppercase tracking-[0.3em] text-[#5a5a5a] bg-[#0a0a0a]"
                >
                    <span>Bay · 01</span>
                    <span className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#00FF66] animate-pulse"></span>
                        Live
                    </span>
                </footer>
            </div>
        </div>
    );
}
