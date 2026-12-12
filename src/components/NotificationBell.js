import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { fetchNotificationUnreadCount } from "../api/notificationApi";

/**
 * Header notification bell. Uses the M7 Phase 1 unread-count endpoint and
 * existing Phase 2 notification API. Polls only while the workspace is mounted.
 */
export default function NotificationBell({ onPress, refreshKey = 0 }) {
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(false);

    const refresh = useCallback(async () => {
        try {
            setLoading(true);
            const count = await fetchNotificationUnreadCount();
            setUnreadCount(Number.isFinite(count) ? Math.max(0, count) : 0);
        } catch (error) {
            // Keep the workspace usable if notifications are temporarily unavailable.
            console.warn("Unable to refresh notification badge:", error?.message || error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refresh();
        const timer = setInterval(refresh, 30000);
        return () => clearInterval(timer);
    }, [refresh, refreshKey]);

    const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={unreadCount ? `${unreadCount} unread notifications` : "Notifications"}
            onPress={onPress}
            activeOpacity={0.75}
            style={styles.button}
        >
            {loading && unreadCount === 0 ? (
                <ActivityIndicator size="small" color="#3867F0" />
            ) : (
                <Ionicons name="notifications-outline" size={24} color="#24324A" />
            )}
            {unreadCount > 0 && (
                <View style={styles.badge}>
                    <Text style={styles.badgeText}>{badgeText}</Text>
                </View>
            )}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    button: {
        width: 44,
        height: 44,
        borderRadius: 15,
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#E5EAF3",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 10,
        position: "relative",
    },
    badge: {
        position: "absolute",
        top: -4,
        right: -4,
        minWidth: 18,
        height: 18,
        paddingHorizontal: 4,
        borderRadius: 10,
        backgroundColor: "#E5484D",
        borderWidth: 1.5,
        borderColor: "#F3F6FC",
        alignItems: "center",
        justifyContent: "center",
    },
    badgeText: { color: "#FFFFFF", fontSize: 9, fontWeight: "900" },
});
