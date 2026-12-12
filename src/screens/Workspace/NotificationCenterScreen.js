import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from "../../api/notificationApi";

const BLUE = "#3867F0";
const MUTED = "#8290A5";

function categoryLabel(value) {
    return String(value || "general").replace(/[._-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

function priorityDetails(value) {
    const priority = String(value || "normal").toLowerCase();
    const config = {
        critical: { label: "CRITICAL", color: "#C62828", background: "#FDECEC", icon: "alert-circle" },
        high: { label: "HIGH", color: "#C77716", background: "#FFF3E2", icon: "alert" },
        normal: { label: "NORMAL", color: "#3867F0", background: "#EAF0FF", icon: "information-circle" },
        low: { label: "LOW", color: "#64748B", background: "#EEF2F7", icon: "remove-circle-outline" },
    };
    return config[priority] || config.normal;
}

function groupNotifications(items) {
    const groups = new Map();
    items.forEach(item => {
        const key = String(item.category || "general");
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
    });
    return Array.from(groups.entries()).map(([category, notifications]) => ({
        category,
        label: categoryLabel(category),
        notifications,
    }));
}

function dateLabel(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function NotificationCenterScreen({ onBack, onOpenNotification }) {
    const [rows, setRows] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [filter, setFilter] = useState("all");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [pagination, setPagination] = useState({ page: 1, pages: 1 });
    const [loadingMore, setLoadingMore] = useState(false);

    const load = useCallback(async (page = 1, append = false) => {
        try {
            const result = await fetchNotifications({ status: filter, page, perPage: 30, search });
            setRows(current => append ? [...current, ...result.notifications] : result.notifications);
            setUnreadCount(result.unreadCount);
            setPagination(result.pagination || { page, pages: 1 });
        } catch (error) {
            Alert.alert("Notifications unavailable", error.message || "Unable to load notifications.");
        } finally {
            setLoading(false);
            setRefreshing(false);
            setLoadingMore(false);
        }
    }, [filter, search]);

    useEffect(() => { load(); }, [load]);

    const submitSearch = () => {
        setLoading(true);
        setSearch(searchInput.trim());
    };

    const loadMore = () => {
        if (loadingMore || loading || pagination.page >= pagination.pages) return;
        setLoadingMore(true);
        load(Number(pagination.page || 1) + 1, true);
    };

    const markOneRead = async (row) => {
        if (row.is_read || busyId) return;
        setBusyId(row.id);
        try {
            await markNotificationRead(row.id);
            setRows(current => current.map(item => item.id === row.id ? { ...item, is_read: true } : item));
            setUnreadCount(count => Math.max(0, count - 1));
        } catch (error) {
            Alert.alert("Unable to update notification", error.message);
        } finally { setBusyId(null); }
    };


    const openNotification = async (row) => {
        if (busyId) return;
        setBusyId(row.id);
        try {
            if (!row.is_read) {
                await markNotificationRead(row.id);
                setRows(current => current.map(item => item.id === row.id ? { ...item, is_read: true } : item));
                setUnreadCount(count => Math.max(0, count - 1));
            }
            if (typeof onOpenNotification === "function") {
                await onOpenNotification(row);
            }
        } catch (error) {
            Alert.alert("Unable to open notification", error.message || "Please try again.");
        } finally {
            setBusyId(null);
        }
    };

    const markAllRead = async () => {
        if (!unreadCount || busyId) return;
        setBusyId("all");
        try {
            await markAllNotificationsRead();
            setRows(current => current.map(item => ({ ...item, is_read: true })));
            setUnreadCount(0);
        } catch (error) {
            Alert.alert("Unable to update notifications", error.message);
        } finally { setBusyId(null); }
    };

    const unreadInView = useMemo(() => rows.filter(row => !row.is_read).length, [rows]);
    const groupedRows = useMemo(() => groupNotifications(rows), [rows]);

    if (loading) return <SafeAreaView style={styles.center}><ActivityIndicator size="large" color={BLUE} /><Text style={styles.muted}>Loading notifications...</Text></SafeAreaView>;

    return (
        <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
            <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={BLUE} />}>
                <TouchableOpacity style={styles.back} onPress={onBack}><Ionicons name="arrow-back" size={18} color={BLUE} /><Text style={styles.backText}>More</Text></TouchableOpacity>
                <View style={styles.headingRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.eyebrow}>WORKSPACE UPDATES</Text>
                        <Text style={styles.title}>Notifications</Text>
                        <Text style={styles.subtitle}>{unreadCount} unread notification{unreadCount === 1 ? "" : "s"}</Text>
                    </View>
                    <View style={styles.bell}><Ionicons name="notifications-outline" size={24} color={BLUE} /></View>
                </View>
                <View style={styles.searchRow}>
                    <TextInput value={searchInput} onChangeText={setSearchInput}
                        onSubmitEditing={submitSearch} returnKeyType="search"
                        placeholder="Search notification title or message..."
                        placeholderTextColor={MUTED} style={styles.searchInput} />
                    <TouchableOpacity style={styles.searchButton} onPress={submitSearch}>
                        <Ionicons name="search" size={17} color="#FFFFFF" />
                    </TouchableOpacity>
                </View>
                <View style={styles.toolbar}>
                    <View style={styles.filters}>
                        {[ ["all", "All"], ["unread", "Unread"], ["read", "Read"] ].map(([key, label]) => (
                            <TouchableOpacity key={key} onPress={() => setFilter(key)} style={[styles.filter, filter === key && styles.filterActive]}>
                                <Text style={[styles.filterText, filter === key && styles.filterTextActive]}>{label}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                    <TouchableOpacity disabled={!unreadCount || !!busyId} onPress={markAllRead}>
                        <Text style={[styles.readAll, (!unreadCount || !!busyId) && { opacity: 0.4 }]}>{busyId === "all" ? "Updating..." : "Read all"}</Text>
                    </TouchableOpacity>
                </View>
                {rows.length ? groupedRows.map(group => (
                    <View key={group.category} style={styles.groupSection}>
                        <View style={styles.groupHeadingRow}>
                            <Text style={styles.groupHeading}>{group.label}</Text>
                            <Text style={styles.groupCount}>{group.notifications.length}</Text>
                        </View>
                        {group.notifications.map(row => {
                            const priority = priorityDetails(row.priority);
                            return (
                                <TouchableOpacity key={row.id} activeOpacity={0.85} onPress={() => openNotification(row)} style={[styles.card, !row.is_read && styles.unreadCard, row.priority === "critical" && styles.criticalCard]}>
                                    <View style={styles.cardTop}>
                                        <View style={[styles.iconWrap, !row.is_read && styles.iconWrapUnread, row.priority === "critical" && styles.criticalIconWrap]}>
                                            <Ionicons name={row.is_read ? "notifications-outline" : "notifications"} size={18} color={row.priority === "critical" ? "#C62828" : (row.is_read ? MUTED : BLUE)} />
                                        </View>
                                        <View style={styles.cardMain}>
                                            <View style={styles.titleRow}>
                                                <Text style={styles.cardTitle}>{row.title || "BizPilot update"}</Text>
                                                {!row.is_read && <View style={styles.unreadDot} />}
                                            </View>
                                            {!!row.message && <Text style={styles.message}>{row.message}</Text>}
                                            <View style={styles.metaRow}>
                                                <Text style={styles.category}>{categoryLabel(row.category)}</Text>
                                                <Text style={styles.date}>{dateLabel(row.created_at)}</Text>
                                            </View>
                                            <View style={styles.cardBottomRow}>
                                                <View style={[styles.priorityPill, { backgroundColor: priority.background }]}>
                                                    <Ionicons name={priority.icon} size={11} color={priority.color} />
                                                    <Text style={[styles.priorityText, { color: priority.color }]}>{priority.label}</Text>
                                                </View>
                                                <Text style={styles.tapHint}>{busyId === row.id ? "Opening..." : "Tap to view related update"}</Text>
                                            </View>
                                        </View>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                )) : (
                    <View style={styles.empty}><Ionicons name="notifications-off-outline" size={30} color={MUTED} /><Text style={styles.emptyTitle}>You're all caught up</Text><Text style={styles.muted}>New business updates will appear here.</Text></View>
                )}
                {rows.length > 0 && pagination.page < pagination.pages && (
                    <TouchableOpacity style={styles.loadMoreButton} onPress={loadMore} disabled={loadingMore}>
                        {loadingMore ? <ActivityIndicator size="small" color={BLUE} /> : <Text style={styles.loadMoreText}>Load more notifications</Text>}
                    </TouchableOpacity>
                )}
                <Text style={styles.footer}>Showing {rows.length} notification{rows.length === 1 ? "" : "s"}{unreadInView ? ` · ${unreadInView} unread in this view` : ""}.</Text>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: "#F5F7FC" }, content: { padding: 18, paddingBottom: 36 }, center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F5F7FC" }, muted: { color: MUTED, marginTop: 8, fontSize: 12 },
    back: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 18 }, backText: { color: BLUE, fontWeight: "700" }, headingRow: { flexDirection: "row", alignItems: "center", marginBottom: 18 }, eyebrow: { color: BLUE, fontSize: 10, fontWeight: "800", letterSpacing: 1.4 }, title: { color: "#17233B", fontSize: 27, fontWeight: "900", marginTop: 5 }, subtitle: { color: MUTED, fontSize: 12, marginTop: 4 }, bell: { width: 48, height: 48, borderRadius: 16, backgroundColor: "#E8EEFF", alignItems: "center", justifyContent: "center" },
    searchRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }, searchInput: { flex: 1, minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: "#E2E8F2", backgroundColor: "#FFFFFF", paddingHorizontal: 12, color: "#1D2A42", fontSize: 12 }, searchButton: { width: 42, height: 42, borderRadius: 12, backgroundColor: BLUE, alignItems: "center", justifyContent: "center" },
    groupSection: { marginBottom: 7 }, groupHeadingRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 5, marginBottom: 9 }, groupHeading: { color: "#53627A", fontSize: 10, fontWeight: "900", letterSpacing: 1, textTransform: "uppercase" }, groupCount: { color: MUTED, fontSize: 10, fontWeight: "800", backgroundColor: "#E9EEF6", overflow: "hidden", borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
    loadMoreButton: { alignItems: "center", justifyContent: "center", paddingVertical: 13, marginTop: 4, marginBottom: 4, borderRadius: 12, backgroundColor: "#E8EEFF" }, loadMoreText: { color: BLUE, fontSize: 11, fontWeight: "800" },
    toolbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 13 }, filters: { flexDirection: "row", gap: 7 }, filter: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18, backgroundColor: "#EEF1F7" }, filterActive: { backgroundColor: "#E5ECFF" }, filterText: { color: "#69768B", fontSize: 11, fontWeight: "700" }, filterTextActive: { color: BLUE }, readAll: { color: BLUE, fontSize: 11, fontWeight: "800" },
    card: { backgroundColor: "#FFFFFF", borderRadius: 15, padding: 14, marginBottom: 9, borderWidth: 1, borderColor: "#E7ECF5" }, unreadCard: { borderColor: "#C9D7FF", backgroundColor: "#FCFDFF" }, criticalCard: { borderColor: "#F0B8B8", backgroundColor: "#FFFCFC" }, cardTop: { flexDirection: "row", gap: 11 }, iconWrap: { width: 36, height: 36, borderRadius: 12, backgroundColor: "#F0F3F8", alignItems: "center", justifyContent: "center" }, iconWrapUnread: { backgroundColor: "#E8EEFF" }, criticalIconWrap: { backgroundColor: "#FDECEC" }, cardMain: { flex: 1 }, titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }, cardTitle: { color: "#1D2A42", fontSize: 13, fontWeight: "800", flex: 1 }, unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: BLUE }, message: { color: "#65738A", fontSize: 12, lineHeight: 18, marginTop: 6 }, metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 9 }, category: { color: BLUE, fontSize: 9, fontWeight: "800", textTransform: "uppercase" }, date: { color: MUTED, fontSize: 9 }, cardBottomRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginTop: 8 }, priorityPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 8 }, priorityText: { fontSize: 8, fontWeight: "900", letterSpacing: 0.5 }, tapHint: { color: BLUE, fontSize: 10, fontWeight: "700" }, empty: { alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 30, marginTop: 8 }, emptyTitle: { color: "#1D2A42", fontWeight: "800", marginTop: 10 }, footer: { color: MUTED, fontSize: 10, marginTop: 12 },
});
