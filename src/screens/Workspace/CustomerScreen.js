import React, { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import theme from "../../theme";
import {
    fetchMobileCustomerDirectory,
    createMobileCustomer,
    fetchMobileCustomer,
    updateMobileCustomer,
    deactivateMobileCustomer,
} from "../../api/customerApi";

const C = theme.colors;
const EMPTY_FORM = {
    customer_name: "",
    phone: "",
    email: "",
    address: "",
    notes: "",
};

function CustomerField({ label, value, onChangeText, placeholder, multiline, keyboardType }) {
    return (
        <View style={styles.fieldWrap}>
            <Text style={styles.fieldLabel}>{label}</Text>
            <TextInput
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder || label}
                placeholderTextColor={C.muted}
                keyboardType={keyboardType || "default"}
                autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"}
                multiline={!!multiline}
                textAlignVertical={multiline ? "top" : "center"}
                style={[styles.input, multiline && styles.multiline]}
            />
        </View>
    );
}

function FilterChip({ label, value, selected, onPress }) {
    return (
        <TouchableOpacity onPress={onPress} style={[styles.filterChip, selected && styles.filterChipActive]}>
            <Text style={[styles.filterText, selected && styles.filterTextActive]}>{label}</Text>
        </TouchableOpacity>
    );
}

export default function CustomerScreen({ onCancel }) {
    const [customers, setCustomers] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, per_page: 10 });
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("active");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [mode, setMode] = useState("list");
    const [editingId, setEditingId] = useState(null);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);

    const loadCustomers = useCallback(async (page = 1, query = search, filter = status) => {
        setLoading(true);
        setError("");
        try {
            const result = await fetchMobileCustomerDirectory({
                search: query,
                page,
                perPage: 10,
                status: filter,
            });
            const data = result.data || {};
            setCustomers(Array.isArray(data.customers) ? data.customers : []);
            setPagination(data.pagination || { page, pages: 1, total: 0, per_page: 10 });
        } catch (err) {
            setError(err.message || "Unable to load customers.");
        } finally {
            setLoading(false);
        }
    }, [search, status]);

    useEffect(() => {
        const timer = setTimeout(() => loadCustomers(1, search, status), 350);
        return () => clearTimeout(timer);
    }, [search, status, loadCustomers]);

    const startCreate = () => {
        setEditingId(null);
        setSelectedCustomer(null);
        setForm(EMPTY_FORM);
        setError("");
        setMode("form");
    };

    const startEdit = (customer) => {
        setEditingId(customer.id);
        setSelectedCustomer(null);
        setForm({
            customer_name: customer.customer_name || "",
            phone: customer.phone || "",
            email: customer.email || "",
            address: customer.address || "",
            notes: customer.notes || "",
        });
        setError("");
        setMode("form");
    };

    const save = async () => {
        if (!form.customer_name.trim()) {
            setError("Customer name is required.");
            return;
        }
        setSaving(true);
        setError("");
        try {
            const payload = {
                customer_name: form.customer_name.trim(),
                phone: form.phone.trim(),
                email: form.email.trim(),
                address: form.address.trim(),
                notes: form.notes.trim(),
            };
            if (editingId) {
                await updateMobileCustomer(editingId, payload);
                setNotice("Customer updated successfully.");
            } else {
                await createMobileCustomer(payload);
                setNotice("Customer added successfully.");
            }
            setMode("list");
            setForm(EMPTY_FORM);
            setEditingId(null);
            await loadCustomers(1);
        } catch (err) {
            setError(err.message || "Unable to save customer.");
        } finally {
            setSaving(false);
        }
    };

    const showDetails = async (customer) => {
        setLoading(true);
        setError("");
        try {
            const result = await fetchMobileCustomer(customer.id);
            setSelectedCustomer(result.data || customer);
            setMode("details");
        } catch (err) {
            setError(err.message || "Unable to load customer details.");
        } finally {
            setLoading(false);
        }
    };

    const confirmDeactivate = (customer) => {
        Alert.alert(
            "Deactivate customer?",
            `Are you sure you want to deactivate ${customer.customer_name}?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Deactivate",
                    style: "destructive",
                    onPress: async () => {
                        setSaving(true);
                        try {
                            await deactivateMobileCustomer(customer.id);
                            setNotice("Customer deactivated successfully.");
                            setMode("list");
                            setSelectedCustomer(null);
                            await loadCustomers(1);
                        } catch (err) {
                            setError(err.message || "Unable to deactivate customer.");
                        } finally {
                            setSaving(false);
                        }
                    },
                },
            ]
        );
    };

    const changePage = (nextPage) => {
        if (nextPage < 1 || nextPage > (pagination.pages || 1)) return;
        loadCustomers(nextPage);
    };

    const updateField = (key, value) => setForm(current => ({ ...current, [key]: value }));

    return (
        <KeyboardAvoidingView
            style={styles.screen}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                <View style={styles.header}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.eyebrow}>BUSINESS MANAGEMENT / CRM</Text>
                        <Text style={styles.title}>
                            {mode === "form" ? (editingId ? "Edit customer" : "Add customer") :
                                mode === "details" ? "Customer details" : "Customers"}
                        </Text>
                        <Text style={styles.subtitle}>
                            {mode === "list" ? "Manage your business customer directory." :
                                mode === "form" ? "Enter the customer's contact information." :
                                    "Review customer information and account status."}
                        </Text>
                    </View>
                    {mode === "list" ? (
                        <TouchableOpacity style={styles.primaryButton} onPress={startCreate}>
                            <Text style={styles.primaryButtonText}>＋ Add</Text>
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity style={styles.backButton} onPress={() => { setMode("list"); setError(""); }}>
                            <Text style={styles.backButtonText}>Back</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {!!notice && mode === "list" && (
                    <TouchableOpacity onPress={() => setNotice("")} style={styles.notice}>
                        <Text style={styles.noticeText}>{notice}  ×</Text>
                    </TouchableOpacity>
                )}
                {!!error && (
                    <View style={styles.errorBox}>
                        <Text style={styles.errorText}>{error}</Text>
                    </View>
                )}

                {mode === "form" && (
                    <View style={styles.panel}>
                        <CustomerField label="Customer name *" value={form.customer_name}
                            onChangeText={v => updateField("customer_name", v)} placeholder="Enter customer name" />
                        <CustomerField label="Phone number" value={form.phone}
                            onChangeText={v => updateField("phone", v)} placeholder="Enter phone number" keyboardType="phone-pad" />
                        <CustomerField label="Email address" value={form.email}
                            onChangeText={v => updateField("email", v)} placeholder="Enter email address" keyboardType="email-address" />
                        <CustomerField label="Address" value={form.address}
                            onChangeText={v => updateField("address", v)} placeholder="Enter address" multiline />
                        <CustomerField label="Notes" value={form.notes}
                            onChangeText={v => updateField("notes", v)} placeholder="Additional notes" multiline />
                        <TouchableOpacity disabled={saving} onPress={save} style={[styles.primaryWide, saving && styles.disabled]}>
                            {saving ? <ActivityIndicator color="#FFFFFF" /> :
                                <Text style={styles.primaryButtonText}>{editingId ? "Save changes" : "Add customer"}</Text>}
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setMode("list")} style={styles.cancelButton}>
                            <Text style={styles.cancelText}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                )}

                {mode === "details" && selectedCustomer && (
                    <View style={styles.panel}>
                        <View style={styles.detailAvatar}>
                            <Text style={styles.detailAvatarText}>
                                {(selectedCustomer.customer_name || "C").trim().slice(0, 1).toUpperCase()}
                            </Text>
                        </View>
                        <Text style={styles.detailName}>{selectedCustomer.customer_name}</Text>
                        <Text style={styles.detailStatus}>{selectedCustomer.is_active ? "ACTIVE" : "INACTIVE"}</Text>
                        {[
                            ["Phone", selectedCustomer.phone],
                            ["Email", selectedCustomer.email],
                            ["Address", selectedCustomer.address],
                            ["Notes", selectedCustomer.notes],
                        ].map(([label, value]) => (
                            <View key={label} style={styles.detailRow}>
                                <Text style={styles.detailLabel}>{label}</Text>
                                <Text style={styles.detailValue}>{value || "—"}</Text>
                            </View>
                        ))}
                        <TouchableOpacity style={styles.primaryWide} onPress={() => startEdit(selectedCustomer)}>
                            <Text style={styles.primaryButtonText}>Edit customer</Text>
                        </TouchableOpacity>
                        {selectedCustomer.is_active !== false && (
                            <TouchableOpacity style={styles.deactivateButton} onPress={() => confirmDeactivate(selectedCustomer)}>
                                <Text style={styles.deactivateText}>Deactivate customer</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                )}

                {mode === "list" && (
                    <>
                        <View style={styles.statsRow}>
                            <View style={styles.statCard}>
                                <Text style={styles.statLabel}>Matching customers</Text>
                                <Text style={styles.statValue}>{pagination.total || 0}</Text>
                            </View>
                            <View style={styles.statCard}>
                                <Text style={styles.statLabel}>On this page</Text>
                                <Text style={styles.statValue}>{customers.length}</Text>
                            </View>
                        </View>

                        <View style={styles.panel}>
                            <Text style={styles.sectionTitle}>Customer directory</Text>
                            <TextInput
                                value={search}
                                onChangeText={setSearch}
                                placeholder="Search name, phone or email..."
                                placeholderTextColor={C.muted}
                                style={styles.searchInput}
                                returnKeyType="search"
                            />
                            <View style={styles.filters}>
                                <FilterChip label="Active" value="active" selected={status === "active"} onPress={() => setStatus("active")} />
                                <FilterChip label="Inactive" value="inactive" selected={status === "inactive"} onPress={() => setStatus("inactive")} />
                                <FilterChip label="All" value="all" selected={status === "all"} onPress={() => setStatus("all")} />
                            </View>

                            {loading ? (
                                <View style={styles.loading}><ActivityIndicator color={C.primary} /><Text style={styles.muted}>Loading customers...</Text></View>
                            ) : customers.length === 0 ? (
                                <View style={styles.empty}>
                                    <Text style={styles.emptyTitle}>No customers found</Text>
                                    <Text style={styles.muted}>Try another search or add a customer to your directory.</Text>
                                </View>
                            ) : customers.map(customer => (
                                <TouchableOpacity key={String(customer.id)} style={styles.customerCard} onPress={() => showDetails(customer)}>
                                    <View style={styles.customerAvatar}>
                                        <Text style={styles.customerAvatarText}>
                                            {(customer.customer_name || "C").trim().slice(0, 1).toUpperCase()}
                                        </Text>
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.customerName}>{customer.customer_name}</Text>
                                        <Text style={styles.customerMeta}>{customer.phone || customer.email || "No contact details"}</Text>
                                        <Text style={styles.customerMeta}>{customer.email && customer.phone ? customer.email : customer.address || ""}</Text>
                                    </View>
                                    <Text style={styles.chevron}>›</Text>
                                </TouchableOpacity>
                            ))}

                            <View style={styles.pagination}>
                                <TouchableOpacity disabled={(pagination.page || 1) <= 1} onPress={() => changePage((pagination.page || 1) - 1)} style={styles.pageButton}>
                                    <Text style={styles.pageText}>Previous</Text>
                                </TouchableOpacity>
                                <Text style={styles.pageLabel}>{pagination.page || 1} / {pagination.pages || 1}</Text>
                                <TouchableOpacity disabled={(pagination.page || 1) >= (pagination.pages || 1)} onPress={() => changePage((pagination.page || 1) + 1)} style={styles.pageButton}>
                                    <Text style={styles.pageText}>Next</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </>
                )}
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: C.background },
    content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 28 },
    header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 18 },
    eyebrow: { color: C.primary, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
    title: { color: C.dark, fontSize: 25, fontWeight: "800", marginTop: 5 },
    subtitle: { color: C.muted, fontSize: 12, marginTop: 4, lineHeight: 18 },
    primaryButton: { backgroundColor: C.primary, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
    primaryButtonText: { color: C.white, fontWeight: "800", textAlign: "center" },
    backButton: { backgroundColor: C.surfaceMuted, borderRadius: 12, paddingHorizontal: 15, paddingVertical: 11 },
    backButtonText: { color: C.dark, fontWeight: "700" },
    notice: { backgroundColor: C.successSoft, borderRadius: 10, padding: 12, marginBottom: 12 },
    noticeText: { color: C.success, fontWeight: "700" },
    errorBox: { backgroundColor: C.dangerSoft, borderRadius: 10, padding: 12, marginBottom: 12 },
    errorText: { color: C.danger, fontSize: 13 },
    statsRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
    statCard: { flex: 1, backgroundColor: C.surface, borderRadius: 15, padding: 14, borderWidth: 1, borderColor: C.border },
    statLabel: { color: C.muted, fontSize: 11, fontWeight: "600" },
    statValue: { color: C.dark, fontSize: 23, fontWeight: "800", marginTop: 5 },
    panel: { backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 15, marginBottom: 14 },
    sectionTitle: { color: C.dark, fontSize: 17, fontWeight: "800", marginBottom: 12 },
    searchInput: { borderWidth: 1, borderColor: C.border, backgroundColor: C.background, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 12, color: C.text, fontSize: 13 },
    filters: { flexDirection: "row", gap: 8, marginTop: 12, marginBottom: 8 },
    filterChip: { borderRadius: 20, paddingHorizontal: 13, paddingVertical: 8, backgroundColor: C.surfaceMuted },
    filterChipActive: { backgroundColor: C.sage },
    filterText: { color: C.muted, fontSize: 12, fontWeight: "700" },
    filterTextActive: { color: C.primaryDark },
    loading: { alignItems: "center", paddingVertical: 28, gap: 8 },
    muted: { color: C.muted, fontSize: 12, textAlign: "center", lineHeight: 18 },
    empty: { alignItems: "center", paddingVertical: 25, gap: 6 },
    emptyTitle: { color: C.dark, fontSize: 15, fontWeight: "800" },
    customerCard: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.border },
    customerAvatar: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.sage, alignItems: "center", justifyContent: "center" },
    customerAvatarText: { color: C.primaryDark, fontSize: 16, fontWeight: "800" },
    customerName: { color: C.dark, fontSize: 14, fontWeight: "800" },
    customerMeta: { color: C.muted, fontSize: 11, marginTop: 3 },
    chevron: { color: C.muted, fontSize: 25, paddingHorizontal: 3 },
    pagination: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 15 },
    pageButton: { backgroundColor: C.surfaceMuted, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
    pageText: { color: C.primaryDark, fontSize: 12, fontWeight: "700" },
    pageLabel: { color: C.muted, fontSize: 12, fontWeight: "700" },
    fieldWrap: { marginBottom: 13 },
    fieldLabel: { color: C.dark, fontSize: 12, fontWeight: "700", marginBottom: 7 },
    input: { borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: C.background, paddingHorizontal: 13, paddingVertical: 12, color: C.text, fontSize: 14 },
    multiline: { minHeight: 82, paddingTop: 12 },
    primaryWide: { backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, marginTop: 5 },
    disabled: { opacity: 0.6 },
    cancelButton: { paddingVertical: 13, marginTop: 4 },
    cancelText: { color: C.muted, textAlign: "center", fontWeight: "700" },
    detailAvatar: { width: 58, height: 58, borderRadius: 18, backgroundColor: C.sage, alignItems: "center", justifyContent: "center", alignSelf: "center", marginBottom: 10 },
    detailAvatarText: { color: C.primaryDark, fontSize: 23, fontWeight: "800" },
    detailName: { color: C.dark, fontSize: 20, fontWeight: "800", textAlign: "center" },
    detailStatus: { color: C.success, fontSize: 10, fontWeight: "800", letterSpacing: 1, textAlign: "center", marginTop: 5, marginBottom: 14 },
    detailRow: { paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.border },
    detailLabel: { color: C.muted, fontSize: 11, fontWeight: "700", marginBottom: 4 },
    detailValue: { color: C.text, fontSize: 13, lineHeight: 19 },
    deactivateButton: { borderWidth: 1, borderColor: C.danger, borderRadius: 12, paddingVertical: 13, marginTop: 10 },
    deactivateText: { color: C.danger, fontWeight: "800", textAlign: "center" },
});
