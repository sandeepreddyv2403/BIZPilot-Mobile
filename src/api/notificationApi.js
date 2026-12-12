import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

async function notificationRequest(endpoint, options = {}) {
    if (!API_URL) throw new Error("EXPO_PUBLIC_API_URL is not configured.");
    const token = await SecureStore.getItemAsync("bizpilot_access_token");
    const response = await fetch(`${API_URL}/notifications${endpoint}`, {
        ...options,
        headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(options.headers || {}),
        },
    });
    const raw = await response.text();
    let result = {};
    try { result = raw ? JSON.parse(raw) : {}; }
    catch { throw new Error("The server returned an invalid notification response."); }
    if (!response.ok) throw new Error(result.message || result.error || `Request failed (${response.status})`);
    return result;
}

export async function fetchNotifications({ status = "all", page = 1, perPage = 30, search = "" } = {}) {
    const query = new URLSearchParams({ status, page: String(page), per_page: String(perPage) });
    if (search.trim()) query.set("search", search.trim());
    const result = await notificationRequest(`?${query.toString()}`);
    return {
        notifications: Array.isArray(result.data) ? result.data : [],
        unreadCount: Number(result.unread_count ?? 0),
        pagination: result.pagination || {},
    };
}

export async function fetchNotificationUnreadCount() {
    const result = await notificationRequest("/unread-count");
    return Number(result.data?.unread_count ?? 0);
}

export async function markNotificationRead(notificationId) {
    const result = await notificationRequest(`/${encodeURIComponent(notificationId)}/read`, { method: "PATCH" });
    return result.data || result;
}

export async function markAllNotificationsRead() {
    const result = await notificationRequest("/read-all", { method: "PATCH" });
    return result.data || result;
}
