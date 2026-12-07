import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

async function customerRequest(endpoint, options = {}) {
    if (!API_URL) {
        throw new Error("EXPO_PUBLIC_API_URL is not configured.");
    }

    const token = await SecureStore.getItemAsync("bizpilot_access_token");
    if (!token) {
        throw new Error("Your session has expired. Please log in again.");
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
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
        throw new Error("The server returned an invalid response.");
    }

    if (!response.ok) {
        throw new Error(result.message || result.error || `Customer request failed (${response.status})`);
    }
    return result;
}

export async function fetchMobileCustomerDirectory({
    search = "",
    page = 1,
    perPage = 10,
    status = "active",
} = {}) {
    const params = new URLSearchParams({
        search,
        page: String(page),
        per_page: String(perPage),
        status,
    });
    return customerRequest(`/customers?${params.toString()}`);
}

export async function createMobileCustomer(payload) {
    return customerRequest("/customers", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function fetchMobileCustomer(id) {
    return customerRequest(`/customers/${encodeURIComponent(id)}`);
}

export async function updateMobileCustomer(id, payload) {
    return customerRequest(`/customers/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(payload),
    });
}

export async function deactivateMobileCustomer(id) {
    return customerRequest(`/customers/${encodeURIComponent(id)}`, {
        method: "DELETE",
    });
}
