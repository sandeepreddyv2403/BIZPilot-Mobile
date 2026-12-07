const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;

export async function checkBackend() {

    if (!API_BASE_URL) {
        throw new Error("API URL is not configured");
    }

    const response = await fetch(
        `${API_BASE_URL}/health`
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.status || "Backend unavailable");
    }

    return data;
}