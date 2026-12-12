import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import StockRequestScreen from "./StockRequestScreen";
import theme from "../../theme";
import {
    fetchMobileInventoryDashboard,
    fetchMobileInventoryItems,
    fetchMobileInventoryCategories,
    createMobileInventoryCategory,
    fetchMobileInventorySuppliers,
    createMobileInventorySupplier,
    createMobileInventoryItem,
    addMobileStock,
    adjustMobileStock,
    fetchMobileInventoryTransactions,
    fetchMobileLowStockItems,
    fetchMobileInventoryAlerts,
} from "../../api/inventoryApi";

const C = theme.colors;
const EMPTY_ITEM = {
    part_name: "", sku: "", description: "", brand: "", model_compatibility: "",
    unit: "piece", category_id: "", supplier_id: "", purchase_price: "0",
    selling_price: "0", initial_quantity: "0", minimum_stock_level: "0",
};
const EMPTY_STOCK = { quantity: "", unit_cost: "", direction: "in", notes: "" };
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const qty = (value) => Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

function Field({ label, value, onChangeText, placeholder, keyboardType, multiline }) {
    return (
        <View style={s.fieldWrap}>
            <Text style={s.fieldLabel}>{label}</Text>
            <TextInput
                value={String(value ?? "")}
                onChangeText={onChangeText}
                placeholder={placeholder || label}
                placeholderTextColor="#98A1B2"
                keyboardType={keyboardType || "default"}
                multiline={!!multiline}
                textAlignVertical={multiline ? "top" : "center"}
                autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"}
                style={[s.input, multiline && s.multiline]}
            />
        </View>
    );
}

function StatCard({ label, value, icon, tint }) {
    return (
        <View style={s.statCard}>
            <View style={[s.statIcon, { backgroundColor: `${tint}18` }]}>
                <Ionicons name={icon} size={17} color={tint} />
            </View>
            <Text style={s.statValue} numberOfLines={1}>{value}</Text>
            <Text style={s.statLabel}>{label}</Text>
        </View>
    );
}

function ActionButton({ title, icon, onPress, secondary }) {
    return (
        <TouchableOpacity onPress={onPress} style={[s.actionButton, secondary && s.actionSecondary]} activeOpacity={0.82}>
            <Ionicons name={icon} size={15} color={secondary ? C.primary : "#FFFFFF"} />
            <Text style={[s.actionText, secondary && s.actionTextSecondary]}>{title}</Text>
        </TouchableOpacity>
    );
}

export default function InventoryScreen() {
    const [tab, setTab] = useState("items");
    const [dashboard, setDashboard] = useState({});
    const [items, setItems] = useState([]);
    const [categories, setCategories] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [lowStockItems, setLowStockItems] = useState([]);
    const [alerts, setAlerts] = useState([]);
    const [search, setSearch] = useState("");
    const [lowOnly, setLowOnly] = useState(false);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [modal, setModal] = useState("");
    const [selectedItem, setSelectedItem] = useState(null);
    const [itemForm, setItemForm] = useState(EMPTY_ITEM);
    const [stockForm, setStockForm] = useState(EMPTY_STOCK);
    const [categoryName, setCategoryName] = useState("");
    const [categoryDescription, setCategoryDescription] = useState("");
    const [supplierForm, setSupplierForm] = useState({ supplier_name: "", contact_person: "", phone: "", email: "", address: "", tax_id: "", notes: "" });

    const loadAll = useCallback(async () => {
        setError("");
        const [dash, itemRows, categoryRows, supplierRows, txResult, lowResult, alertResult] = await Promise.all([
            fetchMobileInventoryDashboard(),
            fetchMobileInventoryItems({ search, lowStock: lowOnly }),
            fetchMobileInventoryCategories(),
            fetchMobileInventorySuppliers(),
            fetchMobileInventoryTransactions({ page: 1, perPage: 15 }),
            fetchMobileLowStockItems(),
            fetchMobileInventoryAlerts(),
        ]);
        setDashboard(dash.summary || {});
        setItems(itemRows);
        setCategories(categoryRows);
        setSuppliers(supplierRows);
        setTransactions(Array.isArray(txResult) ? txResult : (txResult.items || []));
        setLowStockItems(Array.isArray(lowResult) ? lowResult : (lowResult.items || []));
        setAlerts(Array.isArray(alertResult.alerts) ? alertResult.alerts : []);
    }, [search, lowOnly]);

    useEffect(() => {
        let mounted = true;
        setLoading(true);
        loadAll().catch((err) => { if (mounted) setError(err.message || "Unable to load inventory."); })
            .finally(() => { if (mounted) setLoading(false); });
        return () => { mounted = false; };
    }, [loadAll]);

    const refresh = async () => {
        setRefreshing(true);
        try { await loadAll(); }
        catch (err) { setError(err.message || "Unable to refresh inventory."); }
        finally { setRefreshing(false); }
    };

    const setItemField = (key, value) => setItemForm((old) => ({ ...old, [key]: value }));
    const setStockField = (key, value) => setStockForm((old) => ({ ...old, [key]: value }));

    const openStock = (item, mode) => {
        setSelectedItem(item);
        setStockForm({ ...EMPTY_STOCK, unit_cost: String(item.purchase_price || "0") });
        setModal(mode);
    };

    const saveItem = async () => {
        if (!itemForm.part_name.trim()) return setError("Part name is required.");
        const numericFields = ["purchase_price", "selling_price", "initial_quantity", "minimum_stock_level"];
        if (numericFields.some((key) => itemForm[key] === "" || !Number.isFinite(Number(itemForm[key])) || Number(itemForm[key]) < 0)) {
            return setError("Enter valid non-negative values for prices and quantities.");
        }
        setSaving(true); setError("");
        try {
            await createMobileInventoryItem({
                ...itemForm,
                category_id: itemForm.category_id || null,
                supplier_id: itemForm.supplier_id || null,
                purchase_price: Number(itemForm.purchase_price),
                selling_price: Number(itemForm.selling_price),
                initial_quantity: Number(itemForm.initial_quantity),
                minimum_stock_level: Number(itemForm.minimum_stock_level),
            });
            setModal(""); setItemForm(EMPTY_ITEM); await loadAll();
            Alert.alert("Inventory updated", "The item was added successfully.");
        } catch (err) { setError(err.message || "Unable to create item."); }
        finally { setSaving(false); }
    };

    const saveStock = async () => {
        if (!selectedItem) return;
        const amount = Number(stockForm.quantity);
        if (!Number.isFinite(amount) || amount <= 0) return setError("Enter a quantity greater than zero.");
        if (modal === "stockIn" && (!Number.isFinite(Number(stockForm.unit_cost)) || Number(stockForm.unit_cost) < 0)) return setError("Enter a valid unit cost.");
        setSaving(true); setError("");
        try {
            if (modal === "stockIn") {
                await addMobileStock(selectedItem.id, {
                    quantity: amount,
                    unit_cost: Number(stockForm.unit_cost),
                    notes: stockForm.notes.trim(),
                });
            } else {
                await adjustMobileStock(selectedItem.id, {
                    quantity_change: amount,
                    direction: stockForm.direction,
                    notes: stockForm.notes.trim(),
                });
            }
            setModal(""); setSelectedItem(null); await loadAll();
            Alert.alert("Stock updated", "The inventory transaction was recorded.");
        } catch (err) { setError(err.message || "Unable to update stock."); }
        finally { setSaving(false); }
    };

    const saveCategory = async () => {
        if (!categoryName.trim()) return setError("Category name is required.");
        setSaving(true); setError("");
        try {
            await createMobileInventoryCategory({ name: categoryName.trim(), description: categoryDescription.trim() });
            setCategoryName(""); setCategoryDescription(""); setModal(""); await loadAll();
            Alert.alert("Category created", "Your inventory category was saved.");
        } catch (err) { setError(err.message || "Unable to create category."); }
        finally { setSaving(false); }
    };

    const saveSupplier = async () => {
        if (!supplierForm.supplier_name.trim()) return setError("Supplier name is required.");
        setSaving(true); setError("");
        try {
            await createMobileInventorySupplier(supplierForm);
            setSupplierForm({ supplier_name: "", contact_person: "", phone: "", email: "", address: "", tax_id: "", notes: "" });
            setModal(""); await loadAll();
            Alert.alert("Supplier created", "Your supplier was saved.");
        } catch (err) { setError(err.message || "Unable to create supplier."); }
        finally { setSaving(false); }
    };

    const summary = useMemo(() => ({
        total: dashboard.total_items || 0,
        units: dashboard.total_quantity || 0,
        low: dashboard.low_stock_count || 0,
        out: dashboard.out_of_stock_count || 0,
        value: dashboard.total_stock_value || 0,
    }), [dashboard]);

    const renderItem = (item) => {
        const stock = Number(item.quantity_on_hand || 0);
        const min = Number(item.minimum_stock_level || 0);
        const status = stock <= 0 ? "Out of stock" : (stock <= min ? "Low stock" : "In stock");
        const statusColor = stock <= 0 ? C.danger : (stock <= min ? C.warning : C.success);
        return (
            <View key={item.id} style={s.itemCard}>
                <View style={s.itemTop}>
                    <View style={s.itemIdentity}>
                        <View style={s.itemIcon}><Ionicons name="hardware-chip-outline" size={19} color={C.primary} /></View>
                        <View style={{ flex: 1 }}>
                            <Text style={s.itemName}>{item.part_name}</Text>
                            <Text style={s.itemMeta}>{item.sku || "No SKU"} {item.brand ? `· ${item.brand}` : ""}</Text>
                        </View>
                    </View>
                    <View style={[s.statusPill, { backgroundColor: `${statusColor}18` }]}><Text style={[s.statusText, { color: statusColor }]}>{status}</Text></View>
                </View>
                <View style={s.itemDetails}>
                    <View><Text style={s.detailLabel}>AVAILABLE</Text><Text style={s.detailValue}>{qty(stock)} {item.unit || "piece"}</Text></View>
                    <View><Text style={s.detailLabel}>MINIMUM</Text><Text style={s.detailValue}>{qty(min)}</Text></View>
                    <View><Text style={s.detailLabel}>PURCHASE</Text><Text style={s.detailValue}>{money(item.purchase_price)}</Text></View>
                </View>
                <Text style={s.itemCategory}>{item.category_name || "Uncategorized"}{item.supplier_name ? ` · ${item.supplier_name}` : ""}</Text>
                <View style={s.itemActions}>
                    <ActionButton title="Stock in" icon="add-circle-outline" onPress={() => openStock(item, "stockIn")} />
                    <ActionButton title="Adjust" icon="options-outline" secondary onPress={() => openStock(item, "adjust")} />
                </View>
            </View>
        );
    };

    const renderModal = () => (
        <Modal visible={!!modal} animationType="slide" transparent onRequestClose={() => !saving && setModal("")}>
            <KeyboardAvoidingView style={s.modalBackdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
                <View style={s.modalCard}>
                    <View style={s.modalHeader}>
                        <View style={{ flex: 1 }}>
                            <Text style={s.modalEyebrow}>INVENTORY MANAGEMENT</Text>
                            <Text style={s.modalTitle}>{modal === "item" ? "Add inventory item" : modal === "stockIn" ? "Receive stock" : modal === "adjust" ? "Adjust stock" : modal === "category" ? "New category" : "New supplier"}</Text>
                        </View>
                        <TouchableOpacity onPress={() => setModal("")} disabled={saving} style={s.closeButton}><Ionicons name="close" size={21} color={C.dark} /></TouchableOpacity>
                    </View>
                    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 18 }}>
                        {modal === "item" && <>
                            <Field label="Part name *" value={itemForm.part_name} onChangeText={(v) => setItemField("part_name", v)} />
                            <Field label="SKU" value={itemForm.sku} onChangeText={(v) => setItemField("sku", v)} />
                            <Field label="Brand" value={itemForm.brand} onChangeText={(v) => setItemField("brand", v)} />
                            <Field label="Model compatibility" value={itemForm.model_compatibility} onChangeText={(v) => setItemField("model_compatibility", v)} />
                            <Field label="Description" value={itemForm.description} onChangeText={(v) => setItemField("description", v)} multiline />
                            <Field label="Unit (piece, box, kg...)" value={itemForm.unit} onChangeText={(v) => setItemField("unit", v)} />
                            <Text style={s.fieldLabel}>CATEGORY</Text>
                            <View style={s.choiceWrap}><TouchableOpacity onPress={() => setItemField("category_id", "")} style={[s.choice, !itemForm.category_id && s.choiceActive]}><Text style={[s.choiceText, !itemForm.category_id && s.choiceTextActive]}>None</Text></TouchableOpacity>{categories.map((cat) => <TouchableOpacity key={cat.id} onPress={() => setItemField("category_id", cat.id)} style={[s.choice, itemForm.category_id === cat.id && s.choiceActive]}><Text style={[s.choiceText, itemForm.category_id === cat.id && s.choiceTextActive]}>{cat.name}</Text></TouchableOpacity>)}</View>
                            <Text style={s.fieldLabel}>SUPPLIER</Text>
                            <View style={s.choiceWrap}><TouchableOpacity onPress={() => setItemField("supplier_id", "")} style={[s.choice, !itemForm.supplier_id && s.choiceActive]}><Text style={[s.choiceText, !itemForm.supplier_id && s.choiceTextActive]}>None</Text></TouchableOpacity>{suppliers.map((sup) => <TouchableOpacity key={sup.id} onPress={() => setItemField("supplier_id", sup.id)} style={[s.choice, itemForm.supplier_id === sup.id && s.choiceActive]}><Text style={[s.choiceText, itemForm.supplier_id === sup.id && s.choiceTextActive]}>{sup.supplier_name}</Text></TouchableOpacity>)}</View>
                            <View style={s.twoCol}><View style={{ flex: 1 }}><Field label="Purchase price" keyboardType="decimal-pad" value={itemForm.purchase_price} onChangeText={(v) => setItemField("purchase_price", v)} /></View><View style={{ flex: 1 }}><Field label="Selling price" keyboardType="decimal-pad" value={itemForm.selling_price} onChangeText={(v) => setItemField("selling_price", v)} /></View></View>
                            <View style={s.twoCol}><View style={{ flex: 1 }}><Field label="Opening quantity" keyboardType="decimal-pad" value={itemForm.initial_quantity} onChangeText={(v) => setItemField("initial_quantity", v)} /></View><View style={{ flex: 1 }}><Field label="Minimum stock" keyboardType="decimal-pad" value={itemForm.minimum_stock_level} onChangeText={(v) => setItemField("minimum_stock_level", v)} /></View></View>
                        </>}
                        {(modal === "stockIn" || modal === "adjust") && <>
                            <View style={s.selectedItemBox}><Text style={s.selectedItemName}>{selectedItem?.part_name}</Text><Text style={s.selectedItemMeta}>Current stock: {qty(selectedItem?.quantity_on_hand)} {selectedItem?.unit}</Text></View>
                            {modal === "adjust" && <><Text style={s.fieldLabel}>ADJUSTMENT DIRECTION</Text><View style={s.choiceWrap}><TouchableOpacity onPress={() => setStockField("direction", "in")} style={[s.choice, stockForm.direction === "in" && s.choiceActive]}><Text style={[s.choiceText, stockForm.direction === "in" && s.choiceTextActive]}>Add stock</Text></TouchableOpacity><TouchableOpacity onPress={() => setStockField("direction", "out")} style={[s.choice, stockForm.direction === "out" && s.choiceActive]}><Text style={[s.choiceText, stockForm.direction === "out" && s.choiceTextActive]}>Remove stock</Text></TouchableOpacity></View></>}
                            <Field label="Quantity *" keyboardType="decimal-pad" value={stockForm.quantity} onChangeText={(v) => setStockField("quantity", v)} />
                            {modal === "stockIn" && <Field label="Unit cost *" keyboardType="decimal-pad" value={stockForm.unit_cost} onChangeText={(v) => setStockField("unit_cost", v)} />}
                            <Field label="Notes" value={stockForm.notes} onChangeText={(v) => setStockField("notes", v)} multiline />
                        </>}
                        {modal === "category" && <><Field label="Category name *" value={categoryName} onChangeText={setCategoryName} /><Field label="Description" value={categoryDescription} onChangeText={setCategoryDescription} multiline /></>}
                        {modal === "supplier" && <><Field label="Supplier name *" value={supplierForm.supplier_name} onChangeText={(v) => setSupplierForm((p) => ({ ...p, supplier_name: v }))} /><Field label="Contact person" value={supplierForm.contact_person} onChangeText={(v) => setSupplierForm((p) => ({ ...p, contact_person: v }))} /><Field label="Phone" keyboardType="phone-pad" value={supplierForm.phone} onChangeText={(v) => setSupplierForm((p) => ({ ...p, phone: v }))} /><Field label="Email" keyboardType="email-address" value={supplierForm.email} onChangeText={(v) => setSupplierForm((p) => ({ ...p, email: v }))} /><Field label="Address" value={supplierForm.address} onChangeText={(v) => setSupplierForm((p) => ({ ...p, address: v }))} multiline /><Field label="Tax ID" value={supplierForm.tax_id} onChangeText={(v) => setSupplierForm((p) => ({ ...p, tax_id: v }))} /></>}
                        {!!error && <Text style={s.formError}>{error}</Text>}
                        <TouchableOpacity style={[s.saveButton, saving && { opacity: 0.65 }]} disabled={saving} onPress={modal === "item" ? saveItem : (modal === "stockIn" || modal === "adjust") ? saveStock : modal === "category" ? saveCategory : saveSupplier}>
                            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.saveButtonText}>{modal === "item" ? "Save item" : modal === "stockIn" || modal === "adjust" ? "Save transaction" : "Save"}</Text>}
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );

    if (tab === "requests") return <StockRequestScreen role="manager" onBack={() => setTab("items")} />;

    if (loading) return <View style={s.center}><ActivityIndicator size="large" color={C.primary} /><Text style={s.loadingText}>Loading inventory...</Text></View>;

    return (
        <View style={s.screen}>
            <ScrollView
                contentContainerStyle={s.content}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.primary} />}
                keyboardShouldPersistTaps="handled"
            >
                <View style={s.pageHeader}>
                    <View style={{ flex: 1 }}><Text style={s.eyebrow}>BUSINESS MANAGEMENT / OPERATIONS</Text><Text style={s.title}>Inventory</Text><Text style={s.subtitle}>Monitor parts, stock levels and inventory value.</Text></View>
                    <TouchableOpacity style={s.addButton} onPress={() => { setError(""); setItemForm(EMPTY_ITEM); setModal("item"); }}><Ionicons name="add" size={20} color="#FFFFFF" /><Text style={s.addButtonText}>Add item</Text></TouchableOpacity>
                </View>
                {!!error && !modal && <View style={s.errorBanner}><Text style={s.errorText}>{error}</Text><TouchableOpacity onPress={() => setError("")}><Ionicons name="close" size={18} color={C.danger} /></TouchableOpacity></View>}
                <View style={s.statsGrid}>
                    <StatCard label="Active items" value={summary.total} icon="cube-outline" tint="#3867F0" />
                    <StatCard label="Units in stock" value={qty(summary.units)} icon="layers-outline" tint="#18A999" />
                    <StatCard label="Low stock" value={summary.low} icon="alert-circle-outline" tint="#C28A35" />
                    <StatCard label="Out of stock" value={summary.out} icon="close-circle-outline" tint="#C94D5A" />
                </View>
                <View style={s.valueCard}><View><Text style={s.valueEyebrow}>INVENTORY VALUE · PURCHASE PRICE</Text><Text style={s.valueAmount}>{money(summary.value)}</Text></View><View style={s.valueIcon}><Ionicons name="wallet-outline" size={23} color="#FFFFFF" /></View></View>

<ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    contentContainerStyle={s.tabs}
>
    {[
        ["items", "Items"],
        ["requests", "Requests"],
        ["alerts", "Low stock"],
        ["activity", "Activity"],
        ["setup", "Setup"]
    ].map(([key, label]) => (
        <TouchableOpacity
            key={key}
            onPress={() => setTab(key)}
            style={[
                s.tab,
                tab === key && s.tabActive
            ]}
        >
            <Text
                style={[
                    s.tabText,
                    tab === key && s.tabTextActive
                ]}
            >
                {label}
            </Text>

            {key === "alerts" && alerts.length > 0 && (
                <View style={s.tabBadge}>
                    <Text style={s.tabBadgeText}>
                        {alerts.length}
                    </Text>
                </View>
            )}
        </TouchableOpacity>
    ))}
</ScrollView>

                {tab === "items" && <>
                    <View style={s.searchBox}><Ionicons name="search" size={18} color={C.muted} /><TextInput value={search} onChangeText={setSearch} placeholder="Search part, SKU or brand" placeholderTextColor={C.muted} style={s.searchInput} /></View>
                    <TouchableOpacity onPress={() => setLowOnly((v) => !v)} style={[s.filterToggle, lowOnly && s.filterToggleActive]}><Ionicons name="funnel-outline" size={15} color={lowOnly ? C.primary : C.muted} /><Text style={[s.filterToggleText, lowOnly && { color: C.primary }]}>Show low-stock items only</Text><View style={[s.toggleTrack, lowOnly && s.toggleTrackActive]}><View style={[s.toggleThumb, lowOnly && s.toggleThumbActive]} /></View></TouchableOpacity>
                    {items.length ? items.map(renderItem) : <View style={s.emptyCard}><Ionicons name="cube-outline" size={30} color={C.muted} /><Text style={s.emptyTitle}>No inventory items found</Text><Text style={s.emptyText}>Add your first spare part or change the search filter.</Text></View>}
                </>}
                {tab === "alerts" && <>
                    <Text style={s.sectionTitle}>Stock requiring attention</Text>
                    {lowStockItems.length ? lowStockItems.map((item) => <View key={item.id} style={s.alertCard}><View style={{ flex: 1 }}><Text style={s.itemName}>{item.part_name}</Text><Text style={s.itemMeta}>{item.sku || "No SKU"} · Minimum {qty(item.minimum_stock_level)}</Text><Text style={[s.alertStatus, { color: item.stock_status === "out_of_stock" ? C.danger : C.warning }]}>{item.stock_status === "out_of_stock" ? "OUT OF STOCK" : `LOW STOCK · Short by ${qty(item.shortage_quantity)}`}</Text></View><Text style={s.alertQuantity}>{qty(item.quantity_on_hand)}<Text style={s.itemMeta}> {item.unit}</Text></Text></View>) : <View style={s.emptyCard}><Ionicons name="checkmark-circle-outline" size={30} color={C.success} /><Text style={s.emptyTitle}>Stock levels look good</Text><Text style={s.emptyText}>No low-stock alerts are currently reported.</Text></View>}
                </>}
                {tab === "activity" && <>
                    <Text style={s.sectionTitle}>Recent inventory transactions</Text>
                    {transactions.length ? transactions.map((tx) => <View key={tx.id} style={s.transactionCard}><View style={s.transactionIcon}><Ionicons name={tx.transaction_type === "stock_in" ? "arrow-down-circle-outline" : "swap-horizontal-outline"} size={19} color={tx.transaction_type === "stock_in" ? C.success : C.primary} /></View><View style={{ flex: 1 }}><Text style={s.itemName}>{tx.item_name || "Inventory item"}</Text><Text style={s.itemMeta}>{String(tx.transaction_type || "transaction").replaceAll("_", " ")} · {tx.created_at ? new Date(tx.created_at).toLocaleDateString("en-IN") : "Date unavailable"}</Text></View><Text style={[s.transactionQty, { color: Number(tx.quantity_change) < 0 ? C.danger : C.success }]}>{Number(tx.quantity_change) > 0 ? "+" : ""}{qty(tx.quantity_change)}</Text></View>) : <View style={s.emptyCard}><Text style={s.emptyTitle}>No transactions yet</Text></View>}
                </>}
                {tab === "setup" && <>
                    <Text style={s.sectionTitle}>Inventory configuration</Text>
                    <View style={s.setupCard}><View style={{ flex: 1 }}><Text style={s.setupTitle}>Categories</Text><Text style={s.itemMeta}>{categories.length} categories configured</Text></View><TouchableOpacity style={s.smallAdd} onPress={() => { setError(""); setModal("category"); }}><Ionicons name="add" size={17} color={C.primary} /><Text style={s.smallAddText}>Add</Text></TouchableOpacity></View>
                    {categories.map((cat) => <View key={cat.id} style={s.simpleRow}><Ionicons name="pricetag-outline" size={16} color={C.primary} /><Text style={s.simpleRowText}>{cat.name}</Text></View>)}
                    <View style={[s.setupCard, { marginTop: 18 }]}><View style={{ flex: 1 }}><Text style={s.setupTitle}>Suppliers</Text><Text style={s.itemMeta}>{suppliers.length} suppliers configured</Text></View><TouchableOpacity style={s.smallAdd} onPress={() => { setError(""); setModal("supplier"); }}><Ionicons name="add" size={17} color={C.primary} /><Text style={s.smallAddText}>Add</Text></TouchableOpacity></View>
                    {suppliers.map((sup) => <View key={sup.id} style={s.simpleRow}><Ionicons name="business-outline" size={16} color={C.primary} /><View style={{ flex: 1 }}><Text style={s.simpleRowText}>{sup.supplier_name}</Text>{!!sup.phone && <Text style={s.itemMeta}>{sup.phone}</Text>}</View></View>)}
                </>}
            </ScrollView>
            {renderModal()}
        </View>
    );
}

const s = StyleSheet.create({
    screen: { flex: 1, backgroundColor: C.background }, content: { padding: 17, paddingBottom: 30 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.background, gap: 10 }, loadingText: { color: C.muted, fontSize: 13 },
    pageHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 17 }, eyebrow: { color: C.muted, fontSize: 9, fontWeight: "900", letterSpacing: 1.1 }, title: { color: C.dark, fontSize: 25, fontWeight: "900", marginTop: 4 }, subtitle: { color: C.muted, fontSize: 11, marginTop: 4, lineHeight: 16 },
    addButton: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.primary, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 10 }, addButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
    statsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 9 }, statCard: { width: "48.5%", backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 15, padding: 13, minHeight: 105 }, statIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center", marginBottom: 9 }, statValue: { color: C.dark, fontSize: 21, fontWeight: "900" }, statLabel: { color: C.muted, fontSize: 10, marginTop: 3, fontWeight: "700" },
    valueCard: { marginTop: 12, marginBottom: 17, padding: 17, borderRadius: 17, backgroundColor: C.dark, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, valueEyebrow: { color: "#C7D5F4", fontSize: 8, fontWeight: "900", letterSpacing: 1 }, valueAmount: { color: "#FFFFFF", fontSize: 25, fontWeight: "900", marginTop: 6 }, valueIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: "rgba(255,255,255,.13)", alignItems: "center", justifyContent: "center" },
    tabs: { gap: 8, paddingBottom: 13 }, tab: { paddingHorizontal: 15, paddingVertical: 10, borderRadius: 11, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, flexDirection: "row", alignItems: "center", gap: 6 }, tabActive: { backgroundColor: C.primary, borderColor: C.primary }, tabText: { color: C.muted, fontSize: 11, fontWeight: "800" }, tabTextActive: { color: "#FFFFFF" }, tabBadge: { backgroundColor: "#FFFFFF", borderRadius: 9, minWidth: 17, alignItems: "center" }, tabBadgeText: { color: C.danger, fontSize: 9, fontWeight: "900" },
    searchBox: { flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 12, marginBottom: 9 }, searchInput: { flex: 1, minHeight: 43, color: C.text, fontSize: 12 }, filterToggle: { flexDirection: "row", alignItems: "center", gap: 8, padding: 11, borderRadius: 11, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, marginBottom: 11 }, filterToggleActive: { borderColor: C.primary, backgroundColor: "#F0F4FF" }, filterToggleText: { flex: 1, color: C.muted, fontSize: 10, fontWeight: "700" }, toggleTrack: { width: 32, height: 18, borderRadius: 10, backgroundColor: "#D8DFEA", justifyContent: "center", padding: 2 }, toggleTrackActive: { backgroundColor: C.primary }, toggleThumb: { width: 14, height: 14, borderRadius: 7, backgroundColor: "#FFFFFF" }, toggleThumbActive: { alignSelf: "flex-end" },
    itemCard: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 14, marginBottom: 10 }, itemTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }, itemIdentity: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }, itemIcon: { width: 37, height: 37, borderRadius: 11, backgroundColor: C.infoSoft, alignItems: "center", justifyContent: "center" }, itemName: { color: C.dark, fontSize: 13, fontWeight: "900" }, itemMeta: { color: C.muted, fontSize: 10, marginTop: 4 }, statusPill: { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 5 }, statusText: { fontSize: 8, fontWeight: "900" }, itemDetails: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 12, marginTop: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#EDF0F6" }, detailLabel: { color: C.muted, fontSize: 8, fontWeight: "900", letterSpacing: .5 }, detailValue: { color: C.dark, fontSize: 12, fontWeight: "900", marginTop: 5 }, itemCategory: { color: C.muted, fontSize: 9, marginTop: 9 }, itemActions: { flexDirection: "row", gap: 8, marginTop: 12 }, actionButton: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: C.primary, borderRadius: 10, paddingVertical: 10 }, actionSecondary: { backgroundColor: C.infoSoft, borderWidth: 1, borderColor: "#D9E4FF" }, actionText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900" }, actionTextSecondary: { color: C.primary },
    sectionTitle: { color: C.dark, fontSize: 16, fontWeight: "900", marginBottom: 12, marginTop: 3 }, alertCard: { flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 14, marginBottom: 9 }, alertStatus: { fontSize: 8, fontWeight: "900", marginTop: 7 }, alertQuantity: { color: C.dark, fontSize: 18, fontWeight: "900" }, transactionCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 13, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 13, marginBottom: 8 }, transactionIcon: { width: 35, height: 35, borderRadius: 10, backgroundColor: C.surfaceMuted, alignItems: "center", justifyContent: "center" }, transactionQty: { fontSize: 14, fontWeight: "900" },
    setupCard: { flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 14, marginBottom: 8 }, setupTitle: { color: C.dark, fontSize: 13, fontWeight: "900" }, smallAdd: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: C.infoSoft, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9 }, smallAddText: { color: C.primary, fontSize: 10, fontWeight: "900" }, simpleRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.surface, padding: 12, borderBottomWidth: 1, borderBottomColor: C.border }, simpleRowText: { color: C.dark, fontSize: 11, fontWeight: "800" },
    emptyCard: { alignItems: "center", padding: 28, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 15, marginTop: 5 }, emptyTitle: { color: C.dark, fontSize: 13, fontWeight: "900", marginTop: 9 }, emptyText: { color: C.muted, fontSize: 10, textAlign: "center", marginTop: 5, lineHeight: 15 }, errorBanner: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 11, borderRadius: 10, backgroundColor: C.dangerSoft, marginBottom: 10 }, errorText: { color: C.danger, fontSize: 10, flex: 1 },
    modalBackdrop: { flex: 1, backgroundColor: "rgba(15,24,42,.45)", justifyContent: "flex-end" }, modalCard: { maxHeight: "92%", backgroundColor: C.background, borderTopLeftRadius: 23, borderTopRightRadius: 23, padding: 18 }, modalHeader: { flexDirection: "row", alignItems: "center", marginBottom: 14 }, modalEyebrow: { color: C.primary, fontSize: 8, fontWeight: "900", letterSpacing: 1 }, modalTitle: { color: C.dark, fontSize: 20, fontWeight: "900", marginTop: 4 }, closeButton: { width: 35, height: 35, borderRadius: 11, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" }, fieldWrap: { marginBottom: 12 }, fieldLabel: { color: C.dark, fontSize: 10, fontWeight: "800", marginBottom: 6 }, input: { minHeight: 43, borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: C.surface, paddingHorizontal: 11, color: C.text, fontSize: 12 }, multiline: { minHeight: 75, paddingTop: 10 }, twoCol: { flexDirection: "row", gap: 10 }, choiceWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 13 }, choice: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 9, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border }, choiceActive: { backgroundColor: C.infoSoft, borderColor: C.primary }, choiceText: { color: C.muted, fontSize: 9, fontWeight: "800" }, choiceTextActive: { color: C.primary }, selectedItemBox: { padding: 13, borderRadius: 12, backgroundColor: C.infoSoft, marginBottom: 14 }, selectedItemName: { color: C.dark, fontSize: 13, fontWeight: "900" }, selectedItemMeta: { color: C.muted, fontSize: 10, marginTop: 4 }, formError: { color: C.danger, fontSize: 10, marginBottom: 10 }, saveButton: { minHeight: 46, borderRadius: 12, backgroundColor: C.primary, alignItems: "center", justifyContent: "center", marginTop: 5 }, saveButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
});
