import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Save, X, Building2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";

const ENTITIES = ["Automantra Pitstop", "Premium Services"];
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const emptyForm = {
    Vendor_Name: "",
    Bank_Name: "",
    Account_Number: "",
    IFSC_Code: "",
    Associated_Entity: ENTITIES[0],
    Vendor_Phone: "",
};

export default function VendorManagement() {
    const [vendors, setVendors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const { data } = await api.get("/vendors");
            setVendors(data);
        } catch {
            toast.error("Failed to load vendors");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));

    const onIfscChange = (e) => {
        // Auto-uppercase + strip whitespace; cap at 11 chars (IFSC length)
        const v = e.target.value.toUpperCase().replace(/\s+/g, "").slice(0, 11);
        update("IFSC_Code", v);
    };

    const validate = () => {
        if (!form.Vendor_Name.trim()) return "Vendor name is required";
        if (!form.Bank_Name.trim()) return "Bank name is required";
        if (!form.Account_Number.trim()) return "Account number is required";
        if (!/^\d{6,18}$/.test(form.Account_Number.trim()))
            return "Account number must be 6–18 digits";
        if (!IFSC_REGEX.test(form.IFSC_Code))
            return "Invalid IFSC (e.g. HDFC0001234)";
        if (!form.Vendor_Phone.trim()) return "Vendor phone is required";
        if (!/^[+\d][\d\s-]{6,15}$/.test(form.Vendor_Phone))
            return "Invalid phone number";
        return null;
    };

    const startEdit = (v) => {
        setEditingId(v.id);
        setForm({
            Vendor_Name: v.Vendor_Name,
            Bank_Name: v.Bank_Name || "",
            Account_Number: v.Account_Number,
            IFSC_Code: v.IFSC_Code,
            Associated_Entity: v.Associated_Entity,
            Vendor_Phone: v.Vendor_Phone,
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const cancelEdit = () => {
        setEditingId(null);
        setForm(emptyForm);
    };

    const onSubmit = async (e) => {
        e.preventDefault();
        const err = validate();
        if (err) {
            toast.error(err);
            return;
        }
        setSubmitting(true);
        try {
            if (editingId) {
                await api.put(`/vendors/${editingId}`, form);
                toast.success("Vendor updated");
            } else {
                await api.post("/vendors", form);
                toast.success("Vendor added");
            }
            cancelEdit();
            await load();
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Save failed");
        } finally {
            setSubmitting(false);
        }
    };

    const onDelete = async (v) => {
        if (!window.confirm(`Delete vendor "${v.Vendor_Name}"?`)) return;
        try {
            await api.delete(`/vendors/${v.id}`);
            toast.success("Vendor deleted");
            await load();
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Delete failed");
        }
    };

    return (
        <div className="flex flex-col gap-8" data-testid="vendor-management">
            {/* FORM */}
            <form
                onSubmit={onSubmit}
                className="bg-[#0f0f0f] border border-white/10 p-6 lg:p-8"
                data-testid="vendor-form"
            >
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] font-bold text-[#FF7B00]">
                        <Building2 className="h-3.5 w-3.5" />
                        {editingId ? "Edit Vendor" : "Add New Vendor"}
                    </div>
                    {editingId && (
                        <button
                            type="button"
                            onClick={cancelEdit}
                            data-testid="vendor-cancel-edit"
                            className="text-[10px] uppercase tracking-[0.25em] font-bold text-[#8A8A8A] hover:text-white flex items-center gap-1"
                        >
                            <X className="h-3 w-3" /> Cancel
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <Field label="Vendor Name">
                        <input
                            data-testid="vendor-name-input"
                            value={form.Vendor_Name}
                            onChange={(e) =>
                                update("Vendor_Name", e.target.value)
                            }
                            placeholder="Castrol Lubricants Pvt. Ltd."
                            className={inputCls}
                        />
                    </Field>
                    <Field label="Bank Name">
                        <input
                            data-testid="vendor-bank-input"
                            value={form.Bank_Name}
                            onChange={(e) =>
                                update("Bank_Name", e.target.value)
                            }
                            placeholder="HDFC Bank"
                            className={inputCls}
                        />
                    </Field>
                    <Field label="Vendor Phone">
                        <input
                            data-testid="vendor-phone-input"
                            value={form.Vendor_Phone}
                            onChange={(e) =>
                                update("Vendor_Phone", e.target.value)
                            }
                            placeholder="+91 98XXXXXX10"
                            className={inputCls}
                        />
                    </Field>
                    <Field label="Account Number">
                        <input
                            data-testid="vendor-account-input"
                            value={form.Account_Number}
                            onChange={(e) =>
                                update(
                                    "Account_Number",
                                    e.target.value.replace(/\D/g, ""),
                                )
                            }
                            placeholder="1234567890"
                            inputMode="numeric"
                            className={`${inputCls} font-mono-tabular`}
                        />
                    </Field>
                    <Field label="IFSC Code">
                        <input
                            data-testid="vendor-ifsc-input"
                            value={form.IFSC_Code}
                            onChange={onIfscChange}
                            placeholder="HDFC0001234"
                            maxLength={11}
                            className={`${inputCls} uppercase font-mono-tabular tracking-[0.15em]`}
                        />
                    </Field>
                    <Field label="Associated Entity" full>
                        <div
                            className="flex p-1 bg-[#121212] border border-white/10 max-w-xl"
                            data-testid="vendor-entity-toggle"
                        >
                            {ENTITIES.map((opt) => {
                                const active =
                                    form.Associated_Entity === opt;
                                return (
                                    <button
                                        type="button"
                                        key={opt}
                                        data-testid={`vendor-entity-${opt.toLowerCase().replace(/\s+/g, "-")}`}
                                        onClick={() =>
                                            update(
                                                "Associated_Entity",
                                                opt,
                                            )
                                        }
                                        className={`flex-1 h-11 text-xs uppercase font-bold tracking-[0.2em] transition-colors ${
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
                    </Field>
                </div>

                <button
                    type="submit"
                    data-testid="vendor-submit-button"
                    disabled={submitting}
                    className="mt-6 h-14 px-8 bg-[#FF7B00] text-black font-display font-black uppercase tracking-[0.25em] flex items-center gap-2 active:scale-[0.98] transition disabled:opacity-50"
                >
                    {editingId ? (
                        <Save className="h-4 w-4" strokeWidth={3} />
                    ) : (
                        <Plus className="h-4 w-4" strokeWidth={3} />
                    )}
                    {editingId
                        ? submitting
                            ? "Saving…"
                            : "Save changes"
                        : submitting
                          ? "Adding…"
                          : "Add Vendor"}
                </button>
            </form>

            {/* TABLE */}
            <div
                className="bg-[#0f0f0f] border border-white/10"
                data-testid="vendor-table-wrap"
            >
                <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
                    <div className="text-[10px] uppercase tracking-[0.3em] font-bold text-[#FF7B00]">
                        Saved Vendors · {vendors.length}
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table
                        className="w-full text-sm"
                        data-testid="vendor-table"
                    >
                        <thead className="bg-[#121212] text-[10px] uppercase tracking-[0.2em] text-[#8A8A8A]">
                            <tr>
                                <Th>Vendor</Th>
                                <Th>Bank</Th>
                                <Th>Account · IFSC</Th>
                                <Th>Entity</Th>
                                <Th>Phone</Th>
                                <Th className="text-right">Actions</Th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="px-6 py-8 text-center text-[10px] uppercase tracking-[0.3em] text-[#555]"
                                    >
                                        Loading…
                                    </td>
                                </tr>
                            )}
                            {!loading && vendors.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="px-6 py-10 text-center"
                                        data-testid="vendor-empty"
                                    >
                                        <div className="text-sm text-[#8A8A8A]">
                                            No vendors yet.
                                        </div>
                                        <div className="text-[10px] mt-1 uppercase tracking-[0.3em] text-[#555]">
                                            Add your first vendor above.
                                        </div>
                                    </td>
                                </tr>
                            )}
                            {!loading &&
                                vendors.map((v, idx) => (
                                    <tr
                                        key={v.id}
                                        data-testid={`vendor-row-${idx}`}
                                        className="border-t border-white/5 hover:bg-white/[0.02]"
                                    >
                                        <Td>
                                            <div className="font-display font-bold text-white">
                                                {v.Vendor_Name}
                                            </div>
                                        </Td>
                                        <Td>
                                            <div className="font-mono-tabular text-white">
                                                {v.Account_Number}
                                            </div>
                                            <div className="font-mono-tabular text-[10px] text-[#8A8A8A] tracking-widest">
                                                {v.IFSC_Code}
                                            </div>
                                        </Td>
                                        <Td>
                                            <span className="inline-block px-2 py-0.5 border border-[#FF7B00]/30 text-[#FF7B00] text-[10px] uppercase tracking-[0.2em] font-bold">
                                                {v.Associated_Entity}
                                            </span>
                                        </Td>
                                        <Td>
                                            <span className="font-mono-tabular text-white">
                                                {v.Vendor_Phone}
                                            </span>
                                        </Td>
                                        <Td className="text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    data-testid={`vendor-edit-${idx}`}
                                                    onClick={() =>
                                                        startEdit(v)
                                                    }
                                                    className="h-9 px-3 border border-white/10 text-white text-[10px] uppercase tracking-[0.2em] font-bold flex items-center gap-1 hover:bg-white/5 active:scale-95"
                                                >
                                                    <Pencil className="h-3 w-3" />
                                                    Edit
                                                </button>
                                                <button
                                                    data-testid={`vendor-delete-${idx}`}
                                                    onClick={() =>
                                                        onDelete(v)
                                                    }
                                                    className="h-9 px-3 border border-[#FF3333]/30 text-[#FF3333] text-[10px] uppercase tracking-[0.2em] font-bold flex items-center gap-1 hover:bg-[#FF3333]/10 active:scale-95"
                                                >
                                                    <Trash2 className="h-3 w-3" />
                                                    Delete
                                                </button>
                                            </div>
                                        </Td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

const inputCls =
    "w-full h-12 bg-[#121212] border border-white/10 text-white px-4 text-base focus:outline-none focus:border-[#FF7B00] focus:shadow-[0_0_0_1px_#FF7B00] placeholder:text-[#555]";

function Field({ label, children, full }) {
    return (
        <label
            className={`flex flex-col gap-2 ${full ? "md:col-span-2" : ""}`}
        >
            <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#8A8A8A]">
                {label}
            </span>
            {children}
        </label>
    );
}

function Th({ children, className = "" }) {
    return (
        <th className={`px-6 py-3 text-left font-bold ${className}`}>
            {children}
        </th>
    );
}

function Td({ children, className = "" }) {
    return <td className={`px-6 py-4 align-top ${className}`}>{children}</td>;
}
