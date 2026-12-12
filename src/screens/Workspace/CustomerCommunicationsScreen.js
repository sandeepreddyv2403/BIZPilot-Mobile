import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator, Alert, FlatList, Modal, RefreshControl,
    ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View,
} from "react-native";
import {
    createMobileCommunicationTemplate, fetchMobileCommunicationDetails,
    fetchMobileCommunications, fetchMobileCommunicationTemplates,
    retryMobileCommunication, updateMobileCommunicationTemplate,
} from "../../api/customerCommunicationApi";

const COLORS = { ink: "#263247", muted: "#77849A", primary: "#3867F0", bg: "#F5F7FB", border: "#E3E9F2", white: "#FFFFFF", green: "#168A67", red: "#C94D5A", amber: "#B7791F" };
const STATUSES = ["all", "queued", "sending", "sent", "delivered", "failed"];
const EVENTS = ["service_job.created", "service_job.status_changed", "service_job.assignment_changed"];

function label(value) { return String(value || "—").replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase()); }
function dateText(value) { if (!value) return "—"; const d = new Date(value); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
function statusColor(status) { return status === "failed" ? COLORS.red : ["sent", "delivered"].includes(status) ? COLORS.green : COLORS.amber; }

export default function CustomerCommunicationsScreen() {
    const [section, setSection] = useState("history");
    const [status, setStatus] = useState("all");
    const [items, setItems] = useState([]);
    const [templates, setTemplates] = useState([]);
    const [pagination, setPagination] = useState({});
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selected, setSelected] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [retrying, setRetrying] = useState(null);
    const [editorVisible, setEditorVisible] = useState(false);
    const [editing, setEditing] = useState(null);
    const [saving, setSaving] = useState(false);
    const emptyForm = { name: "", event_type: EVENTS[0], channel: "email", language: "en", subject_template: "", body_template: "", is_active: true };
    const [form, setForm] = useState(emptyForm);

    const load = useCallback(async (quiet = false) => {
        if (!quiet) setLoading(true);
        try {
            if (section === "history") {
                const result = await fetchMobileCommunications({ page: 1, perPage: 50, status });
                setItems(result.items); setPagination(result.pagination);
            } else {
                setTemplates(await fetchMobileCommunicationTemplates(true));
            }
        } catch (error) { Alert.alert("Unable to load communications", error.message); }
        finally { setLoading(false); setRefreshing(false); }
    }, [section, status]);

    useEffect(() => { load(); }, [load]);
    const refresh = () => { setRefreshing(true); load(true); };

    const openDetails = async (row) => {
        setSelected(row); setDetailLoading(true);
        try { setSelected(await fetchMobileCommunicationDetails(row.id)); }
        catch (error) { Alert.alert("Unable to load message", error.message); }
        finally { setDetailLoading(false); }
    };

    const retry = (row) => Alert.alert("Retry email?", "This will queue the failed email for another delivery attempt.", [
        { text: "Cancel", style: "cancel" },
        { text: "Retry", onPress: async () => {
            setRetrying(row.id);
            try { await retryMobileCommunication(row.id); Alert.alert("Queued", "The email has been queued for retry."); await load(true); setSelected(null); }
            catch (error) { Alert.alert("Retry failed", error.message); }
            finally { setRetrying(null); }
        } },
    ]);

    const startCreate = () => { setEditing(null); setForm(emptyForm); setEditorVisible(true); };
    const startEdit = (template) => { setEditing(template); setForm({ ...emptyForm, ...template }); setEditorVisible(true); };
    const saveTemplate = async () => {
        if (!form.name.trim() || !form.body_template.trim()) { Alert.alert("Missing details", "Enter a template name and message body."); return; }
        setSaving(true);
        try {
            const payload = { ...form, name: form.name.trim(), body_template: form.body_template.trim(), subject_template: form.subject_template.trim() || null };
            if (editing) await updateMobileCommunicationTemplate(editing.id, payload);
            else await createMobileCommunicationTemplate(payload);
            setEditorVisible(false); Alert.alert("Saved", "Email template saved successfully."); await load(true);
        } catch (error) { Alert.alert("Unable to save template", error.message); }
        finally { setSaving(false); }
    };

    const counts = useMemo(() => STATUSES.reduce((acc, key) => { acc[key] = key === "all" ? items.length : items.filter(x => x.status === key).length; return acc; }, {}), [items]);

    const renderMessage = ({ item }) => (
        <TouchableOpacity style={styles.card} activeOpacity={0.85} onPress={() => openDetails(item)}>
            <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{item.subject || "Customer update"}</Text>
                <View style={[styles.badge, { backgroundColor: `${statusColor(item.status)}18` }]}><Text style={[styles.badgeText, { color: statusColor(item.status) }]}>{label(item.status)}</Text></View>
            </View>
            <Text style={styles.cardSub}>{label(item.channel)} · {item.recipient || "Recipient unavailable"}</Text>
            <View style={styles.rowBetween}><Text style={styles.muted}>{dateText(item.created_at)}</Text><Text style={styles.link}>View details ›</Text></View>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <View style={styles.header}><View><Text style={styles.eyebrow}>CUSTOMER EXPERIENCE</Text><Text style={styles.title}>Communications</Text><Text style={styles.subtitle}>Email history, delivery status and templates</Text></View><TouchableOpacity style={styles.refreshButton} onPress={refresh}><Text style={styles.refreshText}>↻</Text></TouchableOpacity></View>
            <View style={styles.sectionTabs}>
                <TouchableOpacity onPress={() => setSection("history")} style={[styles.sectionTab, section === "history" && styles.sectionTabActive]}><Text style={[styles.sectionTabText, section === "history" && styles.sectionTabTextActive]}>Message history</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => setSection("templates")} style={[styles.sectionTab, section === "templates" && styles.sectionTabActive]}><Text style={[styles.sectionTabText, section === "templates" && styles.sectionTabTextActive]}>Email templates</Text></TouchableOpacity>
            </View>
            {section === "history" ? <>
                <ScrollView horizontal style={styles.filterScroller} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{STATUSES.map(key => <TouchableOpacity key={key} onPress={() => setStatus(key)} style={[styles.filter, status === key && styles.filterActive]}><Text style={[styles.filterText, status === key && styles.filterTextActive]}>{label(key)}</Text></TouchableOpacity>)}</ScrollView>
                {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.primary} /><Text style={styles.muted}>Loading communication history...</Text></View> : <FlatList data={items} keyExtractor={x => x.id} renderItem={renderMessage} contentContainerStyle={styles.list} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />} ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyTitle}>No messages found</Text><Text style={styles.muted}>Customer emails generated by your business workflows will appear here.</Text></View>} ListFooterComponent={pagination.total > items.length ? <Text style={styles.muted}>Showing {items.length} of {pagination.total} messages. More history is available on web.</Text> : null} />}
            </> : <>
                <View style={styles.templateHeader}><Text style={styles.muted}>Manage reusable customer email templates.</Text><TouchableOpacity style={styles.primaryButton} onPress={startCreate}><Text style={styles.primaryButtonText}>＋ New template</Text></TouchableOpacity></View>
                {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.primary} /></View> : <FlatList data={templates} keyExtractor={x => x.id} contentContainerStyle={styles.list} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />} renderItem={({ item }) => <TouchableOpacity style={styles.card} onPress={() => startEdit(item)}><View style={styles.rowBetween}><Text style={styles.cardTitle}>{item.name}</Text><Text style={[styles.activeText, { color: item.is_active ? COLORS.green : COLORS.muted }]}>{item.is_active ? "ACTIVE" : "INACTIVE"}</Text></View><Text style={styles.cardSub}>{label(item.event_type)} · {item.language?.toUpperCase()} · Email</Text><Text style={styles.muted} numberOfLines={2}>{item.subject_template || item.body_template}</Text><Text style={styles.link}>Edit template ›</Text></TouchableOpacity>} ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyTitle}>No email templates</Text><Text style={styles.muted}>Create a template for a supported service-job event.</Text></View>} />}
            </>}

            <Modal visible={!!selected} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
                <View style={styles.modalBackdrop}><View style={styles.modalCard}><View style={styles.rowBetween}><Text style={styles.modalTitle}>Message details</Text><TouchableOpacity onPress={() => setSelected(null)}><Text style={styles.close}>×</Text></TouchableOpacity></View>
                    {detailLoading ? <ActivityIndicator color={COLORS.primary} /> : selected && <ScrollView>
                        <Detail label="Recipient" value={selected.recipient} /><Detail label="Status" value={label(selected.status)} /><Detail label="Channel" value={label(selected.channel)} /><Detail label="Created" value={dateText(selected.created_at)} /><Detail label="Sent" value={dateText(selected.sent_at)} /><Detail label="Delivered" value={dateText(selected.delivered_at)} /><Detail label="Attempts" value={String(selected.attempt_count ?? 0)} />
                        <Text style={styles.detailLabel}>Message content</Text><Text style={styles.messageBody}>{selected.message_body || "Message content unavailable."}</Text>
                        {!!selected.last_error && <><Text style={styles.detailLabel}>Last delivery error</Text><Text style={styles.errorText}>{selected.last_error}</Text></>}
                        {selected.status === "failed" && <TouchableOpacity style={styles.primaryButton} disabled={retrying === selected.id} onPress={() => retry(selected)}><Text style={styles.primaryButtonText}>{retrying === selected.id ? "Retrying..." : "Retry email"}</Text></TouchableOpacity>}
                    </ScrollView>}
                </View></View>
            </Modal>

            <Modal visible={editorVisible} transparent animationType="slide" onRequestClose={() => setEditorVisible(false)}>
                <View style={styles.modalBackdrop}><View style={styles.modalCard}><View style={styles.rowBetween}><Text style={styles.modalTitle}>{editing ? "Edit email template" : "New email template"}</Text><TouchableOpacity onPress={() => setEditorVisible(false)}><Text style={styles.close}>×</Text></TouchableOpacity></View>
                    <ScrollView keyboardShouldPersistTaps="handled">
                        <Field label="Template name" value={form.name} onChangeText={v => setForm(p => ({ ...p, name: v }))} placeholder="Job created notification" />
                        <Text style={styles.fieldLabel}>Trigger event</Text><View style={styles.choiceRow}>{EVENTS.map(event => <TouchableOpacity key={event} onPress={() => setForm(p => ({ ...p, event_type: event }))} style={[styles.choice, form.event_type === event && styles.choiceActive]}><Text style={[styles.choiceText, form.event_type === event && styles.choiceTextActive]}>{label(event)}</Text></TouchableOpacity>)}</View>
                        <Text style={styles.fieldLabel}>Language</Text><View style={styles.choiceRow}>{["en", "te"].map(lang => <TouchableOpacity key={lang} onPress={() => setForm(p => ({ ...p, language: lang }))} style={[styles.choice, form.language === lang && styles.choiceActive]}><Text style={[styles.choiceText, form.language === lang && styles.choiceTextActive]}>{lang === "en" ? "English" : "Telugu"}</Text></TouchableOpacity>)}</View>
                        <Field label="Email subject" value={form.subject_template} onChangeText={v => setForm(p => ({ ...p, subject_template: v }))} placeholder="Your job {{job.job_number}} update" />
                        <Text style={styles.fieldLabel}>Email body</Text><TextInput style={[styles.input, styles.multiline]} value={form.body_template} onChangeText={v => setForm(p => ({ ...p, body_template: v }))} multiline placeholder="Hello {{customer.name}}, ..." placeholderTextColor="#98A2B3" />
                        <View style={styles.switchRow}><Text style={styles.fieldLabel}>Template active</Text><Switch value={form.is_active} onValueChange={v => setForm(p => ({ ...p, is_active: v }))} trackColor={{ true: "#A9BDFB" }} thumbColor={form.is_active ? COLORS.primary : "#E5E7EB"} /></View>
                        <TouchableOpacity style={styles.primaryButton} disabled={saving} onPress={saveTemplate}><Text style={styles.primaryButtonText}>{saving ? "Saving..." : "Save template"}</Text></TouchableOpacity>
                    </ScrollView>
                </View></View>
            </Modal>
        </View>
    );
}

function Detail({ label: title, value }) { return <View style={styles.detailRow}><Text style={styles.detailLabel}>{title}</Text><Text style={styles.detailValue}>{value || "—"}</Text></View>; }
function Field({ label: title, ...props }) { return <View><Text style={styles.fieldLabel}>{title}</Text><TextInput style={styles.input} placeholderTextColor="#98A2B3" {...props} /></View>; }

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.bg, paddingHorizontal: 16, paddingTop: 16 },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
    eyebrow: { color: COLORS.primary, fontSize: 9, fontWeight: "900", letterSpacing: 1.5 }, title: { color: COLORS.ink, fontSize: 23, fontWeight: "900", marginTop: 4 }, subtitle: { color: COLORS.muted, fontSize: 11, marginTop: 4 },
    refreshButton: { width: 40, height: 40, borderRadius: 13, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" }, refreshText: { color: COLORS.primary, fontSize: 24 },
    sectionTabs: { flexDirection: "row", backgroundColor: "#EAEFF7", borderRadius: 12, padding: 4, marginBottom: 12 }, sectionTab: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 9 }, sectionTabActive: { backgroundColor: COLORS.white, elevation: 2 }, sectionTabText: { color: COLORS.muted, fontSize: 11, fontWeight: "700" }, sectionTabTextActive: { color: COLORS.primary },
    filterScroller: { height: 44, flexGrow: 0, flexShrink: 0, marginBottom: 10 }, filters: { alignItems: "center", gap: 8, paddingRight: 12 }, filter: { borderRadius: 20, paddingHorizontal: 15, paddingVertical: 8, minHeight: 34, justifyContent: "center", backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border }, filterActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary }, filterText: { color: COLORS.muted, fontSize: 10, fontWeight: "700" }, filterTextActive: { color: COLORS.white },
    list: { paddingBottom: 28, gap: 10 }, card: { padding: 15, borderRadius: 15, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, gap: 8 }, rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 }, cardTitle: { color: COLORS.ink, fontSize: 13, fontWeight: "800", flex: 1 }, cardSub: { color: COLORS.muted, fontSize: 11 }, muted: { color: COLORS.muted, fontSize: 10, lineHeight: 16 }, link: { color: COLORS.primary, fontSize: 10, fontWeight: "800", alignSelf: "flex-end" }, badge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 }, badgeText: { fontSize: 9, fontWeight: "900" },
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 }, empty: { padding: 28, alignItems: "center", backgroundColor: COLORS.white, borderRadius: 15, gap: 8, marginTop: 15 }, emptyTitle: { color: COLORS.ink, fontSize: 15, fontWeight: "800" }, templateHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10, paddingBottom: 12 }, primaryButton: { backgroundColor: COLORS.primary, paddingHorizontal: 15, paddingVertical: 12, borderRadius: 11, alignItems: "center", marginTop: 12 }, primaryButtonText: { color: COLORS.white, fontWeight: "800", fontSize: 11 }, activeText: { fontSize: 9, fontWeight: "900" },
    modalBackdrop: { flex: 1, backgroundColor: "rgba(20,30,50,.45)", justifyContent: "flex-end" }, modalCard: { maxHeight: "90%", minHeight: "55%", backgroundColor: COLORS.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 19, gap: 14 }, modalTitle: { color: COLORS.ink, fontSize: 17, fontWeight: "900" }, close: { color: COLORS.muted, fontSize: 28 }, detailRow: { paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: COLORS.border }, detailLabel: { color: COLORS.muted, fontSize: 10, fontWeight: "800", marginTop: 10, marginBottom: 5 }, detailValue: { color: COLORS.ink, fontSize: 12, fontWeight: "700" }, messageBody: { color: COLORS.ink, fontSize: 12, lineHeight: 19, backgroundColor: COLORS.bg, borderRadius: 11, padding: 13 }, errorText: { color: COLORS.red, fontSize: 11, lineHeight: 17 }, fieldLabel: { color: COLORS.ink, fontSize: 11, fontWeight: "800", marginTop: 12, marginBottom: 6 }, input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, color: COLORS.ink, fontSize: 12, backgroundColor: COLORS.white }, multiline: { minHeight: 120, textAlignVertical: "top" }, choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, choice: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 9, padding: 9 }, choiceActive: { borderColor: COLORS.primary, backgroundColor: "#EEF3FF" }, choiceText: { color: COLORS.muted, fontSize: 10 }, choiceTextActive: { color: COLORS.primary, fontWeight: "800" }, switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
});
