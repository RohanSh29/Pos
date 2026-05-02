import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import PosShell from "@/components/PosShell";
import IdentityScreen from "@/pages/IdentityScreen";
import PaymentScreen from "@/pages/PaymentScreen";
import HistoryScreen from "@/pages/HistoryScreen";
import AdminScreen from "@/pages/AdminScreen";

function App() {
    return (
        <div className="App">
            <BrowserRouter>
                <PosShell>
                    <Routes>
                        <Route path="/" element={<IdentityScreen />} />
                        <Route path="/payment" element={<PaymentScreen />} />
                        <Route path="/history" element={<HistoryScreen />} />
                        <Route path="/admin" element={<AdminScreen />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </PosShell>
            </BrowserRouter>
            <Toaster
                theme="dark"
                position="top-center"
                toastOptions={{
                    style: {
                        background: "#121212",
                        border: "1px solid rgba(255,255,255,0.1)",
                        color: "#fff",
                        borderRadius: 0,
                    },
                }}
            />
        </div>
    );
}

export default App;
