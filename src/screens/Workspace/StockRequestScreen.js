import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet,
    Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import theme from "../../theme";
import { fetchMobileJobs } from "../../api/bizpilotApi";
import { fetchMobileInventoryItems } from "../../api/inventoryApi";
import {
    createStockRequest, fetchMyStockRequests, fetchBusinessStockRequests,
    fetchMyStockRequestDetails, fetchStockRequestDetails, fetchTechnicianRequestableItems,
    reviewStockRequest, issueStockRequest,
} from "../../api/stockRequestApi";

const C = theme.colors;
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const quantity = (value) => Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const STATUS = {
    pending: { label: "Pending review", color: "#C28A35" },
    approved: { label: "Approved · awaiting issue", color: "#3867F0" },
    rejected: { label: "Rejected", color: "#C94D5A" },
};

function Input({ label, value, onChangeText, placeholder, keyboardType = "default", multiline = false }) {
    return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput value={String(value ?? "")} onChangeText={onChangeText} placeholder={placeholder || label} placeholderTextColor="#929BAD" keyboardType={keyboardType} multiline={multiline} textAlignVertical={multiline ? "top" : "center"} style={[s.input, multiline && s.multiline]} /></View>;
}

function PrimaryButton({ title, onPress, disabled, secondary, icon }) {
    return <TouchableOpacity disabled={disabled} onPress={onPress} style={[s.button, secondary && s.buttonSecondary, disabled && { opacity: .5 }]}><Ionicons name={icon || "checkmark"} size={15} color={secondary ? C.primary : "#FFFFFF"} /><Text style={[s.buttonText, secondary && { color: C.primary }]}>{title}</Text></TouchableOpacity>;
}

export default function StockRequestScreen({ role, onBack }) {
    const isTechnician = String(role || "").toLowerCase() === "technician";
    const [requests, setRequests] = useState([]);
    const [jobs, setJobs] = useState([]);
    const [inventory, setInventory] = useState([]);
    const [filter, setFilter] = useState("pending");
    const [selected, setSelected] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [creating, setCreating] = useState(false);
    const [selectedJob, setSelectedJob] = useState("");
    const [requestNotes, setRequestNotes] = useState("");
    const [itemDrafts, setItemDrafts] = useState({});
    const [reviewQuantities, setReviewQuantities] = useState({});
    const [issueQuantities, setIssueQuantities] = useState({});
    const [reviewNotes, setReviewNotes] = useState("");
    const [issueNotes, setIssueNotes] = useState("");

    const load = useCallback(async () => {
        setError("");
        if (isTechnician) {
            const [mine, jobResult, itemRows] = await Promise.all([
                fetchMyStockRequests(),
                fetchMobileJobs({ page: 1, perPage: 100, status: "all" }),
                fetchTechnicianRequestableItems(),
            ]);
            setRequests(mine);
            setJobs(jobResult.jobs || []);
            setInventory(itemRows || []);
        } else {
            const result = await fetchBusinessStockRequests({ status: filter, page: 1, perPage: 50 });
            setRequests(result.items || []);
        }
    }, [isTechnician, filter]);

    useEffect(() => {
        let active = true;
        setLoading(true);
        load().catch((err) => { if (active) setError(err.message || "Unable to load stock requests."); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [load]);

    const refresh = async () => {
        setRefreshing(true);
        try { await load(); } catch (err) { setError(err.message || "Unable to refresh requests."); }
        finally { setRefreshing(false); }
    };

    const openDetails = async (row) => {
        setError("");
        try {
            const details = isTechnician
                ? await fetchMyStockRequestDetails(row.id)
                : await fetchStockRequestDetails(row.id);
            setSelected(details);
            setReviewNotes(details.review_notes || "");
            setIssueNotes("");
            const review = {};
            const issue = {};
            (details.items || []).forEach((item) => {
                review[item.id] = String(item.requested_quantity ?? "0");
                const remaining = Math.max(0, Number(item.approved_quantity || 0) - Number(item.issued_quantity || 0));
                issue[item.id] = remaining > 0 ? String(remaining) : "";
            });
            setReviewQuantities(review);
            setIssueQuantities(issue);
        } catch (err) { setError(err.message || "Unable to load request details."); }
    };

    const selectedItems = useMemo(() => Object.entries(itemDrafts).filter(([, value]) => Number(value.quantity) > 0), [itemDrafts]);

    const submitRequest = async () => {
        if (!selectedJob) return setError("Choose the service job this request belongs to.");
        if (!selectedItems.length) return setError("Select at least one inventory item and enter a quantity.");
        setSaving(true); setError("");
        try {
            await createStockRequest({
                service_job_id: selectedJob,
                request_notes: requestNotes.trim(),
                items: selectedItems.map(([inventoryItemId, value]) => ({
                    inventory_item_id: inventoryItemId,
                    requested_quantity: Number(value.quantity),
                    notes: String(value.notes || "").trim(),
                })),
            });
            setCreating(false); setSelectedJob(""); setRequestNotes(""); setItemDrafts({});
            await load();
            Alert.alert("Request submitted", "Your parts request has been sent to the business owner or manager.");
        } catch (err) { setError(err.message || "Unable to submit stock request."); }
        finally { setSaving(false); }
    };

    const submitReview = async (approve) => {
        if (!selected) return;
        const items = (selected.items || []).map((item) => ({
            stock_request_item_id: item.id,
            approved_quantity: approve ? Number(reviewQuantities[item.id] || 0) : 0,
        }));
        if (approve && items.some((item) => !Number.isFinite(item.approved_quantity) || item.approved_quantity < 0)) {
            return setError("Enter valid approved quantities.");
        }
        setSaving(true); setError("");
        try {
            await reviewStockRequest(selected.id, { items, review_notes: reviewNotes.trim() });
            const refreshed = await fetchStockRequestDetails(selected.id);
            setSelected(refreshed);
            await load();
            Alert.alert(approve ? "Request reviewed" : "Request rejected", approve ? "Approved quantities have been saved. You can now issue the available approved stock." : "The stock request has been rejected.");
            if (!approve) setSelected(null);
        } catch (err) { setError(err.message || "Unable to review request."); }
        finally { setSaving(false); }
    };

    const submitIssue = async () => {
        if (!selected) return;
        const items = (selected.items || []).filter((item) => Number(issueQuantities[item.id]) > 0).map((item) => ({
            stock_request_item_id: item.id,
            quantity: Number(issueQuantities[item.id]),
        }));
        if (!items.length) return setError("Enter at least one quantity to issue.");
        setSaving(true); setError("");
        try {
            await issueStockRequest(selected.id, { items, notes: issueNotes.trim() });
            const refreshed = await fetchStockRequestDetails(selected.id);
            setSelected(refreshed);
            const nextIssue = {};
            (refreshed.items || []).forEach((item) => {
                const remaining = Math.max(0, Number(item.approved_quantity || 0) - Number(item.issued_quantity || 0));
                nextIssue[item.id] = remaining > 0 ? String(remaining) : "";
            });
            setIssueQuantities(nextIssue);
            await load();
            Alert.alert("Stock issued", "Inventory quantities and service job costing have been updated.");
        } catch (err) { setError(err.message || "Unable to issue stock."); }
        finally { setSaving(false); }
    };

    if (loading) return <View style={s.center}><ActivityIndicator size="large" color={C.primary} /><Text style={s.muted}>Loading stock requests...</Text></View>;

    return (
        <View style={s.screen}>
            <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.primary} />} keyboardShouldPersistTaps="handled">
                <View style={s.header}>
                    {!!onBack && <TouchableOpacity onPress={onBack} style={s.backButton}><Ionicons name="arrow-back" size={18} color={C.primary} /></TouchableOpacity>}
                    <View style={{ flex: 1 }}><Text style={s.eyebrow}>INVENTORY OPERATIONS</Text><Text style={s.title}>{isTechnician ? "My stock requests" : "Stock requests"}</Text><Text style={s.subtitle}>{isTechnician ? "Request parts for your assigned service jobs and track approvals." : "Review technician requests, approve quantities and issue stock."}</Text></View>
                    {isTechnician && <TouchableOpacity style={s.newButton} onPress={() => { setCreating((v) => !v); setError(""); }}><Ionicons name={creating ? "close" : "add"} size={18} color="#FFFFFF" /><Text style={s.newButtonText}>{creating ? "Close" : "New request"}</Text></TouchableOpacity>}
                </View>
                {!!error && <TouchableOpacity style={s.error} onPress={() => setError("")}><Text style={s.errorText}>{error}</Text><Ionicons name="close" size={17} color={C.danger} /></TouchableOpacity>}

                {creating && isTechnician && <View style={s.panel}>
                    <Text style={s.sectionTitle}>Create parts request</Text>
                    <Text style={s.label}>ASSIGNED SERVICE JOB *</Text>
                    {jobs.length ? jobs.map((job) => <TouchableOpacity key={job.id} onPress={() => setSelectedJob(job.id)} style={[s.selectRow, selectedJob === job.id && s.selectRowActive]}><View style={{ flex: 1 }}><Text style={s.itemTitle}>{job.job_number || "Service job"}</Text><Text style={s.small}>{[job.device_type, job.brand, job.model].filter(Boolean).join(" · ")}</Text></View><Ionicons name={selectedJob === job.id ? "radio-button-on" : "radio-button-off"} size={19} color={selectedJob === job.id ? C.primary : C.muted} /></TouchableOpacity>) : <Text style={s.emptyText}>No assigned service jobs are available.</Text>}
                    <Text style={[s.label, { marginTop: 14 }]}>AVAILABLE INVENTORY ITEMS</Text>
                    {inventory.filter((item) => item.is_active !== false).map((item) => {
                        const draft = itemDrafts[item.id] || { quantity: "", notes: "" };
                        return <View key={item.id} style={s.inventoryRow}><View style={{ flex: 1 }}><Text style={s.itemTitle}>{item.part_name}</Text><Text style={s.small}>{item.sku || "No SKU"} · Available {quantity(item.quantity_on_hand)} {item.unit || ""}</Text></View><TextInput value={draft.quantity} onChangeText={(value) => setItemDrafts((old) => ({ ...old, [item.id]: { ...draft, quantity: value } }))} keyboardType="decimal-pad" placeholder="Qty" placeholderTextColor="#929BAD" style={s.qtyInput}/></View>;
                    })}
                    {!inventory.length && <Text style={s.emptyText}>No active inventory items are available.</Text>}
                    <Input label="Request notes" value={requestNotes} onChangeText={setRequestNotes} placeholder="Why are these parts needed?" multiline />
                    <PrimaryButton title={saving ? "Submitting..." : "Submit stock request"} icon="send-outline" disabled={saving} onPress={submitRequest} />
                </View>}

                {!isTechnician && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>{[["pending", "Pending"], ["approved", "Approved"], ["rejected", "Rejected"], ["all", "All requests"]].map(([key, label]) => <TouchableOpacity key={key} onPress={() => setFilter(key)} style={[s.filter, filter === key && s.filterActive]}><Text style={[s.filterText, filter === key && s.filterTextActive]}>{label}</Text></TouchableOpacity>)}</ScrollView>}

                <Text style={s.sectionTitle}>{isTechnician ? "Request history" : `${filter === "all" ? "All" : filter[0].toUpperCase() + filter.slice(1)} requests`}</Text>
                {requests.length ? requests.map((row) => {
                    const status = STATUS[row.status] || STATUS.pending;
                    return <TouchableOpacity key={row.id} style={s.requestCard} onPress={() => openDetails(row)} activeOpacity={0.82}>
                        <View style={s.cardTop}><Text style={s.itemTitle}>{row.job_number || "Service job request"}</Text><View style={[s.status, { backgroundColor: `${status.color}18` }]}><Text style={[s.statusText, { color: status.color }]}>{status.label}</Text></View></View>
                        <Text style={s.small}>{row.technician_name ? `Requested by ${row.technician_name} · ` : ""}{row.created_at ? new Date(row.created_at).toLocaleDateString("en-IN") : "Date unavailable"}</Text>
                        <Text style={s.small}>{(row.items || []).length} requested item(s){row.request_notes ? ` · ${row.request_notes}` : ""}</Text>
                        <View style={s.cardFooter}><Text style={s.link}>View request details</Text><Ionicons name="chevron-forward" size={16} color={C.primary} /></View>
                    </TouchableOpacity>;
                }) : <View style={s.empty}><Ionicons name="cube-outline" size={30} color={C.muted}/><Text style={s.itemTitle}>No stock requests found</Text><Text style={s.emptyText}>{isTechnician ? "Create a request when a repair needs additional parts." : "There are no requests in this status."}</Text></View>}

                {!!selected && <View style={s.detailPanel}>
                    <View style={s.detailHeader}><View style={{ flex: 1 }}><Text style={s.eyebrow}>REQUEST DETAILS</Text><Text style={s.sectionTitle}>{selected.job_number || "Service job"}</Text></View><TouchableOpacity onPress={() => setSelected(null)} style={s.close}><Ionicons name="close" size={19} color={C.dark}/></TouchableOpacity></View>
                    <Text style={s.small}>Technician: {selected.technician_name || "Technician"} · Status: {selected.status}</Text>
                    {(selected.items || []).map((item) => <View key={item.id} style={s.lineItem}>
                        <View style={{ flex: 1 }}><Text style={s.itemTitle}>{item.part_name || "Inventory item"}</Text><Text style={s.small}>Requested {quantity(item.requested_quantity)} {item.unit || ""} · Approved {quantity(item.approved_quantity)} · Issued {quantity(item.issued_quantity)}</Text>{!!item.notes && <Text style={s.small}>{item.notes}</Text>}</View>
                        {!isTechnician && selected.status === "pending" && <View style={s.quantityEditor}><Text style={s.label}>APPROVE</Text><TextInput value={reviewQuantities[item.id] ?? "0"} onChangeText={(value) => setReviewQuantities((old) => ({ ...old, [item.id]: value }))} keyboardType="decimal-pad" style={s.qtyInput}/></View>}
                        {!isTechnician && selected.status === "approved" && Number(item.approved_quantity) > Number(item.issued_quantity) && <View style={s.quantityEditor}><Text style={s.label}>ISSUE</Text><TextInput value={issueQuantities[item.id] ?? ""} onChangeText={(value) => setIssueQuantities((old) => ({ ...old, [item.id]: value }))} keyboardType="decimal-pad" style={s.qtyInput}/></View>}
                    </View>)}
                    {!!selected.request_notes && <Text style={s.noteText}>Request note: {selected.request_notes}</Text>}
                    {!!selected.review_notes && <Text style={s.noteText}>Review note: {selected.review_notes}</Text>}
                    {!isTechnician && selected.status === "pending" && <>
                        <Input label="Review notes" value={reviewNotes} onChangeText={setReviewNotes} placeholder="Optional approval or rejection note" multiline />
                        <View style={s.buttonRow}><View style={{ flex: 1 }}><PrimaryButton title="Approve quantities" icon="checkmark-circle-outline" disabled={saving} onPress={() => submitReview(true)}/></View><View style={{ flex: 1 }}><PrimaryButton title="Reject" icon="close-circle-outline" secondary disabled={saving} onPress={() => Alert.alert("Reject stock request?", "All approved quantities will be set to zero.", [{ text: "Cancel", style: "cancel" }, { text: "Reject request", style: "destructive", onPress: () => submitReview(false) }])}/></View></View>
                    </>}
                    {!isTechnician && selected.status === "approved" && (selected.items || []).some((item) => Number(item.approved_quantity) > Number(item.issued_quantity)) && <>
                        <Input label="Issuance notes" value={issueNotes} onChangeText={setIssueNotes} placeholder="Optional stock issue note" multiline />
                        <PrimaryButton title={saving ? "Issuing..." : "Issue selected stock"} icon="cube-outline" disabled={saving} onPress={submitIssue}/>
                    </>}
                </View>}
            </ScrollView>
        </View>
    );
}


const s = StyleSheet.create({
    screen: { flex: 1, backgroundColor: C.background }, content: { padding: 16, paddingBottom: 34 }, center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: C.background },
    muted: { color: C.muted, fontSize: 12 }, header: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 18 }, backButton: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.infoSoft, alignItems: "center", justifyContent: "center" }, eyebrow: { color: C.primary, fontSize: 8, fontWeight: "900", letterSpacing: 1.2 }, title: { color: C.dark, fontSize: 25, fontWeight: "900", marginTop: 4 }, subtitle: { color: C.muted, fontSize: 10, lineHeight: 16, marginTop: 5 },
    newButton: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.primary, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 10 }, newButtonText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900" }, error: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.dangerSoft, borderRadius: 10, padding: 11, marginBottom: 12 }, errorText: { color: C.danger, fontSize: 10, flex: 1 },
    panel: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 14, marginBottom: 18 }, sectionTitle: { color: C.dark, fontSize: 15, fontWeight: "900", marginBottom: 11, marginTop: 5 }, label: { color: C.muted, fontSize: 8, fontWeight: "900", letterSpacing: .6, marginBottom: 6 }, field: { marginTop: 11, marginBottom: 5 }, input: { minHeight: 42, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: C.background, paddingHorizontal: 11, color: C.text, fontSize: 11 }, multiline: { minHeight: 65, paddingTop: 10 },
    selectRow: { flexDirection: "row", alignItems: "center", padding: 11, borderRadius: 10, borderWidth: 1, borderColor: C.border, marginTop: 7, backgroundColor: C.background }, selectRowActive: { borderColor: C.primary, backgroundColor: C.infoSoft }, inventoryRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.border }, itemTitle: { color: C.dark, fontSize: 11, fontWeight: "900" }, small: { color: C.muted, fontSize: 9, marginTop: 4, lineHeight: 14 }, qtyInput: { width: 72, height: 39, borderWidth: 1, borderColor: C.border, borderRadius: 9, backgroundColor: C.background, textAlign: "center", color: C.text, fontSize: 11, paddingHorizontal: 5 }, button: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, minHeight: 43, paddingHorizontal: 10, borderRadius: 10, backgroundColor: C.primary, marginTop: 12 }, buttonSecondary: { backgroundColor: C.infoSoft, borderWidth: 1, borderColor: C.border }, buttonText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900" },
    filters: { gap: 7, paddingBottom: 13 }, filter: { borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 9 }, filterActive: { backgroundColor: C.primary, borderColor: C.primary }, filterText: { color: C.muted, fontSize: 10, fontWeight: "800" }, filterTextActive: { color: "#FFFFFF" }, requestCard: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 13, marginBottom: 9 }, cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }, status: { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 5 }, statusText: { fontSize: 8, fontWeight: "900" }, cardFooter: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4, marginTop: 10 }, link: { color: C.primary, fontSize: 10, fontWeight: "900" }, empty: { alignItems: "center", padding: 25, backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.border }, emptyText: { color: C.muted, fontSize: 10, marginTop: 6, lineHeight: 15 }, detailPanel: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 14, marginTop: 14 }, detailHeader: { flexDirection: "row", alignItems: "center" }, close: { width: 32, height: 32, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: C.surfaceMuted }, lineItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border }, quantityEditor: { alignItems: "center" }, noteText: { color: C.muted, fontSize: 10, marginTop: 9, lineHeight: 15 }, buttonRow: { flexDirection: "row", gap: 8 },
});
