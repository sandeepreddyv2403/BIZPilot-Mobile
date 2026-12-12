import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { createServiceReminder, fetchServiceReminders, fetchServiceReminderInsights, fetchMobileCustomers, updateServiceReminder } from "../../api/bizpilotApi";

const BLUE = "#3867F0";
const MUTED = "#8290A5";

function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function ServiceRemindersScreen({ onBack }) {
    const [rows, setRows] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [insights, setInsights] = useState(null);
    const [selectedCustomer, setSelectedCustomer] = useState("");
    const [title, setTitle] = useState("Follow up for next service");
    const [note, setNote] = useState("");
    const [dueAt, setDueAt] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 16));
    const [filter, setFilter] = useState("scheduled");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

const load = useCallback(async () => {
    try {
        const functions = {
            fetchServiceReminders,
            fetchMobileCustomers,
            fetchServiceReminderInsights,
        };

        // Identify missing or incorrectly imported functions.
        for (const [name, fn] of Object.entries(functions)) {
            if (typeof fn !== "function") {
                throw new Error(`${name} is not a function. Check its import/export.`);
            }
        }

        let reminders = [];
        let customerRows = [];
        let insightData = null;

        try {
            reminders = await fetchServiceReminders("all");
        } catch (error) {
            throw new Error(`Reminders API: ${error.message}`);
        }

        try {
            customerRows = await fetchMobileCustomers();
        } catch (error) {
            throw new Error(`Customers API: ${error.message}`);
        }

        try {
            insightData = await fetchServiceReminderInsights();
        } catch (error) {
            console.warn("Reminder insights unavailable:", error);
        }

        setRows(Array.isArray(reminders) ? reminders : []);
        setInsights(insightData);
        setCustomers(Array.isArray(customerRows) ? customerRows : []);

        if (!selectedCustomer && customerRows.length) {
            setSelectedCustomer(String(customerRows[0].id));
        }
    } catch (error) {
        console.error("M6 SERVICE REMINDERS ERROR:", error);
        Alert.alert(
            "Reminders unavailable",
            error.message || "Unable to load reminders."
        );
    } finally {
        setLoading(false);
        setRefreshing(false);
    }
}, [selectedCustomer]);


    useEffect(() => { load(); }, [load]);

    const filtered = useMemo(() => rows.filter(row => filter === "all" || row.status === filter), [rows, filter]);

    const create = async () => {
        if (!selectedCustomer) return Alert.alert("Select customer", "Add a customer before creating a reminder.");
        if (!title.trim()) return Alert.alert("Title required", "Enter a reminder title.");
        const parsed = new Date(dueAt);
        if (Number.isNaN(parsed.getTime())) return Alert.alert("Invalid date", "Use YYYY-MM-DDTHH:mm format.");
        setSaving(true);
        try {
            await createServiceReminder({ customer_id: selectedCustomer, title: title.trim(), note: note.trim(), due_at: parsed.toISOString() });
            setNote("");
            Alert.alert("Reminder created", "The reminder is saved. Its customer email will be queued automatically when it becomes due.");
            await load();
        } catch (error) { Alert.alert("Could not create reminder", error.message); }
        finally { setSaving(false); }
    };

    const act = async (row, action) => {
        try {
            const payload = action === "reschedule"
                ? { action, due_at: new Date(new Date(row.due_at).getTime() + 86400000).toISOString() }
                : { action };
            await updateServiceReminder(row.id, payload);
            await load();
        }
        catch (error) { Alert.alert("Update failed", error.message); }
    };

    if (loading) return <SafeAreaView style={styles.center}><ActivityIndicator size="large" color={BLUE} /><Text style={styles.muted}>Loading customer reminders...</Text></SafeAreaView>;

    return (
        <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
            <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={BLUE} />} keyboardShouldPersistTaps="handled">
                <TouchableOpacity style={styles.back} onPress={onBack}><Ionicons name="arrow-back" size={18} color={BLUE} /><Text style={styles.backText}>More</Text></TouchableOpacity>
                <Text style={styles.eyebrow}>CUSTOMER RETENTION</Text>
                <Text style={styles.title}>Service reminders</Text>
                <Text style={styles.subtitle}>Schedule follow-ups and automatically email customers when they are due.</Text>

                <View style={styles.insightRow}>
                    <View style={styles.insightCard}><Text style={styles.insightValue}>{insights?.repeat_customer_count ?? "—"}</Text><Text style={styles.insightLabel}>Repeat customers</Text></View>
                    <View style={styles.insightCard}><Text style={styles.insightValue}>{insights?.customers_to_reengage_count ?? "—"}</Text><Text style={styles.insightLabel}>Re-engage (60d+)</Text></View>
                    <View style={styles.insightCard}><Text style={styles.insightValue}>{insights?.overdue_reminder_count ?? "—"}</Text><Text style={styles.insightLabel}>Overdue</Text></View>
                </View>

                <View style={styles.panel}>
                    <Text style={styles.panelTitle}>Create a reminder</Text>
                    <Text style={styles.label}>CUSTOMER</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.customerRow}>
                        {customers.map(customer => <TouchableOpacity key={customer.id} onPress={() => setSelectedCustomer(String(customer.id))} style={[styles.customerChip, selectedCustomer === String(customer.id) && styles.customerChipActive]}><Text style={[styles.customerText, selectedCustomer === String(customer.id) && styles.customerTextActive]}>{customer.customer_name || customer.name || "Customer"}</Text></TouchableOpacity>)}
                    </ScrollView>
                    <Text style={styles.label}>REMINDER TITLE</Text>
                    <TextInput value={title} onChangeText={setTitle} placeholder="e.g. Annual AC service follow-up" style={styles.input} />
                    <Text style={styles.label}>DUE DATE & TIME</Text>
                    <TextInput value={dueAt} onChangeText={setDueAt} placeholder="YYYY-MM-DDTHH:mm" style={styles.input} autoCapitalize="none" />
                    <Text style={styles.helper}>Use local date/time, for example 2026-12-15T10:30.</Text>
                    <Text style={styles.label}>NOTE (OPTIONAL)</Text>
                    <TextInput value={note} onChangeText={setNote} placeholder="What should the customer be reminded about?" style={[styles.input, styles.note]} multiline />
                    <TouchableOpacity style={[styles.primary, saving && { opacity: 0.6 }]} disabled={saving} onPress={create}><Text style={styles.primaryText}>{saving ? "Saving..." : "Create reminder"}</Text></TouchableOpacity>
                </View>

                <View style={styles.filterRow}>{[["scheduled", "Upcoming"], ["completed", "Completed"], ["cancelled", "Cancelled"], ["all", "All"]].map(([key, label]) => <TouchableOpacity key={key} onPress={() => setFilter(key)} style={[styles.filter, filter === key && styles.filterActive]}><Text style={[styles.filterText, filter === key && styles.filterTextActive]}>{label}</Text></TouchableOpacity>)}</View>
                {filtered.length ? filtered.map(row => (
                    <View key={row.id} style={styles.reminderCard}>
                        <View style={styles.cardTop}><Text style={styles.cardTitle}>{row.title}</Text><View style={[styles.status, row.is_overdue && styles.overdue]}><Text style={styles.statusText}>{row.is_overdue ? "OVERDUE" : row.status.toUpperCase()}</Text></View></View>
                        <Text style={styles.customerName}>{row.customer_name}</Text>
                        <Text style={styles.date}><Ionicons name="calendar-outline" size={14} color={MUTED} />  {formatDate(row.due_at)}</Text>
                        {!!row.note && <Text style={styles.noteText}>{row.note}</Text>}
                        <Text style={styles.email}>Customer email: {row.email_status || "pending"}</Text>
                        {row.status === "scheduled" && <View style={styles.actions}><TouchableOpacity onPress={() => act(row, "complete")} style={styles.complete}><Text style={styles.completeText}>Mark complete</Text></TouchableOpacity><TouchableOpacity onPress={() => act(row, "reschedule")} style={styles.reschedule}><Text style={styles.rescheduleText}>+1 day</Text></TouchableOpacity><TouchableOpacity onPress={() => act(row, "cancel")} style={styles.cancel}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity></View>}
                    </View>
                )) : <View style={styles.empty}><Ionicons name="calendar-clear-outline" size={28} color={MUTED} /><Text style={styles.emptyText}>No reminders in this view.</Text></View>}
                <Text style={styles.footer}>Emails are processed by the BizPilot background worker. A customer without an email address is marked as skipped.</Text>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe:{flex:1,backgroundColor:"#F5F7FC"},content:{padding:18,paddingBottom:36},center:{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:"#F5F7FC"},muted:{color:MUTED,marginTop:10},back:{flexDirection:"row",alignItems:"center",gap:7,marginBottom:18},backText:{color:BLUE,fontWeight:"700"},eyebrow:{fontSize:10,letterSpacing:1.5,color:BLUE,fontWeight:"800"},title:{fontSize:27,fontWeight:"900",color:"#17233B",marginTop:5},subtitle:{fontSize:13,color:MUTED,lineHeight:19,marginTop:5,marginBottom:18},insightRow:{flexDirection:"row",gap:8,marginBottom:14},insightCard:{flex:1,backgroundColor:"#FFFFFF",borderRadius:13,padding:11,borderWidth:1,borderColor:"#E7ECF5"},insightValue:{fontSize:21,fontWeight:"900",color:"#17233B"},insightLabel:{fontSize:9,color:MUTED,marginTop:4,fontWeight:"700"},panel:{backgroundColor:"#FFFFFF",borderRadius:18,padding:16,borderWidth:1,borderColor:"#E7ECF5",marginBottom:16},panelTitle:{fontSize:17,fontWeight:"800",color:"#17233B",marginBottom:14},label:{fontSize:10,fontWeight:"800",letterSpacing:1,color:"#7B879B",marginTop:12,marginBottom:7},customerRow:{flexDirection:"row"},customerChip:{paddingHorizontal:12,paddingVertical:9,borderRadius:20,backgroundColor:"#F0F3F9",marginRight:7},customerChipActive:{backgroundColor:"#E8EEFF",borderWidth:1,borderColor:BLUE},customerText:{fontSize:12,color:"#526078",fontWeight:"600"},customerTextActive:{color:BLUE},input:{backgroundColor:"#F7F9FD",borderWidth:1,borderColor:"#E4EAF4",borderRadius:11,paddingHorizontal:12,paddingVertical:11,color:"#1D2A42",fontSize:13},note:{minHeight:72,textAlignVertical:"top"},helper:{fontSize:10,color:MUTED,marginTop:5},primary:{backgroundColor:BLUE,borderRadius:12,padding:14,alignItems:"center",marginTop:16},primaryText:{color:"#FFFFFF",fontWeight:"800"},filterRow:{flexDirection:"row",flexWrap:"wrap",gap:7,marginBottom:12},filter:{paddingHorizontal:12,paddingVertical:8,borderRadius:18,backgroundColor:"#EEF1F7"},filterActive:{backgroundColor:"#E5ECFF"},filterText:{fontSize:11,color:"#69768B",fontWeight:"700"},filterTextActive:{color:BLUE},reminderCard:{backgroundColor:"#FFFFFF",borderRadius:16,padding:15,marginBottom:10,borderWidth:1,borderColor:"#E7ECF5"},cardTop:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},cardTitle:{fontSize:14,fontWeight:"800",color:"#1D2A42",flex:1},status:{backgroundColor:"#EAF5EF",paddingHorizontal:8,paddingVertical:5,borderRadius:12},overdue:{backgroundColor:"#FFF0F0"},statusText:{fontSize:9,fontWeight:"900",color:"#25865C"},customerName:{fontSize:12,color:"#526078",marginTop:8,fontWeight:"700"},date:{fontSize:11,color:MUTED,marginTop:7},noteText:{fontSize:12,color:"#65738A",marginTop:8,lineHeight:18},email:{fontSize:10,color:MUTED,marginTop:9},actions:{flexDirection:"row",gap:9,marginTop:12},complete:{backgroundColor:"#EAF5EF",paddingHorizontal:12,paddingVertical:8,borderRadius:9},completeText:{color:"#25865C",fontWeight:"800",fontSize:11},reschedule:{backgroundColor:"#EEF3FF",paddingHorizontal:12,paddingVertical:8,borderRadius:9},rescheduleText:{color:BLUE,fontWeight:"800",fontSize:11},cancel:{backgroundColor:"#FFF0F0",paddingHorizontal:12,paddingVertical:8,borderRadius:9},cancelText:{color:"#C34D59",fontWeight:"800",fontSize:11},empty:{alignItems:"center",padding:30,backgroundColor:"#FFFFFF",borderRadius:16},emptyText:{color:MUTED,marginTop:9},footer:{fontSize:10,color:MUTED,lineHeight:16,marginTop:10},overdue:{backgroundColor:"#FFF0F0"}
});
