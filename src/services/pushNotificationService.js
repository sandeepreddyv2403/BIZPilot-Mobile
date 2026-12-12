import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

import { registerExpoPushDevice } from "../api/notificationPreferencesApi";

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

export async function registerForBizPilotPushNotifications() {
    if (!Device.isDevice) {
        return { registered: false, reason: "physical_device_required" };
    }

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;

    if (status !== "granted") {
        const requested = await Notifications.requestPermissionsAsync();
        status = requested.status;
    }

    if (status !== "granted") {
        return { registered: false, reason: "permission_denied" };
    }

    if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", {
            name: "BizPilot Alerts",
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: "#3867F0",
            sound: "default",
        });
    }

    const projectId =
        Constants.easConfig?.projectId ||
        Constants.expoConfig?.extra?.eas?.projectId;

    if (!projectId) {
        return { registered: false, reason: "missing_eas_project_id" };
    }

    const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId });
    const deviceId = [
        Device.osName || Platform.OS,
        Device.modelName || "device",
        Device.osInternalBuildId || "install",
    ].join("-").slice(0, 180);

    await registerExpoPushDevice({
        expoPushToken: tokenResult.data,
        platform: Platform.OS,
        deviceId,
    });

    return { registered: true, token: tokenResult.data };
}
