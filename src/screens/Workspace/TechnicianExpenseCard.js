import React, { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput,
    TouchableOpacity, View,
} from "react-native";
import { submitTechnicianExpense, fetchMyExpenseSubmissions } from "../../api/bizpilotApi";
import theme from "../../theme";

const C = theme.colors;

export default function TechnicianExpenseCard({ jobId }) {
    const [category, setCategory] = useState("parts");
    const [description, setDescription] = useState("");
    const [quantity, setQuantity] = useState("1");
    const [unitCost, setUnitCost] = useState("");
    const [notes, setNotes] = useState("");
    const [receiptReference, setReceiptReference] = useState("");
    const [saving, setSaving] = useState(false);
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);

    const loadMine = useCallback(async () => {
        try {
            const rows = await fetchMyExpenseSubmissions();
            setSubmissions(rows.filter(row => row.service_job_id === jobId));
        } catch (error) {
            // Submission history is supplementary; keep the form usable.
        } finally {
            setLoading(false);
        }
    }, [jobId]);

    useEffect(() => { loadMine(); }, [loadMine]);

    const submit = async () => {
        const qty = Number(quantity);
        const cost = Number(unitCost);
        if (!description.trim()) return Alert.alert("Description required", "Enter what you purchased or worked on.");
        if (!Number.isFinite(qty) || qty <= 0) return Alert.alert("Invalid quantity", "Quantity must be greater than zero.");
        if (!Number.isFinite(cost) || cost < 0) return Alert.alert("Invalid amount", "Unit cost cannot be negative.");

        setSaving(true);
        try {
            await submitTechnicianExpense(jobId, {
                category, description: description.trim(), quantity: qty, unit_cost: cost,
                notes: notes.trim() || null, receipt_reference: receiptReference.trim() || null,
            });
            setDescription(""); setQuantity("1"); setUnitCost(""); setNotes(""); setReceiptReference("");
            Alert.alert("Submitted", "Your expense has been sent to the manager for approval.");
            await loadMine();
        } catch (error) {
            Alert.alert("Submission failed", error.message);
        } finally {
            setSaving(false);
        }
    };

    const statusColor = status => status === "approved" ? "#16834A" : status === "rejected" ? "#C0392B" : "#B7791F";

    return (
        <View style={styles.card}>
            <Text style={styles.eyebrow}>JOB EXPENSES</Text>
            <Text style={styles.title}>Submit an expense</Text>
            <Text style={styles.sub}>Report parts or labour used for this assigned job. A manager must approve it before it affects job costing.</Text>

            <View style={styles.categoryRow}>
                {["parts", "labour", "other"].map(value => (
                    <TouchableOpacity key={value} onPress={() => setCategory(value)} style={[styles.category, category === value && styles.categoryActive]}>
                        <Text style={[styles.categoryText, category === value && styles.categoryTextActive]}>{value === "parts" ? "Parts" : value === "labour" ? "Labour" : "Other"}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            <Text style={styles.label}>Description *</Text>
            <TextInput value={description} onChangeText={setDescription} placeholder="e.g. Replacement display" style={styles.input} maxLength={240} />
            <View style={styles.twoCols}>
                <View style={styles.flex}>
                    <Text style={styles.label}>Quantity *</Text>
                    <TextInput value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" style={styles.input} />
                </View>
                <View style={styles.flex}>
                    <Text style={styles.label}>Unit cost (₹) *</Text>
                    <TextInput value={unitCost} onChangeText={setUnitCost} keyboardType="decimal-pad" style={styles.input} placeholder="0.00" />
                </View>
            </View>
            <Text style={styles.label}>Notes</Text>
            <TextInput value={notes} onChangeText={setNotes} style={[styles.input, styles.multiline]} multiline placeholder="Supplier, reason or work details" maxLength={1000} />
            <Text style={styles.label}>Receipt reference (optional)</Text>
            <TextInput value={receiptReference} onChangeText={setReceiptReference} style={styles.input} placeholder="Bill number or secure file reference" maxLength={500} />
            <TouchableOpacity onPress={submit} disabled={saving} style={[styles.submit, saving && { opacity: 0.6 }]}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Submit for approval</Text>}
            </TouchableOpacity>

            <View style={styles.historyHead}><Text style={styles.historyTitle}>My submissions for this job</Text><TouchableOpacity onPress={loadMine}><Text style={styles.refresh}>Refresh</Text></TouchableOpacity></View>
            {loading ? <ActivityIndicator color={C.primary} /> : submissions.length === 0 ? <Text style={styles.empty}>No expense submissions yet.</Text> : submissions.map(row => (
                <View key={row.id} style={styles.row}>
                    <View style={styles.flex}>
                        <Text style={styles.rowTitle}>{row.description}</Text>
                        <Text style={styles.rowMeta}>{row.category} · ₹{Number(row.total_cost).toFixed(2)}</Text>
                        {!!row.review_notes && <Text style={styles.rowMeta}>Review: {row.review_notes}</Text>}
                    </View>
                    <Text style={[styles.status, { color: statusColor(row.status) }]}>{row.status.toUpperCase()}</Text>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    card: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 17, marginTop: 14, borderWidth: 1, borderColor: "#DDE5F2" },
    eyebrow: { color: C.primary, fontSize: 10, fontWeight: "900", letterSpacing: 1.4 },
    title: { color: C.text, fontSize: 18, fontWeight: "900", marginTop: 5 },
    sub: { color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 12 },
    categoryRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
    category: { borderWidth: 1, borderColor: C.border, borderRadius: 18, paddingHorizontal: 13, paddingVertical: 8 },
    categoryActive: { backgroundColor: C.primary, borderColor: C.primary },
    categoryText: { color: C.text, fontSize: 11, fontWeight: "700", textTransform: "capitalize" },
    categoryTextActive: { color: "#FFFFFF" },
    label: { color: C.text, fontSize: 11, fontWeight: "800", marginBottom: 6, marginTop: 8 },
    input: { borderWidth: 1, borderColor: C.border, backgroundColor: "#FBFCFE", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: C.text, fontSize: 13 },
    multiline: { minHeight: 68, textAlignVertical: "top" },
    twoCols: { flexDirection: "row", gap: 10 },
    flex: { flex: 1 },
    submit: { backgroundColor: C.primary, borderRadius: 11, padding: 13, alignItems: "center", marginTop: 15 },
    submitText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
    historyHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 19, marginBottom: 8 },
    historyTitle: { color: C.text, fontWeight: "900", fontSize: 13 },
    refresh: { color: C.primary, fontWeight: "800", fontSize: 11 },
    empty: { color: C.muted, fontSize: 12, paddingVertical: 10 },
    row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, borderTopWidth: 1, borderTopColor: C.border },
    rowTitle: { color: C.text, fontWeight: "800", fontSize: 12 },
    rowMeta: { color: C.muted, fontSize: 10, marginTop: 3 },
    status: { fontSize: 9, fontWeight: "900" },
});
