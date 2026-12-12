import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export async function fetchMobileTechnicianPerformance({ startDate, endDate } = {}) {
    if (!API_URL) throw new Error("EXPO_PUBLIC_API_URL is not configured.");
    const token = await SecureStore.getItemAsync("bizpilot_access_token");
    const params = new URLSearchParams();
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);
    const response = await fetch(`${API_URL}/business-analytics/technician-performance?${params.toString()}`, {
        headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.success === false) throw new Error(body.message || `Unable to load technician performance (${response.status})`);
    return body.data || {};
}
