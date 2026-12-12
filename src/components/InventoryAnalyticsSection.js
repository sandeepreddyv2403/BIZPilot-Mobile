import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { fetchMobileInventoryAnalytics } from "../api/inventoryAnalyticsApi";

const BLUE = "#3867F0";
const MUTED = "#8290A5";
const money = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));
const iso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export default function InventoryAnalyticsSection() {
    const today = useMemo(() => new Date(), []);
    const [period, setPeriod] = useState("30");
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const dates = useMemo(() => {
        const end = new Date();
        const start = new Date();
        start.setDate(start.getDate() - (Number(period) - 1));
        return { startDate: iso(start), endDate: iso(end) };
    }, [period]);

    const load = useCallback(async () => {
        setError("");
        try { setData(await fetchMobileInventoryAnalytics(dates)); }
        catch (err) { setError(err.message || "Unable to load inventory analytics."); }
        finally { setLoading(false); setRefreshing(false); }
    }, [dates]);
    useEffect(() => { load(); }, [load]);

    const summary = data?.summary || {};
    return <View style={styles.wrap}>
        <Text style={styles.eyebrow}>BUSINESS INTELLIGENCE · M8 PHASE 4</Text>
        <Text style={styles.title}>Inventory analytics</Text>
        <Text style={styles.subtitle}>Stock consumption, product movement and recorded purchases.</Text>
        <View style={styles.periods}>{[["7", "7 days"], ["30", "30 days"], ["90", "90 days"]].map(([value, label]) => <TouchableOpacity key={value} onPress={() => setPeriod(value)} style={[styles.chip, period === value && styles.chipActive]}><Text style={[styles.chipText, period === value && styles.chipTextActive]}>{label}</Text></TouchableOpacity>)}</View>
        {loading && !data ? <ActivityIndicator color={BLUE} style={{ margin: 25 }} /> : error ? <View style={styles.error}><Text style={styles.errorText}>{error}</Text><TouchableOpacity onPress={() => { setLoading(true); load(); }}><Text style={styles.retry}>Retry</Text></TouchableOpacity></View> : data ? <>
            <View style={styles.grid}>
                <Metric label="Current inventory value" value={money(summary.current_inventory_value)} />
                <Metric label="Purchase value" value={money(summary.purchase_value)} />
                <Metric label="Stock consumed" value={`${Number(summary.quantity_issued || 0).toLocaleString("en-IN")} units`} />
                <Metric label="Active products" value={summary.active_items || 0} hint={`${summary.low_stock_items || 0} low · ${summary.out_of_stock_items || 0} out`} />
            </View>
            <View style={styles.panel}><Text style={styles.panelTitle}>Fast-moving products</Text><Text style={styles.caption}>Highest recorded stock usage</Text><MovementList rows={data.fast_moving_items || []} empty="No stock-out transactions in this period." /></View>
            <View style={styles.panel}><Text style={styles.panelTitle}>Slow-moving products</Text><Text style={styles.caption}>Stocked items with lowest recorded movement</Text><MovementList rows={data.slow_moving_items || []} empty="No stocked items found." /></View>
            <View style={styles.panel}><Text style={styles.panelTitle}>Purchase activity</Text><Text style={styles.caption}>Recorded stock-in transaction value</Text>{(data.purchase_trend || []).length ? data.purchase_trend.map(row => <View key={row.date} style={styles.purchaseRow}><Text style={styles.purchaseDate}>{row.date}</Text><Text style={styles.purchaseAmount}>{money(row.purchase_value)}</Text><Text style={styles.purchaseQty}>{row.quantity_received} units</Text></View>) : <Text style={styles.empty}>No stock-in purchase transactions in this period.</Text>}</View>
            <View style={styles.note}><Text style={styles.noteText}>Purchase value uses recorded stock-in transaction costs. Current inventory value uses current quantity × purchase price. Adjustments are excluded from movement rankings.</Text></View>
        </> : null}
        <TouchableOpacity style={styles.refresh} onPress={() => { setRefreshing(true); load(); }}><Text style={styles.refreshText}>{refreshing ? "Refreshing…" : "Refresh analytics"}</Text></TouchableOpacity>
    </View>;
}

function Metric({ label, value, hint }) { return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text>{hint ? <Text style={styles.metricHint}>{hint}</Text> : null}</View>; }
function MovementList({ rows, empty }) { return rows.length ? rows.slice(0, 8).map(row => <View key={row.item_id} style={styles.itemRow}><View style={{ flex: 1 }}><Text style={styles.itemName}>{row.part_name}</Text><Text style={styles.itemSku}>{row.sku || "No SKU"}</Text></View><View style={{ alignItems: "flex-end" }}><Text style={styles.itemQty}>{row.quantity_used} {row.unit} used</Text><Text style={styles.itemOnHand}>{row.quantity_on_hand} on hand</Text></View></View>) : <Text style={styles.empty}>{empty}</Text>; }

const styles = StyleSheet.create({
    wrap: { marginTop: 22, paddingBottom: 12 }, eyebrow: { color: BLUE, fontSize: 9, fontWeight: "900", letterSpacing: 1.2 }, title: { color: "#1C2B43", fontSize: 23, fontWeight: "900", marginTop: 5 }, subtitle: { color: MUTED, fontSize: 12, lineHeight: 18, marginTop: 4 },
    periods: { flexDirection: "row", gap: 8, marginVertical: 15 }, chip: { backgroundColor: "#E8EDF7", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 }, chipActive: { backgroundColor: BLUE }, chipText: { color: "#66758C", fontSize: 10, fontWeight: "800" }, chipTextActive: { color: "#fff" },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 9, marginBottom: 12 }, metric: { width: "48%", flexGrow: 1, backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: "#E6EBF3", padding: 13, minHeight: 90 }, metricLabel: { color: MUTED, fontSize: 10, fontWeight: "700" }, metricValue: { color: "#203653", fontSize: 19, fontWeight: "900", marginTop: 8 }, metricHint: { color: MUTED, fontSize: 9, marginTop: 3 },
    panel: { backgroundColor: "#fff", borderRadius: 15, borderWidth: 1, borderColor: "#E6EBF3", padding: 14, marginBottom: 12 }, panelTitle: { color: "#1C2B43", fontSize: 14, fontWeight: "900" }, caption: { color: MUTED, fontSize: 10, marginTop: 3, marginBottom: 10 }, itemRow: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: "#EEF1F6", paddingVertical: 10 }, itemName: { color: "#26364D", fontSize: 11, fontWeight: "800" }, itemSku: { color: MUTED, fontSize: 9, marginTop: 3 }, itemQty: { color: "#3867F0", fontSize: 10, fontWeight: "900" }, itemOnHand: { color: MUTED, fontSize: 9, marginTop: 3 },
    purchaseRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: "#EEF1F6", paddingVertical: 10 }, purchaseDate: { color: "#64748B", fontSize: 10, flex: 1 }, purchaseAmount: { color: "#203653", fontSize: 11, fontWeight: "900" }, purchaseQty: { color: MUTED, fontSize: 9, marginLeft: 8 }, empty: { color: MUTED, fontSize: 11, lineHeight: 17, paddingVertical: 8 }, note: { backgroundColor: "#E9EEF7", borderRadius: 12, padding: 12 }, noteText: { color: "#64748B", fontSize: 9, lineHeight: 15 }, error: { backgroundColor: "#FFF2F2", padding: 12, borderRadius: 10 }, errorText: { color: "#B74D58", fontSize: 11 }, retry: { color: BLUE, fontWeight: "800", marginTop: 8 }, refresh: { alignSelf: "flex-start", paddingVertical: 12 }, refreshText: { color: BLUE, fontSize: 11, fontWeight: "900" },
});
