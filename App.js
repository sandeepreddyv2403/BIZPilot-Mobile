
// import React, { useEffect, useState } from "react";

// import {
//     View,
//     Text,
//     StyleSheet,
//     ActivityIndicator
// } from "react-native";

// import AuthScreen from "./src/screens/Auth/AuthScreen";
// import WorkspaceScreen from "./src/screens/Workspace/WorkspaceScreen";

// import {
//     getAccessToken,
//     getProfile,
//     logout
// } from "./src/api/authApi";

// export default function App() {
//     const [loading, setLoading] = useState(true);
//     const [profile, setProfile] = useState(null);

//     useEffect(() => {
//         restoreSession();
//     }, []);

//     const restoreSession = async () => {
//         try {
//             const token = await getAccessToken();

//             if (token) {
//                 const result = await getProfile();

//                 setProfile(result.data || result);
//             }
//         } catch (error) {
//             console.log(
//                 "Session restoration failed:",
//                 error.message
//             );

//             setProfile(null);
//         } finally {
//             setLoading(false);
//         }
//     };

//     const handleAuthenticated = (result) => {
//         setProfile({
//             user: result.user,
//             business: result.business,
//             role: result.role,
//         });
//     };

//     const handleLogout = async () => {
//         try {
//             await logout();
//         } catch (error) {
//             console.log("Logout error:", error.message);
//         } finally {
//             setProfile(null);
//         }
//     };

//     if (loading) {
//         return (
//             <View style={styles.center}>
//                 <ActivityIndicator
//                     size="large"
//                     color="#42664F"
//                 />

//                 <Text style={styles.loadingText}>
//                     Loading BizPilot AI...
//                 </Text>
//             </View>
//         );
//     }

//     if (!profile) {
//         return (
//             <AuthScreen
//                 onAuthenticated={handleAuthenticated}
//             />
//         );
//     }

//     return (
//         <WorkspaceScreen
//             profile={profile}
//             onLogout={handleLogout}
//         />
//     );
// }

// const styles = StyleSheet.create({
//     center: {
//         flex: 1,
//         justifyContent: "center",
//         alignItems: "center",
//         gap: 12,
//         backgroundColor: "#F6F7F2",
//     },

//     loadingText: {
//         color: "#788477",
//         fontSize: 14,
//     },
// });







import React, { useEffect, useRef, useState } from "react";
import {
    Animated,
    Easing,
    StatusBar,
    StyleSheet,
    Text,
    View,
} from "react-native";

import AuthScreen from "./src/screens/Auth/AuthScreen";
import WorkspaceScreen from "./src/screens/Workspace/WorkspaceScreen";
import {
    getAccessToken,
    getProfile,
    logout,
} from "./src/api/authApi";

import theme from "./src/theme";

// ==========================================
// PREMIUM BIZPILOT AI LOADER
// ==========================================

function BrandLoader() {
    const spin = useRef(new Animated.Value(0)).current;
    const pulse = useRef(new Animated.Value(0.92)).current;

    useEffect(() => {
        const spinLoop = Animated.loop(
            Animated.timing(spin, {
                toValue: 1,
                duration: 1500,
                easing: Easing.linear,
                useNativeDriver: true,
            })
        );

        const pulseLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, {
                    toValue: 1,
                    duration: 850,
                    useNativeDriver: true,
                }),
                Animated.timing(pulse, {
                    toValue: 0.92,
                    duration: 850,
                    useNativeDriver: true,
                }),
            ])
        );

        spinLoop.start();
        pulseLoop.start();

        return () => {
            spinLoop.stop();
            pulseLoop.stop();
        };
    }, [spin, pulse]);

    const rotation = spin.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", "360deg"],
    });

    return (
        <View style={styles.loaderScreen}>
            <StatusBar
                barStyle="dark-content"
                backgroundColor={theme.colors.background}
            />

            <Animated.View
                style={[
                    styles.brandMark,
                    {
                        transform: [{ scale: pulse }],
                    },
                ]}
            >
                <Text style={styles.brandMarkGlyph}>B</Text>

                <Animated.View
                    style={[
                        styles.orbit,
                        {
                            transform: [{ rotate: rotation }],
                        },
                    ]}
                >
                    <View style={styles.orbitDot} />
                </Animated.View>
            </Animated.View>

            <Text style={styles.brandName}>
                BizPilot <Text style={styles.brandAI}>AI</Text>
            </Text>

            <Text style={styles.tagline}>
                Your business, under control.
            </Text>

            <View style={styles.loadingTrack}>
                <View style={styles.loadingFill} />
            </View>

            <Text style={styles.loadingLabel}>
                PREPARING YOUR WORKSPACE
            </Text>
        </View>
    );
}

// ==========================================
// MAIN APP
// ==========================================

export default function App() {
    const [loading, setLoading] = useState(true);
    const [profile, setProfile] = useState(null);

    // Original session restoration logic preserved
    useEffect(() => {
        restoreSession();
    }, []);

    const restoreSession = async () => {
        try {
            const token = await getAccessToken();

            if (token) {
                const result = await getProfile();
                setProfile(result.data || result);
            }
        } catch (error) {
            console.log(
                "Session restoration failed:",
                error.message
            );

            setProfile(null);
        } finally {
            setLoading(false);
        }
    };

    // Original authentication handling preserved
    const handleAuthenticated = (result) => {
        setProfile({
            user: result.user,
            business: result.business,
            role: result.role,
        });
    };

    // Original logout handling preserved
    const handleLogout = async () => {
        try {
            await logout();
        } catch (error) {
            console.log("Logout error:", error.message);
        } finally {
            setProfile(null);
        }
    };

    // Premium loader while restoring the session
    if (loading) {
        return <BrandLoader />;
    }

    // Login / Registration screen
    if (!profile) {
        return (
            <>
                <StatusBar
                    barStyle="dark-content"
                    backgroundColor={theme.colors.background}
                />

                <AuthScreen
                    onAuthenticated={handleAuthenticated}
                />
            </>
        );
    }

    // Main workspace after authentication
    return (
        <>
            <StatusBar
                barStyle="dark-content"
                backgroundColor={theme.colors.background}
            />

            <WorkspaceScreen
                profile={profile}
                onLogout={handleLogout}
            />
        </>
    );
}

// ==========================================
// LOADER STYLES
// ==========================================

const styles = StyleSheet.create({
    loaderScreen: {
        flex: 1,
        backgroundColor: theme.colors.background,
        alignItems: "center",
        justifyContent: "center",
    },

    brandMark: {
        width: 86,
        height: 86,
        borderRadius: 26,
        backgroundColor: theme.colors.primary,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 24,
        elevation: 8,
        shadowColor: theme.colors.forest,
        shadowOpacity: 0.18,
        shadowRadius: 16,
        shadowOffset: {
            width: 0,
            height: 8,
        },
    },

    brandMarkGlyph: {
        color: theme.colors.white,
        fontSize: 46,
        fontWeight: "800",
    },

    orbit: {
        position: "absolute",
        width: 106,
        height: 106,
        borderRadius: 53,
        borderWidth: 2,
        borderColor: theme.colors.sageStrong,
        borderStyle: "dashed",
        alignItems: "center",
    },

    orbitDot: {
        width: 11,
        height: 11,
        borderRadius: 6,
        backgroundColor: theme.colors.amber,
        marginTop: -5,
    },

    brandName: {
        color: theme.colors.forest,
        fontSize: 29,
        fontWeight: "800",
        letterSpacing: -0.8,
    },

    brandAI: {
        color: theme.colors.primary,
    },

    tagline: {
        color: theme.colors.muted,
        fontSize: 14,
        marginTop: 8,
        letterSpacing: 0.3,
    },

    loadingTrack: {
        width: 150,
        height: 4,
        borderRadius: 4,
        backgroundColor: theme.colors.sage,
        overflow: "hidden",
        marginTop: 36,
    },

    loadingFill: {
        width: "65%",
        height: "100%",
        borderRadius: 4,
        backgroundColor: theme.colors.primary,
    },

    loadingLabel: {
        color: theme.colors.muted,
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 1.5,
        marginTop: 15,
    },
});
