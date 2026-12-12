import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

async function request(path, options = {}) {
    if (!API_URL) throw new Error("EXPO_PUBLIC_API_URL is not configured.");
    const token = await SecureStore.getItemAsync("bizpilot_access_token");
    if (!token) throw new Error("Your session has expired. Please log in again.");

    const endpoint = path.startsWith("/inventory/") ? `${API_URL}${path}` : `${API_URL}/inventory/requests${path}`;
    const response = await fetch(endpoint, {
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
    catch { throw new Error("The server returned an invalid stock request response."); }
    if (!response.ok) throw new Error(result.message || result.error || `Stock request failed (${response.status})`);
    return result;
}

const get = (path) => request(path);
const post = (path, payload) => request(path, { method: "POST", body: JSON.stringify(payload) });
const patch = (path, payload) => request(path, { method: "PATCH", body: JSON.stringify(payload) });

export async function fetchTechnicianRequestableItems({ search = "" } = {}) {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    const suffix = params.toString() ? `?${params.toString()}` : "";
    const result = await request(`/inventory/technician/items${suffix}`);
    return Array.isArray(result.data) ? result.data : [];
}

export async function fetchMyStockRequestDetails(requestId) {
    const result = await get(`/mine/${encodeURIComponent(requestId)}`);
    return result.data || result;
}

export async function fetchMyStockRequests() {
    const result = await get("/mine");
    return Array.isArray(result.data) ? result.data : [];
}

export async function createStockRequest(payload) {
    return post("", payload);
}

export async function fetchBusinessStockRequests({ status = "", page = 1, perPage = 20 } = {}) {
    const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
    if (status && status !== "all") params.set("status", status);
    const result = await get(`?${params.toString()}`);
    const data = result.data || {};
    return { items: Array.isArray(data.items) ? data.items : [], pagination: data.pagination || {} };
}

export async function fetchStockRequestDetails(requestId) {
    const result = await get(`/${encodeURIComponent(requestId)}`);
    return result.data || result;
}

export async function reviewStockRequest(requestId, payload) {
    return patch(`/${encodeURIComponent(requestId)}/review`, payload);
}

export async function issueStockRequest(requestId, payload) {
    return post(`/${encodeURIComponent(requestId)}/issue`, payload);
}
