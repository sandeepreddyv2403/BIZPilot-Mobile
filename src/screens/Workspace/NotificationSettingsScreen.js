import React, { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
    fetchNotificationPreferences,
    saveNotificationPreferences,
} from "../../api/notificationPreferencesApi";

const OPTIONS = [
    { key: "push_jobs", title: "Service job alerts", description: "New jobs and job status updates", icon: "briefcase-outline" },
    { key: "push_expenses", title: "Expense alerts", description: "Technician expense submissions and decisions", icon: "wallet-outline" },
    { key: "push_inventory", title: "Inventory alerts", description: "Low-stock notifications", icon: "cube-outline" },
    { key: "push_reminders", title: "Service reminders", description: "Customer service reminders becoming due", icon: "calendar-outline" },
    { key: "push_general", title: "Other notifications", description: "General business and workflow alerts", icon: "notifications-outline" },
];

const DEFAULTS = {
    push_jobs: true,
    push_expenses: true,
    push_inventory: true,
    push_reminders: true,
    push_general: true,
};

export default function NotificationSettingsScreen({ onBack }) {
    const [preferences, setPreferences] = useState(DEFAULTS);
    const [registeredDevices, setRegisteredDevices] = useState(0);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const result = await fetchNotificationPreferences();
            setPreferences({ ...DEFAULTS, ...(result.preferences || {}) });
            setRegisteredDevices(result.registered_devices || 0);
        } catch (error) {
            Alert.alert("Notification settings", error.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const toggle = (key, value) => {
        setPreferences(current => ({ ...current, [key]: value }));
    };

    const save = async () => {
        setSaving(true);
        try {
            const result = await saveNotificationPreferences(preferences);
            setPreferences({ ...DEFAULTS, ...(result.preferences || {}) });
            Alert.alert("Saved", "Your push notification preferences have been updated.");
        } catch (error) {
            Alert.alert("Unable to save", error.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <View style={styles.center}><ActivityIndicator size="large" color="#3867F0" /><Text style={styles.muted}>Loading notification settings...</Text></View>;
    }

    return (
        <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
            <TouchableOpacity onPress={onBack} style={styles.back}>
                <Ionicons name="arrow-back" size={18} color="#243A52" />
                <Text style={styles.backText}>More</Text>
            </TouchableOpacity>

            <Text style={styles.eyebrow}>PREFERENCES</Text>
            <Text style={styles.title}>Notification settings</Text>
            <Text style={styles.subtitle}>Choose which business alerts can appear as mobile push notifications.</Text>

            <View style={styles.infoCard}>
                <Ionicons name="information-circle-outline" size={20} color="#3867F0" />
                <Text style={styles.infoText}>In-app notifications remain available in your Notification Center. These switches control push notifications on this device and your other registered devices.</Text>
            </View>

            <View style={styles.deviceCard}>
                <View style={styles.deviceIcon}><Ionicons name="phone-portrait-outline" size={20} color="#3867F0" /></View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.deviceTitle}>Registered devices</Text>
                    <Text style={styles.deviceSub}>{registeredDevices} active device(s) linked to this account</Text>
                </View>
            </View>

            <Text style={styles.sectionTitle}>Push notification categories</Text>
            {OPTIONS.map(option => (
                <View key={option.key} style={styles.option}>
                    <View style={styles.optionIcon}><Ionicons name={option.icon} size={20} color="#3867F0" /></View>
                    <View style={styles.optionCopy}>
                        <Text style={styles.optionTitle}>{option.title}</Text>
                        <Text style={styles.optionDescription}>{option.description}</Text>
                    </View>
                    <Switch
                        value={!!preferences[option.key]}
                        onValueChange={value => toggle(option.key, value)}
                        trackColor={{ false: "#D9E0EA", true: "#AFC4FF" }}
                        thumbColor={preferences[option.key] ? "#3867F0" : "#FFFFFF"}
                    />
                </View>
            ))}

            <TouchableOpacity style={[styles.saveButton, saving && styles.disabled]} onPress={save} disabled={saving}>
                {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>Save preferences</Text>}
            </TouchableOpacity>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: "#F3F6FC" },
    content: { padding: 20, paddingBottom: 40 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F3F6FC" },
    muted: { marginTop: 10, color: "#75839A", fontSize: 12 },
    back: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", paddingVertical: 8, paddingRight: 14 },
    backText: { color: "#243A52", fontWeight: "800", marginLeft: 7 },
    eyebrow: { color: "#3867F0", fontSize: 10, fontWeight: "900", letterSpacing: 1.5, marginTop: 15 },
    title: { color: "#1D2C43", fontSize: 25, fontWeight: "900", marginTop: 6 },
    subtitle: { color: "#78869B", fontSize: 13, lineHeight: 19, marginTop: 7, marginBottom: 17 },
    infoCard: { flexDirection: "row", alignItems: "flex-start", backgroundColor: "#EAF0FF", borderRadius: 15, padding: 13, marginBottom: 13 },
    infoText: { flex: 1, color: "#536987", fontSize: 11, lineHeight: 17, marginLeft: 9 },
    deviceCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: "#E2E8F2", padding: 14, marginBottom: 23 },
    deviceIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: "#EAF0FF", alignItems: "center", justifyContent: "center", marginRight: 11 },
    deviceTitle: { color: "#243A52", fontSize: 13, fontWeight: "900" },
    deviceSub: { color: "#8592A6", fontSize: 11, marginTop: 4 },
    sectionTitle: { color: "#243A52", fontSize: 14, fontWeight: "900", marginBottom: 10 },
    option: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F2", borderRadius: 15, padding: 13, marginBottom: 9 },
    optionIcon: { width: 39, height: 39, borderRadius: 12, backgroundColor: "#EEF3FF", alignItems: "center", justifyContent: "center", marginRight: 11 },
    optionCopy: { flex: 1, paddingRight: 8 },
    optionTitle: { color: "#26364E", fontSize: 12, fontWeight: "900" },
    optionDescription: { color: "#8793A6", fontSize: 10, marginTop: 4, lineHeight: 14 },
    saveButton: { backgroundColor: "#3867F0", paddingVertical: 15, borderRadius: 14, alignItems: "center", marginTop: 14 },
    saveText: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
    disabled: { opacity: 0.6 },
});
