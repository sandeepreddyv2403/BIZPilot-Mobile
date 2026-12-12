import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export async function fetchMobileInventoryAnalytics({ startDate, endDate } = {}) {
    if (!API_URL) throw new Error("EXPO_PUBLIC_API_URL is not configured.");
    const token = await SecureStore.getItemAsync("bizpilot_access_token");
    if (!token) throw new Error("Your session has expired. Please log in again.");

    const params = new URLSearchParams();
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);
    const response = await fetch(`${API_URL}/inventory/analytics?${params.toString()}`, {
        headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.success === false) {
        throw new Error(body.message || `Inventory analytics failed (${response.status})`);
    }
    return body.data || {};
}
