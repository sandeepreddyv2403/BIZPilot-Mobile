import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { fetchMobileJobs, fetchMobileInventoryDashboard, fetchMobileBusinessAnalytics, fetchMobileJobProfitability } from "../../api/bizpilotApi";
import TechnicianPerformanceSection from "../../components/TechnicianPerformanceSection";
import InventoryAnalyticsSection from "../../components/InventoryAnalyticsSection";
import CustomerAnalyticsSection from "../../components/CustomerAnalyticsSection";
import { fetchMobileCustomerAnalytics } from "../../api/customerAnalyticsApi";
const BLUE = "#3867F0";
const MUTED = "#8290A5";
const STATUSES = [
    ["received", "Received", "#64748B"],
    ["diagnosing", "Diagnosing", "#8D79B6"],
    ["waiting_for_parts", "Waiting for parts", "#D6A34D"],
    ["in_repair", "In repair", "#3867F0"],
    ["quality_check", "Quality check", "#18A999"],
    ["ready_for_delivery", "Ready for delivery", "#4D8C78"],
    ["delivered", "Delivered", "#29966F"],
    ["cancelled", "Cancelled", "#C94D5A"],
];

function money(value) {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));
}

function MetricCard({ label, value, icon, tint = BLUE, hint }) {
    return (
        <View style={styles.metricCard}>
            <View style={[styles.metricIcon, { backgroundColor: `${tint}18` }]}>
                <Ionicons name={icon} size={19} color={tint} />
            </View>
            <Text style={styles.metricValue}>{value}</Text>
            <Text style={styles.metricLabel}>{label}</Text>
            {!!hint && <Text style={styles.metricHint}>{hint}</Text>}
        </View>
    );
}

function ProgressRow({ label, value, total, color }) {
    const percent = total ? Math.min(100, (value / total) * 100) : 0;
    return (
        <View style={styles.progressRow}>
            <View style={styles.progressLabelRow}>
                <View style={[styles.dot, { backgroundColor: color }]} />
                <Text style={styles.progressLabel}>{label}</Text>
                <Text style={styles.progressValue}>{value}</Text>
            </View>
            <View style={styles.track}><View style={[styles.fill, { width: `${percent}%`, backgroundColor: color }]} /></View>
        </View>
    );
}

export default function BusinessReportsScreen({ onBack }) {
    const [jobs, setJobs] = useState([]);
    const [inventory, setInventory] = useState(null);
    const [analytics, setAnalytics] = useState(null);
    const [profitability, setProfitability] = useState(null);
    const [period, setPeriod] = useState("30");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [customerAnalytics, setCustomerAnalytics] = useState(null);
    const [customerAnalyticsLoading, setCustomerAnalyticsLoading] = useState(true);
    const [customerAnalyticsError, setCustomerAnalyticsError] = useState("");

    const load = useCallback(async () => {
        try {
            const end = new Date();
            const days = period === "all" ? 366 : Number(period);
            const start = new Date();
            start.setDate(start.getDate() - (days - 1));
            const toISO = value => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
        setCustomerAnalyticsLoading(true);
        setCustomerAnalyticsError("");

        const [
            jobResult,
            inventoryResult,
            analyticsResult,
            profitabilityResult,
            customerResult,
        ] = await Promise.all([
            fetchMobileJobs({ page: 1, perPage: 50, status: "all" }),

            fetchMobileInventoryDashboard().catch(() => null),

            fetchMobileBusinessAnalytics({
                startDate: toISO(start),
                endDate: toISO(end),
            }).catch(() => null),

            fetchMobileJobProfitability({
                startDate: toISO(start),
                endDate: toISO(end),
            }).catch(() => null),

            fetchMobileCustomerAnalytics({
                startDate: toISO(start),
                endDate: toISO(end),
            }).then(data => ({ data }))
            .catch(error => ({ error: error.message })),
        ]);

        setJobs(Array.isArray(jobResult.jobs) ? jobResult.jobs : []);
        setInventory(inventoryResult);
        setAnalytics(analyticsResult);
        setProfitability(profitabilityResult);

        if (customerResult.error) {
            setCustomerAnalytics(null);
            setCustomerAnalyticsError(customerResult.error);
        } else {
            setCustomerAnalytics(customerResult.data);
            setCustomerAnalyticsError("");
        }
            setJobs(Array.isArray(jobResult.jobs) ? jobResult.jobs : []);
            setInventory(inventoryResult);
            setAnalytics(analyticsResult);
            setProfitability(profitabilityResult);
        } catch (error) {
            Alert.alert("Reports unavailable", error.message || "Unable to load business reports.");
        } finally {
            setLoading(false);
            setRefreshing(false);
            setCustomerAnalyticsLoading(false);
        }
    }, [period]);

    useEffect(() => { load(); }, [load]);

    const filteredJobs = useMemo(() => {
        if (period === "all") return jobs;
        const days = Number(period);
        const since = new Date();
        since.setDate(since.getDate() - days);
        return jobs.filter(job => {
            const raw = job.created_at || job.createdAt || job.received_at;
            if (!raw) return false;
            const date = new Date(raw);
            return !Number.isNaN(date.getTime()) && date >= since;
        });
    }, [jobs, period]);

    const summary = useMemo(() => ({
        total: filteredJobs.length,
        active: filteredJobs.filter(j => !["delivered", "cancelled"].includes(j.status)).length,
        completed: filteredJobs.filter(j => ["ready_for_delivery", "delivered"].includes(j.status)).length,
        overdue: filteredJobs.filter(j => {
            const due = j.expected_delivery_at;
            return due && new Date(due) < new Date() && !["delivered", "cancelled"].includes(j.status);
        }).length,
    }), [filteredJobs]);

    const statusCounts = useMemo(() => STATUSES.map(([key, label, color]) => ({
        key, label, color, value: filteredJobs.filter(job => job.status === key).length,
    })).filter(item => item.value > 0), [filteredJobs]);

    const inventorySummary = inventory?.summary || {};
    const lowStock = Array.isArray(inventory?.low_stock_items) ? inventory.low_stock_items : [];
    const outOfStock = Array.isArray(inventory?.out_of_stock_items) ? inventory.out_of_stock_items : [];

    if (loading) {
        return <SafeAreaView style={styles.center}><ActivityIndicator size="large" color={BLUE} /><Text style={styles.muted}>Preparing your business reports...</Text></SafeAreaView>;
    }

    return (
        <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={BLUE} />}
                showsVerticalScrollIndicator={false}
            >
                <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.8}>
                    <Ionicons name="arrow-back" size={18} color={BLUE} /><Text style={styles.backText}>More</Text>
                </TouchableOpacity>
                <Text style={styles.eyebrow}>BUSINESS INTELLIGENCE</Text>
                <Text style={styles.title}>Business reports</Text>
                <Text style={styles.subtitle}>A practical overview of your jobs and stock position.</Text>

                <View style={styles.periodRow}>
                    {[ ["7", "7 days"], ["30", "30 days"], ["all", "Loaded jobs"] ].map(([value, label]) => (
                        <TouchableOpacity key={value} onPress={() => setPeriod(value)} style={[styles.periodChip, period === value && styles.periodChipActive]}>
                            <Text style={[styles.periodText, period === value && styles.periodTextActive]}>{label}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Job performance</Text><Text style={styles.sectionCaption}>SELECTED PERIOD</Text></View>
                <View style={styles.metricsGrid}>
                    <MetricCard label="Jobs" value={summary.total} icon="briefcase-outline" />
                    <MetricCard label="Active" value={summary.active} icon="time-outline" tint="#D69A35" />
                    <MetricCard label="Completed" value={summary.completed} icon="checkmark-circle-outline" tint="#29966F" />
                    <MetricCard label="Overdue" value={summary.overdue} icon="alert-circle-outline" tint="#C94D5A" />
                </View>

                {analytics?.summary ? (
                    <>
                        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Business financial snapshot</Text><Text style={styles.sectionCaption}>{period === "all" ? "LAST 366 DAYS" : `LAST ${period} DAYS`}</Text></View>
                        <View style={styles.metricsGrid}>
                            <MetricCard label="Completed job value" value={money(analytics.summary.completed_job_value)} icon="cash-outline" hint="Final cost, not cash collected" />
                            <MetricCard label="Approved expenses" value={money(analytics.summary.approved_technician_expenses)} icon="receipt-outline" tint="#8D79B6" />
                            <MetricCard label="Pending expenses" value={money(analytics.summary.pending_expense_amount)} icon="hourglass-outline" tint="#D69A35" hint={`${analytics.summary.pending_expenses || 0} awaiting review`} />
                            <MetricCard label="New customers" value={analytics.summary.new_customers || 0} icon="person-add-outline" tint="#29966F" />
                        </View>
                    </>
                ) : null}

                <View style={styles.panel}>
                    <Text style={styles.panelTitle}>Workflow breakdown</Text>
                    {statusCounts.length ? statusCounts.map(item => <ProgressRow key={item.key} label={item.label} value={item.value} total={summary.total} color={item.color} />) : <Text style={styles.emptyText}>No jobs found in this period.</Text>}
                </View>


                {profitability?.summary ? (
                    <>
                        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Job profitability</Text><Text style={styles.sectionCaption}>COMPLETED JOBS ONLY</Text></View>
                        <View style={styles.metricsGrid}>
                            <MetricCard label="Gross job profit" value={money(profitability.summary.gross_profit)} icon="trending-up-outline" tint={Number(profitability.summary.gross_profit) < 0 ? "#C94D5A" : "#29966F"} hint="Before business overheads" />
                            <MetricCard label="Recorded job costs" value={money(profitability.summary.recorded_job_cost)} icon="receipt-outline" tint="#8D79B6" />
                            <MetricCard label="Gross margin" value={`${Number(profitability.summary.gross_margin_percent || 0).toFixed(1)}%`} icon="pie-chart-outline" />
                            <MetricCard label="Loss-making jobs" value={profitability.summary.loss_making_jobs || 0} icon="alert-circle-outline" tint="#C94D5A" hint={`${profitability.summary.profitable_jobs || 0} profitable jobs`} />
                        </View>
                        <View style={styles.panel}>
                            <Text style={styles.panelTitle}>Cost breakdown</Text>
                            <View style={styles.stockRow}><Text style={styles.stockName}>Parts</Text><Text style={styles.stockQty}>{money(profitability.cost_breakdown?.parts)}</Text></View>
                            <View style={styles.stockRow}><Text style={styles.stockName}>Labour</Text><Text style={styles.stockQty}>{money(profitability.cost_breakdown?.labour)}</Text></View>
                            <View style={styles.stockRow}><Text style={styles.stockName}>Other</Text><Text style={styles.stockQty}>{money(profitability.cost_breakdown?.other)}</Text></View>
                            <Text style={styles.noteText}>Gross job profit uses final job value minus recorded job cost entries. It excludes business overheads and unrecorded costs.</Text>
                        </View>
                    </>
                ) : null}

                <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Inventory health</Text><Text style={styles.sectionCaption}>CURRENT STOCK</Text></View>
                {inventory ? (
                    <>
                        <View style={styles.inventoryHero}>
                            <Text style={styles.inventoryEyebrow}>ESTIMATED INVENTORY VALUE</Text>
                            <Text style={styles.inventoryValue}>{money(inventorySummary.inventory_value)}</Text>
                            <Text style={styles.inventoryNote}>Based on current quantity × purchase price.</Text>
                        </View>
                        <View style={styles.metricsGrid}>
                            <MetricCard label="Stock items" value={inventorySummary.total_items ?? 0} icon="cube-outline" />
                            <MetricCard label="Low stock" value={inventorySummary.low_stock_count ?? 0} icon="warning-outline" tint="#D69A35" />
                            <MetricCard label="Out of stock" value={inventorySummary.out_of_stock_count ?? 0} icon="close-circle-outline" tint="#C94D5A" />
                            <MetricCard label="Pending requests" value={inventorySummary.pending_requests ?? 0} icon="git-pull-request-outline" tint="#8D79B6" />
                        </View>
                        <View style={styles.panel}>
                            <Text style={styles.panelTitle}>Items needing attention</Text>
                            {[...outOfStock, ...lowStock].slice(0, 8).length ? [...outOfStock, ...lowStock].slice(0, 8).map((item, index) => (
                                <View key={item.id || item.inventory_item_id || index} style={styles.stockRow}>
                                    <View style={{ flex: 1 }}><Text style={styles.stockName}>{item.part_name || item.name || "Inventory item"}</Text><Text style={styles.stockMeta}>{item.sku || "No SKU"}</Text></View>
                                    <Text style={[styles.stockQty, { color: Number(item.quantity_on_hand ?? item.current_quantity ?? 0) <= 0 ? "#C94D5A" : "#D69A35" }]}>{item.quantity_on_hand ?? item.current_quantity ?? 0} {item.unit || ""}</Text>
                                </View>
                            )) : <Text style={styles.emptyText}>No low-stock or out-of-stock items reported.</Text>}
                        </View>
                    </>
                ) : (
                    <View style={styles.panel}><Text style={styles.emptyText}>Inventory summary couldn't be loaded. Job reports are still available.</Text></View>
                )}
<TechnicianPerformanceSection />
<InventoryAnalyticsSection />
<CustomerAnalyticsSection
    data={customerAnalytics}
    loading={customerAnalyticsLoading}
    error={customerAnalyticsError}
/>
                <View style={styles.noteCard}>
                    <Ionicons name="information-circle-outline" size={18} color="#64748B" />
                    <Text style={styles.noteText}>Job metrics are calculated from the latest 50 jobs returned by the server. The date filter applies to their recorded creation dates. Inventory figures are current snapshots, not historical values.</Text>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: "#F3F6FC" },
    center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F3F6FC" },
    content: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 36 },
    backButton: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", paddingVertical: 8, paddingRight: 14 },
    backText: { color: BLUE, fontWeight: "800", marginLeft: 6 },
    eyebrow: { color: BLUE, fontSize: 10, letterSpacing: 1.6, fontWeight: "900", marginTop: 18 },
    title: { color: "#1C2B43", fontSize: 27, fontWeight: "900", marginTop: 5 },
    subtitle: { color: MUTED, fontSize: 13, marginTop: 5, lineHeight: 19 },
    periodRow: { flexDirection: "row", gap: 8, marginTop: 20, marginBottom: 22 },
    periodChip: { borderRadius: 22, paddingVertical: 9, paddingHorizontal: 13, backgroundColor: "#E8EDF7", borderWidth: 1, borderColor: "#E0E6F0" },
    periodChipActive: { backgroundColor: BLUE, borderColor: BLUE },
    periodText: { color: "#66758C", fontSize: 11, fontWeight: "800" },
    periodTextActive: { color: "#FFFFFF" },
    sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 11, marginTop: 8 },
    sectionTitle: { color: "#1C2B43", fontSize: 17, fontWeight: "900" },
    sectionCaption: { color: MUTED, fontSize: 9, letterSpacing: 1, fontWeight: "900" },
    metricsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
    metricCard: { width: "48%", flexGrow: 1, backgroundColor: "#FFFFFF", borderRadius: 17, padding: 14, borderWidth: 1, borderColor: "#E6EBF3", minHeight: 116 },
    metricIcon: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center", marginBottom: 9 },
    metricValue: { color: "#1C2B43", fontSize: 23, fontWeight: "900" },
    metricLabel: { color: "#65748B", fontSize: 11, fontWeight: "800", marginTop: 2 },
    metricHint: { color: MUTED, fontSize: 9, marginTop: 4 },
    panel: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: "#E6EBF3", marginBottom: 16 },
    panelTitle: { color: "#1C2B43", fontSize: 14, fontWeight: "900", marginBottom: 15 },
    progressRow: { marginBottom: 13 },
    progressLabelRow: { flexDirection: "row", alignItems: "center", marginBottom: 7 },
    dot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
    progressLabel: { color: "#64748B", fontSize: 11, flex: 1, fontWeight: "700" },
    progressValue: { color: "#1C2B43", fontSize: 11, fontWeight: "900" },
    track: { height: 7, borderRadius: 8, backgroundColor: "#EEF1F6", overflow: "hidden" },
    fill: { height: 7, borderRadius: 8 },
    emptyText: { color: MUTED, fontSize: 12, lineHeight: 18 },
    inventoryHero: { backgroundColor: "#1C2B43", borderRadius: 18, padding: 18, marginBottom: 12 },
    inventoryEyebrow: { color: "#B8C6DE", fontSize: 9, fontWeight: "900", letterSpacing: 1.2 },
    inventoryValue: { color: "#FFFFFF", fontSize: 27, fontWeight: "900", marginTop: 8 },
    inventoryNote: { color: "#C4D0E2", fontSize: 10, marginTop: 5 },
    stockRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#EEF1F6" },
    stockName: { color: "#26364D", fontSize: 12, fontWeight: "800" },
    stockMeta: { color: MUTED, fontSize: 10, marginTop: 3 },
    stockQty: { fontSize: 11, fontWeight: "900", marginLeft: 8 },
    noteCard: { flexDirection: "row", alignItems: "flex-start", gap: 9, backgroundColor: "#E9EEF7", borderRadius: 13, padding: 13, marginTop: 3 },
    noteText: { flex: 1, color: "#64748B", fontSize: 10, lineHeight: 16 },
    muted: { color: MUTED, marginTop: 10, fontSize: 12 },
});
