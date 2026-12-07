
import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

const ACCESS_KEY = "bizpilot_access_token";
const REFRESH_KEY = "bizpilot_refresh_token";

async function saveTokens(tokens) {

    await SecureStore.setItemAsync(
        ACCESS_KEY,
        tokens.access_token
    );

    await SecureStore.setItemAsync(
        REFRESH_KEY,
        tokens.refresh_token
    );
}

export async function getAccessToken() {

    return SecureStore.getItemAsync(ACCESS_KEY);
}

export async function clearTokens() {

    await SecureStore.deleteItemAsync(ACCESS_KEY);

    await SecureStore.deleteItemAsync(REFRESH_KEY);
}

async function request(endpoint, options = {}) {

    const response = await fetch(
        `${API_URL}${endpoint}`,
        {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...options.headers
            }
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Request failed"
        );
    }

    return data;
}

export async function registerOwner(payload) {

    const result = await request(
        "/auth/register",
        {
            method: "POST",
            body: JSON.stringify(payload)
        }
    );

    await saveTokens(result.data.tokens);

    return result.data;
}

export async function login(identifier, password) {

    const result = await request(
        "/auth/login",
        {
            method: "POST",
            body: JSON.stringify({
                identifier,
                password
            })
        }
    );

    await saveTokens(result.data.tokens);

    return result.data;
}

export async function getProfile() {

    const token = await getAccessToken();

    return request(
        "/auth/me",
        {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );
}

export async function logout() {

    const accessToken = await getAccessToken();

    const refreshToken = await SecureStore.getItemAsync(
        REFRESH_KEY
    );

    try {

        if (accessToken) {

            await request(
                "/auth/logout",
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${accessToken}`
                    },
                    body: JSON.stringify({
                        refresh_token: refreshToken
                    })
                }
            );
        }

    } finally {

        await clearTokens();

    }
}
