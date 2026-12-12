import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

async function inventoryRequest(endpoint, options = {}) {
    if (!API_URL) throw new Error("EXPO_PUBLIC_API_URL is not configured.");

    const token = await SecureStore.getItemAsync("bizpilot_access_token");
    if (!token) throw new Error("Your session has expired. Please log in again.");

    const response = await fetch(`${API_URL}/inventory${endpoint}`, {
        ...options,
        headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...(options.headers || {}),
        },
    });

    const raw = await response.text();
    let result = {};
    try {
        result = raw ? JSON.parse(raw) : {};
    } catch {
        throw new Error("The server returned an invalid inventory response.");
    }

    if (!response.ok) {
        throw new Error(result.message || result.error || `Inventory request failed (${response.status})`);
    }
    return result;
}

const get = (path) => inventoryRequest(path);
const post = (path, payload) => inventoryRequest(path, {
    method: "POST",
    body: JSON.stringify(payload),
});

export async function fetchMobileInventoryDashboard() {
    const result = await get("/dashboard");
    return result.data || result;
}

export async function fetchMobileInventoryItems({ search = "", lowStock = false } = {}) {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (lowStock) params.set("low_stock", "true");
    const query = params.toString();
    const result = await get(`/items${query ? `?${query}` : ""}`);
    const data = result.data || result;
    return Array.isArray(data) ? data : (data.items || []);
}

export async function fetchMobileInventoryCategories() {
    const result = await get("/categories");
    const data = result.data || result;
    return Array.isArray(data) ? data : (data.categories || []);
}

export async function createMobileInventoryCategory(payload) {
    return post("/categories", payload);
}

export async function fetchMobileInventorySuppliers() {
    const result = await get("/suppliers");
    const data = result.data || result;
    return Array.isArray(data) ? data : (data.suppliers || []);
}

export async function createMobileInventorySupplier(payload) {
    return post("/suppliers", payload);
}

export async function createMobileInventoryItem(payload) {
    return post("/items", payload);
}

export async function addMobileStock(itemId, payload) {
    return post(`/items/${encodeURIComponent(itemId)}/stock-in`, payload);
}

export async function adjustMobileStock(itemId, payload) {
    return post(`/items/${encodeURIComponent(itemId)}/adjust`, payload);
}

export async function fetchMobileInventoryTransactions({ page = 1, perPage = 20, itemId, transactionType } = {}) {
    const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
    if (itemId) params.set("item_id", itemId);
    if (transactionType) params.set("transaction_type", transactionType);
    const result = await get(`/transactions?${params.toString()}`);
    return result.data || result;
}

export async function fetchMobileLowStockItems() {
    const result = await get("/low-stock");
    return result.data || result;
}

export async function fetchMobileInventoryAlerts() {
    const result = await get("/alerts/low-stock");
    return result.data || result;
}
