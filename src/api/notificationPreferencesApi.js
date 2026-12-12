import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const ACCESS_KEY = "bizpilot_access_token";
const PUSH_TOKEN_KEY = "bizpilot_expo_push_token";

async function request(endpoint, options = {}) {
    if (!API_URL) throw new Error("EXPO_PUBLIC_API_URL is not configured");
    const token = await SecureStore.getItemAsync(ACCESS_KEY);
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...options.headers,
        },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.message || "Notification settings request failed");
    }
    return data;
}

export async function fetchNotificationPreferences() {
    const result = await request("/notification-preferences");
    return result.data;
}

export async function saveNotificationPreferences(preferences) {
    const result = await request("/notification-preferences", {
        method: "PUT",
        body: JSON.stringify(preferences),
    });
    return result.data;
}

export async function registerExpoPushDevice({ expoPushToken, platform, deviceId }) {
    const result = await request("/notification-preferences/device-token", {
        method: "POST",
        body: JSON.stringify({
            expo_push_token: expoPushToken,
            platform,
            device_id: deviceId,
        }),
    });
    await SecureStore.setItemAsync(PUSH_TOKEN_KEY, expoPushToken);
    return result;
}

export async function unregisterPushDevice() {
    const expoPushToken = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
    if (!expoPushToken) return { success: true, message: "No device token registered locally" };
    const result = await request("/notification-preferences/device-token", {
        method: "DELETE",
        body: JSON.stringify({ expo_push_token: expoPushToken }),
    });
    await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
    return result;
}
