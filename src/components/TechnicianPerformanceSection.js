import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { fetchMobileTechnicianPerformance } from "../api/technicianPerformanceApi";

const BLUE = "#3867F0";
const money = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));

export default function TechnicianPerformanceSection() {
    const [period, setPeriod] = useState("30");
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const load = useCallback(async () => {
        setLoading(true); setError("");
        try {
            const end = new Date(); const start = new Date();
            if (period !== "all") start.setDate(start.getDate() - (Number(period) - 1));
            const fmt = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
            setData(await fetchMobileTechnicianPerformance({ startDate: period === "all" ? "2020-01-01" : fmt(start), endDate: fmt(end) }));
        } catch (e) { setError(e.message || "Unable to load technician performance."); }
        finally { setLoading(false); }
    }, [period]);
    useEffect(() => { load(); }, [load]);
    const summary = data?.summary || {};
    return <View style={{ backgroundColor: "#FFFFFF", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: "#E6EBF3", marginBottom: 16 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <View style={{ flex: 1 }}><Text style={{ color: "#1C2B43", fontSize: 16, fontWeight: "900" }}>Technician performance</Text><Text style={{ color: "#8290A5", fontSize: 10, marginTop: 3 }}>M8 · Team productivity</Text></View>
            <TouchableOpacity onPress={load} style={{ padding: 8 }}><Ionicons name="refresh" size={18} color={BLUE} /></TouchableOpacity>
        </View>
        <View style={{ flexDirection: "row", gap: 7, marginBottom: 14 }}>
            {[ ["7", "7 days"], ["30", "30 days"], ["90", "90 days"] ].map(([v, label]) => <TouchableOpacity key={v} onPress={() => setPeriod(v)} style={{ paddingVertical: 7, paddingHorizontal: 11, borderRadius: 18, backgroundColor: period === v ? BLUE : "#EEF2F8" }}><Text style={{ color: period === v ? "#FFFFFF" : "#64748B", fontSize: 10, fontWeight: "800" }}>{label}</Text></TouchableOpacity>)}
        </View>
        {loading ? <ActivityIndicator color={BLUE} /> : error ? <Text style={{ color: "#C94D5A", fontSize: 12 }}>{error}</Text> : <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                {[["Completed", summary.completed_jobs || 0], ["Assigned", summary.assigned_jobs || 0], ["Completion rate", `${summary.completion_rate_percent || 0}%`], ["Active workload", summary.active_jobs || 0]].map(([label, value]) => <View key={label} style={{ width: "48%", flexGrow: 1, backgroundColor: "#F6F8FC", borderRadius: 12, padding: 11 }}><Text style={{ color: "#8290A5", fontSize: 10 }}>{label}</Text><Text style={{ color: "#203653", fontSize: 20, fontWeight: "900", marginTop: 4 }}>{value}</Text></View>)}
            </View>
            {(data?.technicians || []).map((tech, index) => <View key={tech.technician_id} style={{ paddingVertical: 11, borderTopWidth: 1, borderTopColor: "#EEF1F6" }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ color: "#253653", fontSize: 12, fontWeight: "850", flex: 1 }}>{index + 1}. {tech.technician_name}</Text><Text style={{ color: "#21936A", fontSize: 11, fontWeight: "900" }}>{tech.completed_jobs} completed</Text></View>
                <Text style={{ color: "#8290A5", fontSize: 10, marginTop: 4 }}>{tech.total_jobs} assigned · {tech.active_jobs} active · {Number(tech.completion_rate_percent || 0).toFixed(1)}% completion</Text>
                <Text style={{ color: "#8290A5", fontSize: 10, marginTop: 3 }}>Avg. completion: {tech.average_completion_hours == null ? "—" : `${tech.average_completion_hours} hrs`} · Approved expenses: {money(tech.approved_expenses)}</Text>
            </View>)}
            {!(data?.technicians || []).length && <Text style={{ color: "#8290A5", fontSize: 12 }}>No active technicians found.</Text>}
        </>}
    </View>;
}
