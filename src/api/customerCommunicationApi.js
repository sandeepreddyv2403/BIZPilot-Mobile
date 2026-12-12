import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

async function communicationRequest(path, options = {}) {
    if (!API_URL) throw new Error("EXPO_PUBLIC_API_URL is not configured.");
    const token = await SecureStore.getItemAsync("bizpilot_access_token");
    if (!token) throw new Error("Your session has expired. Please log in again.");

    const response = await fetch(`${API_URL}/customer-communications${path}`, {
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
    try { result = raw ? JSON.parse(raw) : {}; }
    catch { throw new Error("The server returned an invalid communication response."); }
    if (!response.ok) throw new Error(result.message || result.error || `Communication request failed (${response.status})`);
    return result;
}

export async function fetchMobileCommunications({ page = 1, perPage = 20, status = "", channel = "" } = {}) {
    const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
    if (status && status !== "all") params.set("status", status);
    if (channel && channel !== "all") params.set("channel", channel);
    const result = await communicationRequest(`?${params.toString()}`);
    return { items: Array.isArray(result.data) ? result.data : [], pagination: result.pagination || {} };
}

export async function fetchMobileCommunicationDetails(id) {
    const result = await communicationRequest(`/${encodeURIComponent(id)}`);
    return result.data || result;
}

export async function retryMobileCommunication(id) {
    return communicationRequest(`/${encodeURIComponent(id)}/retry`, {
        method: "POST", body: JSON.stringify({}),
    });
}

export async function fetchMobileCommunicationTemplates(includeInactive = true) {
    const result = await communicationRequest(`/templates?include_inactive=${includeInactive}`);
    return Array.isArray(result.data) ? result.data : [];
}

export async function createMobileCommunicationTemplate(payload) {
    return communicationRequest("/templates", { method: "POST", body: JSON.stringify(payload) });
}

export async function updateMobileCommunicationTemplate(id, payload) {
    return communicationRequest(`/templates/${encodeURIComponent(id)}`, {
        method: "PUT", body: JSON.stringify(payload),
    });
}
