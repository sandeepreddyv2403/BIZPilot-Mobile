import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import theme from "../../theme";

import {
    createMobileServiceJob,
    fetchMobileCustomers,
    fetchMobileTechnicians,
    fetchMobileTechnicianInvitations,
    inviteMobileTechnician,
    revokeMobileTechnicianInvitation,
} from "../../api/bizpilotApi";

const C = theme.colors;

function Field({ label, value, onChangeText, placeholder, multiline, keyboardType }) {
    return (
        <View style={s.fieldWrap}>
            <Text style={s.label}>{label}</Text>
            <TextInput
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder || label}
                placeholderTextColor="#9AA397"
                multiline={!!multiline}
                keyboardType={keyboardType || "default"}
                style={[s.input, multiline && s.multiline]}
                textAlignVertical={multiline ? "top" : "center"}
                autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"}
            />
        </View>
    );
}

function Choice({ label, selected, onPress }) {
    return (
        <TouchableOpacity onPress={onPress} style={[s.choice, selected && s.choiceActive]}>
            <Text style={[s.choiceText, selected && s.choiceTextActive]}>{label}</Text>
        </TouchableOpacity>
    );
}

function Action({ label, onPress, disabled, secondary }) {
    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={disabled}
            style={[s.action, secondary && s.actionSecondary, disabled && { opacity: 0.55 }]}
        >
            <Text style={[s.actionText, secondary && s.actionSecondaryText]}>{label}</Text>
        </TouchableOpacity>
    );
}

export function CreateJobScreen({ onCreated, onCancel }) {
    const [customers, setCustomers] = useState([]);
    const [technicians, setTechnicians] = useState([]);
    const [loadingOptions, setLoadingOptions] = useState(true);
    const [saving, setSaving] = useState(false);
    const [customerId, setCustomerId] = useState("");
    const [serviceMode, setServiceMode] = useState("workshop");
    const [jobCategory, setJobCategory] = useState("Repair");
    const [deviceType, setDeviceType] = useState("");
    const [brand, setBrand] = useState("");
    const [model, setModel] = useState("");
    const [serialNumber, setSerialNumber] = useState("");
    const [reportedIssue, setReportedIssue] = useState("");
    const [priority, setPriority] = useState("normal");
    const [technicianId, setTechnicianId] = useState("");
    const [estimatedCost, setEstimatedCost] = useState("0");
    const [advanceAmount, setAdvanceAmount] = useState("0");
    const [accessories, setAccessories] = useState("");
    const [serviceAddress, setServiceAddress] = useState("");
    const [latitude, setLatitude] = useState("");
    const [longitude, setLongitude] = useState("");
    const [scheduledVisit, setScheduledVisit] = useState("");
    const [expectedDelivery, setExpectedDelivery] = useState("");

    useEffect(() => {
        let mounted = true;
        Promise.all([fetchMobileCustomers(), fetchMobileTechnicians()])
            .then(([customerRows, technicianRows]) => {
                if (!mounted) return;
                setCustomers(customerRows);
                setTechnicians(technicianRows.filter(t => t.membership_active !== false && t.is_active !== false));
            })
            .catch(error => Alert.alert("Unable to load form options", error.message))
            .finally(() => mounted && setLoadingOptions(false));
        return () => { mounted = false; };
    }, []);

    const submit = async () => {
        if (!customerId || !jobCategory.trim() || !deviceType.trim() || !reportedIssue.trim()) {
            Alert.alert("Required information", "Select a customer and enter job category, device type and reported issue.");
            return;
        }
        if (serviceMode === "on_site" && (!serviceAddress.trim() || !scheduledVisit.trim())) {
            Alert.alert("Visit details required", "Enter the service address and scheduled visit date/time.");
            return;
        }
        if (Number(advanceAmount || 0) > Number(estimatedCost || 0)) {
            Alert.alert("Invalid amount", "Advance amount cannot exceed estimated cost.");
            return;
        }

        const payload = {
            customer_id: customerId,
            service_mode: serviceMode,
            service_address: serviceMode === "on_site" ? serviceAddress.trim() : null,
            service_latitude: serviceMode === "on_site" && latitude.trim() ? Number(latitude) : null,
            service_longitude: serviceMode === "on_site" && longitude.trim() ? Number(longitude) : null,
            scheduled_visit_at: serviceMode === "on_site" ? new Date(scheduledVisit).toISOString() : null,
            job_category: jobCategory.trim(),
            device_type: deviceType.trim(),
            brand: brand.trim(),
            model: model.trim(),
            serial_number: serialNumber.trim(),
            reported_issue: reportedIssue.trim(),
            priority,
            assigned_technician_id: technicianId || null,
            estimated_cost: Number(estimatedCost || 0),
            advance_amount: Number(advanceAmount || 0),
            expected_delivery_at: expectedDelivery.trim() ? new Date(expectedDelivery).toISOString() : null,
            accessories: accessories.split(",").map(x => x.trim()).filter(Boolean),
        };

        setSaving(true);
        try {
            const created = await createMobileServiceJob(payload);
            Alert.alert("Service job created", created.job_number ? `Job ${created.job_number} was created.` : "The service job was created successfully.");
            onCreated?.();
        } catch (error) {
            Alert.alert("Unable to create service job", error.message);
        } finally {
            setSaving(false);
        }
    };

    if (loadingOptions) {
        return <View style={s.loading}><ActivityIndicator color={C.primary} /><Text style={s.muted}>Loading customers and technicians…</Text></View>;
    }

    return (
        <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            <View style={s.headingRow}>
                <View style={{ flex: 1 }}>
                    <Text style={s.eyebrow}>NEW WORK ORDER</Text>
                    <Text style={s.title}>Create service job</Text>
                    <Text style={s.subtitle}>Capture the service details and assign the right technician.</Text>
                </View>
                <TouchableOpacity onPress={onCancel} style={s.close}><Text style={s.closeText}>✕</Text></TouchableOpacity>
            </View>

            <Text style={s.section}>Customer</Text>
            {customers.length ? (
                <View style={s.optionList}>
                    {customers.map(customer => (
                        <Choice
                            key={customer.id}
                            label={`${customer.customer_name || customer.name || "Customer"}${customer.phone ? ` · ${customer.phone}` : ""}`}
                            selected={customerId === customer.id}
                            onPress={() => setCustomerId(customer.id)}
                        />
                    ))}
                </View>
            ) : <Text style={s.empty}>No active customers found. Add a customer from the web app first.</Text>}

            <Text style={s.section}>Service mode</Text>
            <View style={s.choiceRow}>
                <Choice label="Workshop" selected={serviceMode === "workshop"} onPress={() => setServiceMode("workshop")} />
                <Choice label="On-site" selected={serviceMode === "on_site"} onPress={() => setServiceMode("on_site")} />
            </View>

            <Text style={s.section}>Device & issue</Text>
            <Field label="Job category *" value={jobCategory} onChangeText={setJobCategory} placeholder="Repair / Installation / Maintenance" />
            <Field label="Device type *" value={deviceType} onChangeText={setDeviceType} placeholder="Mobile / AC / Laptop / Refrigerator" />
            <View style={s.twoCol}>
                <View style={{ flex: 1 }}><Field label="Brand" value={brand} onChangeText={setBrand} /></View>
                <View style={{ flex: 1 }}><Field label="Model" value={model} onChangeText={setModel} /></View>
            </View>
            <Field label="Serial number" value={serialNumber} onChangeText={setSerialNumber} />
            <Field label="Reported issue *" value={reportedIssue} onChangeText={setReportedIssue} multiline placeholder="Describe the customer's reported problem…" />
            <Field label="Accessories (comma separated)" value={accessories} onChangeText={setAccessories} placeholder="Charger, remote, adapter…" />

            {serviceMode === "on_site" && (
                <>
                    <Text style={s.section}>On-site visit</Text>
                    <Field label="Service address *" value={serviceAddress} onChangeText={setServiceAddress} multiline />
                    <Field label="Scheduled visit (ISO/local date-time) *" value={scheduledVisit} onChangeText={setScheduledVisit} placeholder="2026-12-01T10:30" />
                    <View style={s.twoCol}>
                        <View style={{ flex: 1 }}><Field label="Latitude (optional)" value={latitude} onChangeText={setLatitude} keyboardType="decimal-pad" /></View>
                        <View style={{ flex: 1 }}><Field label="Longitude (optional)" value={longitude} onChangeText={setLongitude} keyboardType="decimal-pad" /></View>
                    </View>
                    <Text style={s.hint}>Coordinates are optional unless your backend's on-site validation requires them. Use decimal GPS coordinates.</Text>
                </>
            )}

            <Text style={s.section}>Assignment & estimate</Text>
            {technicians.length ? (
                <View style={s.optionList}>
                    <Choice label="Leave unassigned" selected={!technicianId} onPress={() => setTechnicianId("")} />
                    {technicians.map(person => (
                        <Choice key={person.id} label={person.full_name || person.name || person.email} selected={technicianId === person.id} onPress={() => setTechnicianId(person.id)} />
                    ))}
                </View>
            ) : <Text style={s.empty}>No active technicians available. You can create the job unassigned.</Text>}
            <Text style={s.label}>Priority</Text>
            <View style={s.choiceRow}>
                {["low", "normal", "high", "urgent"].map(value => <Choice key={value} label={value.toUpperCase()} selected={priority === value} onPress={() => setPriority(value)} />)}
            </View>
            <View style={s.twoCol}>
                <View style={{ flex: 1 }}><Field label="Estimated cost (₹)" value={estimatedCost} onChangeText={setEstimatedCost} keyboardType="decimal-pad" /></View>
                <View style={{ flex: 1 }}><Field label="Advance amount (₹)" value={advanceAmount} onChangeText={setAdvanceAmount} keyboardType="decimal-pad" /></View>
            </View>
            <Field label="Expected delivery (optional date-time)" value={expectedDelivery} onChangeText={setExpectedDelivery} placeholder="2026-12-03T18:00" />

            <Action label={saving ? "Creating…" : "Create service job"} onPress={submit} disabled={saving || !customers.length} />
            <Action label="Cancel" secondary onPress={onCancel} disabled={saving} />
            <View style={{ height: 24 }} />
        </ScrollView>
    );
}

export function TeamScreen() {
    const [technicians, setTechnicians] = useState([]);
    const [invitations, setInvitations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [skills, setSkills] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [team, invites] = await Promise.all([
                fetchMobileTechnicians(),
                fetchMobileTechnicianInvitations(),
            ]);
            setTechnicians(team);
            setInvitations(invites);
        } catch (error) {
            Alert.alert("Unable to load team", error.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const sendInvite = async () => {
        if (!fullName.trim() || !email.trim()) {
            Alert.alert("Required information", "Enter the technician's full name and email address.");
            return;
        }
        setSaving(true);
        try {
            await inviteMobileTechnician({
                full_name: fullName.trim(),
                email: email.trim(),
                phone: phone.trim() || null,
                skills: skills.split(",").map(x => x.trim()).filter(Boolean),
            });
            setFullName(""); setEmail(""); setPhone(""); setSkills("");
            Alert.alert("Invitation created", "The technician invitation has been created. If email is not configured, check the backend development log for the activation URL.");
            await load();
        } catch (error) {
            Alert.alert("Unable to invite technician", error.message);
        } finally {
            setSaving(false);
        }
    };

    const revoke = (invite) => {
        Alert.alert("Revoke invitation?", `Revoke the invitation for ${invite.email || invite.full_name}?`, [
            { text: "Keep", style: "cancel" },
            { text: "Revoke", style: "destructive", onPress: async () => {
                try {
                    await revokeMobileTechnicianInvitation(invite.id);
                    await load();
                } catch (error) {
                    Alert.alert("Unable to revoke", error.message);
                }
            }},
        ]);
    };

    if (loading) return <View style={s.loading}><ActivityIndicator color={C.primary} /><Text style={s.muted}>Loading team…</Text></View>;

    return (
        <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            <View style={s.headingRow}>
                <View style={{ flex: 1 }}>
                    <Text style={s.eyebrow}>PEOPLE & ACCESS</Text>
                    <Text style={s.title}>Technicians</Text>
                    <Text style={s.subtitle}>Invite technicians securely and manage your current team.</Text>
                </View>
                <View style={s.teamHeaderIcon}>
                    <Text style={s.teamHeaderIconText}>T</Text>
                </View>
            </View>

            <View style={s.panel}>
                <Text style={s.section}>Invite a technician</Text>
                <Field label="Full name *" value={fullName} onChangeText={setFullName} />
                <Field label="Email address *" value={email} onChangeText={setEmail} keyboardType="email-address" />
                <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
                <Field label="Skills (comma separated)" value={skills} onChangeText={setSkills} placeholder="Mobile repair, laptop repair, AC service" />
                <Action label={saving ? "Sending invitation…" : "Send invitation"} onPress={sendInvite} disabled={saving} />
            </View>

            <Text style={s.section}>Active team · {technicians.length}</Text>
            {technicians.map(person => (
                <View key={person.id} style={s.personCard}>
                    <View style={s.personAvatar}><Text style={s.personInitial}>{(person.full_name || "T").slice(0,1).toUpperCase()}</Text></View>
                    <View style={{ flex: 1 }}>
                        <Text style={s.personName}>{person.full_name || "Technician"}</Text>
                        <Text style={s.muted}>{person.email || person.phone || "No contact details"}</Text>
                        {!!(person.skills || []).length && <Text style={s.hint}>{person.skills.map(x => x.skill_name || x.name || x).join(" · ")}</Text>}
                    </View>
                    <Text style={s.activeTag}>{person.membership_active === false ? "INACTIVE" : "ACTIVE"}</Text>
                </View>
            ))}
            {!technicians.length && <Text style={s.empty}>No technicians have joined this business yet.</Text>}

            <Text style={s.section}>Pending invitations · {invitations.length}</Text>
            {invitations.map(invite => (
                <View key={invite.id} style={s.inviteCard}>
                    <View style={{ flex: 1 }}>
                        <Text style={s.personName}>{invite.full_name || invite.email}</Text>
                        <Text style={s.muted}>{invite.email} · {String(invite.status || "pending").toUpperCase()}</Text>
                    </View>
                    <TouchableOpacity onPress={() => revoke(invite)}><Text style={s.revoke}>Revoke</Text></TouchableOpacity>
                </View>
            ))}
            {!invitations.length && <Text style={s.empty}>No pending invitations.</Text>}
            <Action label="Refresh team" secondary onPress={load} />
            <View style={{ height: 24 }} />
        </ScrollView>
    );
}

const s = StyleSheet.create({
    screen: { flex: 1, backgroundColor: C.background },
    content: { padding: 18, paddingBottom: 30 },
    loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: C.background },
    headingRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 14 },
    eyebrow: { color: C.primary, fontSize: 9, fontWeight: "900", letterSpacing: 1.4, marginBottom: 6 },
    title: { color: C.dark, fontSize: 24, fontWeight: "900", letterSpacing: -0.5 },
    subtitle: { color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 14 },
    close: { width: 34, height: 34, borderRadius: 12, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
    closeText: { color: C.dark, fontWeight: "900" },
    section: { color: C.text, fontSize: 14, fontWeight: "900", marginTop: 17, marginBottom: 10 },
    label: { color: C.muted, fontSize: 11, fontWeight: "700", marginBottom: 6 },
    fieldWrap: { marginBottom: 11 },
    input: { minHeight: 46, borderRadius: 11, borderWidth: 1, borderColor: C.border, backgroundColor: "#FFFFFF", paddingHorizontal: 12, color: C.text, fontSize: 13 },
    multiline: { minHeight: 88, paddingTop: 12 },
    twoCol: { flexDirection: "row", gap: 10 },
    choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    optionList: { gap: 7 },
    choice: { borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 11, marginBottom: 2 },
    choiceActive: { borderColor: C.primary, backgroundColor: C.sage },
    choiceText: { color: C.muted, fontSize: 11, fontWeight: "700" },
    choiceTextActive: { color: C.primaryDark },
    action: { backgroundColor: C.primary, borderRadius: 12, padding: 14, alignItems: "center", marginTop: 10 },
    actionText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
    actionSecondary: { backgroundColor: C.soft, borderWidth: 1, borderColor: C.border },
    actionSecondaryText: { color: C.primaryDark },
    panel: { backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 14, marginTop: 8 },
    personCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, padding: 12, borderRadius: 14, marginBottom: 8 },
    personAvatar: { width: 38, height: 38, borderRadius: 13, backgroundColor: C.sage, alignItems: "center", justifyContent: "center" },
    personInitial: { color: C.primaryDark, fontWeight: "900", fontSize: 16 },
    personName: { color: C.text, fontSize: 13, fontWeight: "800" },
    muted: { color: C.muted, fontSize: 11, marginTop: 4 },
    hint: { color: C.primary, fontSize: 10, marginTop: 5 },
    activeTag: { color: C.primary, fontSize: 9, fontWeight: "900" },
    inviteCard: { flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 12, marginBottom: 8 },
    revoke: { color: C.danger, fontSize: 11, fontWeight: "800", padding: 7 },
    empty: { color: C.muted, fontSize: 12, padding: 12, backgroundColor: C.soft, borderRadius: 10 },

    screen: { flex: 1, backgroundColor: "#F3F6FC" },
    content: { paddingHorizontal: 17, paddingTop: 12, paddingBottom: 38 },
    loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "#F3F6FC" },
    headingRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 20, backgroundColor: "#14243A", borderRadius: 23, padding: 19, overflow: "hidden" },
    eyebrow: { color: "#BFCFFF", fontSize: 9, fontWeight: "900", letterSpacing: 1.5, marginBottom: 7 },
    title: { color: "#FFFFFF", fontSize: 23, fontWeight: "900", letterSpacing: -0.6 },
    subtitle: { color: "#DCE5FA", fontSize: 11, lineHeight: 17, marginTop: 6, marginBottom: 2 },
    close: { width: 35, height: 35, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" },
    closeText: { color: "#FFFFFF", fontWeight: "900" },
    section: { color: "#1C2B43", fontSize: 14, fontWeight: "900", marginTop: 19, marginBottom: 10, letterSpacing: -0.2 },
    label: { color: "#718099", fontSize: 10, fontWeight: "800", marginBottom: 7 },
    fieldWrap: { marginBottom: 12 },
    input: { minHeight: 49, borderRadius: 14, borderWidth: 1, borderColor: "#DDE5F2", backgroundColor: "#FFFFFF", paddingHorizontal: 14, color: "#1C2B43", fontSize: 12 },
    multiline: { minHeight: 96, paddingTop: 13 },
    twoCol: { flexDirection: "row", gap: 10 },
    choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    optionList: { gap: 8 },
    choice: { borderWidth: 1, borderColor: "#DDE5F2", backgroundColor: "#FFFFFF", borderRadius: 13, paddingHorizontal: 13, paddingVertical: 12, marginBottom: 1 },
    choiceActive: { borderColor: "#3867F0", backgroundColor: "#E8EEFF" },
    choiceText: { color: "#7D8AA1", fontSize: 11, fontWeight: "700" },
    choiceTextActive: { color: "#3867F0", fontWeight: "900" },
    action: { backgroundColor: "#3867F0", borderRadius: 15, padding: 16, alignItems: "center", marginTop: 13, shadowColor: "#14243A", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
    actionText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
    actionSecondary: { backgroundColor: "#E8EEFF", borderWidth: 1, borderColor: "#D8E2FF", shadowOpacity: 0, elevation: 0 },
    actionSecondaryText: { color: "#3867F0" },
    panel: { backgroundColor: "#FFFFFF", borderRadius: 20, borderWidth: 1, borderColor: "#DDE5F2", padding: 15, marginTop: 9 },
    personCard: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DDE5F2", padding: 14, borderRadius: 17, marginBottom: 9 },
    personAvatar: { width: 44, height: 44, borderRadius: 15, backgroundColor: "#E8EEFF", alignItems: "center", justifyContent: "center" },
    personInitial: { color: "#3867F0", fontWeight: "900", fontSize: 17 },
    personName: { color: "#1C2B43", fontSize: 12, fontWeight: "900" },
    muted: { color: "#7D8AA1", fontSize: 10, marginTop: 4 },
    hint: { color: "#5E8065", fontSize: 10, marginTop: 6, lineHeight: 15 },
    activeTag: { color: "#18A999", backgroundColor: "#E7F2E9", overflow: "hidden", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 5, fontSize: 8, fontWeight: "900" },
    inviteCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 15, borderWidth: 1, borderColor: "#DDE5F2", padding: 13, marginBottom: 8 },
    revoke: { color: "#C94D5A", backgroundColor: "#FFF0EE", overflow: "hidden", borderRadius: 9, fontSize: 10, fontWeight: "900", paddingHorizontal: 10, paddingVertical: 7 },
    empty: { color: "#7D8AA1", fontSize: 11, lineHeight: 17, padding: 14, backgroundColor: "#FFFFFF", borderRadius: 13, borderWidth: 1, borderColor: "#DDE5F2" },
    teamHeaderIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.13)", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center", marginLeft: 10 },
    teamHeaderIconText: { color: "#FFFFFF", fontSize: 21, fontWeight: "900" },
});