import React, { useEffect, useState } from "react";
import {
    CreditCard,
    Smartphone,
    SplitSquareHorizontal,
    Filter,
    BadgeIndianRupee,
} from "lucide-react";
import { listTransactions, getSummary } from "@/lib/api";

const formatINR = (n) =>
    new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(
        Number(n || 0)
    );

const ENTITIES = ["All", "Automantra Pitstop", "Premium Services"];

const METHOD_ICON = {
    "Card (EDC)": CreditCard,
    UPI: Smartphone,
    "Split Payment": SplitSquareHorizontal,
};

const STATUS_COLOR = {
    Completed: "text-[#00FF66] border-[#00FF66]/30 bg-[#00FF66]/5",
    Pending: "text-[#FF7B00] border-[#FF7B00]/30 bg-[#FF7B00]/5",
    Failed: "text-[#FF3333] border-[#FF3333]/30 bg-[#FF3333]/5",
};

export default function HistoryScreen() {
    const [txs, setTxs] = useState([]);
    const [summary, setSummary] = useState(null);
    const [filter, setFilter] = useState("All");
    const [loading, setLoading] = useState(true);

    const load = async () => {
        setLoading(true);
        try {
            const params =
                filter === "All" ? {} : { business_entity: filter };
            const [list, sum] = await Promise.all([
                listTransactions(params),
                getSummary(),
            ]);
            setTxs(list);
            setSummary(sum);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filter]);

    return (
        <section
            data-testid="history-screen"
            className="flex-1 flex flex-col px-8 lg:px-12 py-8"
        >
            {/* Summary */}
            <div className="pb-6 border-b border-white/10">
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] font-bold text-[#FF7B00] mb-2">
                    <BadgeIndianRupee className="h-3.5 w-3.5" />
                    Collections
                </div>
                <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
                    <div
                        className="font-display text-6xl lg:text-7xl font-black tracking-tight text-white amber-glow"
                        data-testid="history-total"
                    >
                        ₹ {formatINR(summary?.total_collected || 0)}
                    </div>
                    <div className="grid grid-cols-3 gap-3 lg:w-[480px]">
                        <SummaryTile
                            label="Txns"
                            value={summary?.count ?? 0}
                            testId="summary-count"
                        />
                        <SummaryTile
                            label="Completed"
                            value={summary?.completed_count ?? 0}
                            testId="summary-completed"
                        />
                        <SummaryTile
                            label="Avg ₹"
                            value={
                                summary?.completed_count
                                    ? Math.round(
                                          summary.total_collected /
                                              summary.completed_count,
                                      )
                                    : 0
                            }
                            testId="summary-avg"
                        />
                    </div>
                </div>
            </div>

            {/* Filter */}
            <div
                className="flex p-1 my-6 bg-[#121212] border border-white/10 max-w-2xl"
                data-testid="history-filter"
            >
                {ENTITIES.map((e) => {
                    const active = filter === e;
                    return (
                        <button
                            key={e}
                            onClick={() => setFilter(e)}
                            data-testid={`filter-${e.toLowerCase().replace(/\s+/g, "-")}`}
                            className={`flex-1 h-10 text-[10px] uppercase font-bold tracking-[0.2em] transition-colors ${
                                active
                                    ? "bg-[#1A1A1A] text-white border-b-2 border-[#FF7B00]"
                                    : "text-[#8A8A8A] hover:text-white"
                            }`}
                        >
                            {e}
                        </button>
                    );
                })}
            </div>

            {/* List */}
            <div
                className="flex-1 overflow-y-auto pb-5 -mx-8 lg:-mx-12"
                data-testid="history-list"
            >
                {loading && (
                    <div className="p-6 text-center text-xs uppercase tracking-[0.3em] text-[#555]">
                        Loading…
                    </div>
                )}
                {!loading && txs.length === 0 && (
                    <div className="p-10 text-center">
                        <Filter className="h-8 w-8 text-[#8A8A8A] mx-auto mb-3" />
                        <div className="text-sm text-[#8A8A8A]">
                            No transactions yet.
                        </div>
                        <div className="text-[10px] mt-1 uppercase tracking-[0.3em] text-[#555]">
                            Collected payments will appear here.
                        </div>
                    </div>
                )}
                {!loading &&
                    txs.map((t, idx) => {
                        const Icon =
                            METHOD_ICON[t.Payment_Method] || CreditCard;
                        const ts = new Date(t.Timestamp);
                        return (
                            <div
                                key={t.id}
                                data-testid={`history-item-${idx}`}
                                className="flex items-center gap-5 px-8 lg:px-12 py-4 border-b border-white/5 hover:bg-white/[0.02]"
                            >
                                <div className="h-12 w-12 flex items-center justify-center bg-[#121212] border border-white/10 shrink-0">
                                    <Icon className="h-5 w-5 text-[#FF7B00]" />
                                </div>
                                <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-3 gap-2 md:items-center">
                                    <div className="font-display font-bold text-white text-base truncate">
                                        {t.Customer_ID}
                                    </div>
                                    <div className="text-[10px] uppercase tracking-[0.25em] text-[#8A8A8A] truncate">
                                        {t.Business_Entity} ·{" "}
                                        {t.Payment_Method}
                                    </div>
                                    <div className="font-mono-tabular text-[11px] text-[#555]">
                                        {ts.toLocaleString()}
                                    </div>
                                </div>
                                <div className="flex flex-col items-end gap-1 shrink-0">
                                    <div className="font-display text-2xl font-black text-white">
                                        ₹{formatINR(t.Amount)}
                                    </div>
                                    <div
                                        className={`text-[9px] uppercase tracking-[0.25em] font-bold px-1.5 py-0.5 border ${
                                            STATUS_COLOR[t.Status] ||
                                            "text-[#8A8A8A] border-white/10"
                                        }`}
                                    >
                                        {t.Status}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
            </div>
        </section>
    );
}

function SummaryTile({ label, value, testId }) {
    return (
        <div
            className="bg-[#121212] border border-white/10 p-3"
            data-testid={testId}
        >
            <div className="text-[9px] uppercase tracking-[0.3em] text-[#8A8A8A]">
                {label}
            </div>
            <div className="font-display text-2xl font-black text-white mt-1">
                {value}
            </div>
        </div>
    );
}
