import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

async function apiRequest(endpoint, options = {}) {
    if (!API_URL) {
        throw new Error("EXPO_PUBLIC_API_URL is not configured.");
    }

    const token = await SecureStore.getItemAsync("bizpilot_access_token");

    const response = await fetch(`${API_URL}${endpoint}`, {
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

    try {
        result = raw ? JSON.parse(raw) : {};
    } catch {
        throw new Error("The server returned an invalid response.");
    }

    if (!response.ok) {
        throw new Error(
            result.message ||
            result.error ||
            `Request failed (${response.status})`
        );
    }

    return result;
}

export async function fetchMobileJobs({ page = 1, perPage = 50, status = "all" } = {}) {
    const query = new URLSearchParams({
        page: String(page),
        per_page: String(perPage),
        status,
    });

    const result = await apiRequest(`/service-jobs?${query.toString()}`);
    const payload = result.data || {};

    return {
        jobs: Array.isArray(payload.jobs) ? payload.jobs : [],
        pagination: payload.pagination || {},
    };
}

export async function fetchMobileJob(jobId) {
    const result = await apiRequest(`/service-jobs/${encodeURIComponent(jobId)}`);
    return result.data || result;
}

export async function fetchMobileJobHistory(jobId) {
    const result = await apiRequest(
        `/service-jobs/${encodeURIComponent(jobId)}/history`
    );

    const payload = result.data || result;
    return Array.isArray(payload) ? payload : (payload.history || []);
}

export async function fetchTechnicianDashboard() {
    const result = await apiRequest("/technician/dashboard");
    return result.data || result;
}

export async function updateMobileJob(jobId, payload) {
    const result = await apiRequest(
        `/service-jobs/${encodeURIComponent(jobId)}`,
        {
            method: "PATCH",
            body: JSON.stringify(payload),
        }
    );

    return result.data || result;
}

// Existing backend route: PATCH /api/v1/technician/jobs/<job_id>/visit-status
export async function updateTechnicianVisitStatus(jobId, payload) {
    const result = await apiRequest(
        `/technician/jobs/${encodeURIComponent(jobId)}/visit-status`,
        {
            method: "PATCH",
            body: JSON.stringify(payload),
        }
    );

    return result.visit || result.data || result;
}

// Existing backend route: GET /api/v1/service-jobs/<job_id>/visit-history
export async function fetchTechnicianVisitHistory(jobId) {
    const result = await apiRequest(
        `/service-jobs/${encodeURIComponent(jobId)}/visit-history`
    );

    return Array.isArray(result.history) ? result.history : [];
}


// --------------------------------------------------
// Owner / manager mobile management APIs
// These use the same authenticated API client and business scope.
// --------------------------------------------------

export async function createMobileServiceJob(payload) {
    const result = await apiRequest("/service-jobs", {
        method: "POST",
        body: JSON.stringify(payload),
    });
    return result.data || result.job || result;
}

export async function fetchMobileCustomers() {
    const result = await apiRequest("/customers?page=1&per_page=100&status=active");
    const data = result.data || result;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.customers)) return data.customers;
    if (Array.isArray(data.items)) return data.items;
    return [];
}

export async function fetchMobileTechnicians() {
    const result = await apiRequest("/technicians");
    const data = result.data || result;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.technicians)) return data.technicians;
    if (Array.isArray(data.items)) return data.items;
    return [];
}

export async function fetchMobileTechnicianInvitations() {
    const result = await apiRequest("/technician-invitations");
    const data = result.data || result;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.invitations)) return data.invitations;
    return [];
}

export async function inviteMobileTechnician(payload) {
    return apiRequest("/technician-invitations", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function revokeMobileTechnicianInvitation(invitationId) {
    return apiRequest(`/technician-invitations/${encodeURIComponent(invitationId)}`, {
        method: "DELETE",
    });
}


// --------------------------------------------------
// Technician live GPS tracking
// --------------------------------------------------

// POST /api/v1/technician/jobs/<job_id>/live-location
export async function updateTechnicianLiveLocation(jobId, payload) {
    const result = await apiRequest(
        `/technician/jobs/${encodeURIComponent(jobId)}/live-location`,
        {
            method: "POST",
            body: JSON.stringify(payload),
        }
    );

    return result.location || result.data || result;
}

// GET /api/v1/service-jobs/<job_id>/live-location
export async function fetchTechnicianLiveLocation(jobId) {
    const result = await apiRequest(
        `/service-jobs/${encodeURIComponent(jobId)}/live-location`
    );

    return result;
}


// --------------------------------------------------
// Technician expense submission workflow
// --------------------------------------------------
export async function submitTechnicianExpense(jobId, payload) {
    const result = await apiRequest(
        `/expense-submissions/jobs/${encodeURIComponent(jobId)}`,
        { method: "POST", body: JSON.stringify(payload) }
    );
    return result.data || result;
}

export async function fetchMyExpenseSubmissions(status = "all") {
    const query = status && status !== "all" ? `?status=${encodeURIComponent(status)}` : "";
    const result = await apiRequest(`/expense-submissions/mine${query}`);
    const data = result.data || result;
    return Array.isArray(data) ? data : [];
}
