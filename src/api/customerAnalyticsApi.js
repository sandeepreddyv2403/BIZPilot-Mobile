
import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const ACCESS_KEY = "bizpilot_access_token";

export async function fetchMobileCustomerAnalytics({ startDate, endDate }) {
    if (!API_URL) {
        throw new Error("EXPO_PUBLIC_API_URL is not configured");
    }

    if (!startDate || !endDate) {
        throw new Error("Customer analytics date range is missing");
    }

    const token = await SecureStore.getItemAsync(ACCESS_KEY);

    const params = new URLSearchParams({
        start_date: startDate,
        end_date: endDate,
    });

    const baseUrl = API_URL.replace(/\/+$/, "");

    const response = await fetch(
        `${baseUrl}/customers/analytics?${params.toString()}`,
        {
            method: "GET",
            headers: {
                Accept: "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        }
    );

    const body = await response.json().catch(() => ({}));

    if (!response.ok || body.success === false) {
        throw new Error(
            body.message ||
            `Customer analytics request failed (${response.status})`
        );
    }

    return body.data || {};
}
