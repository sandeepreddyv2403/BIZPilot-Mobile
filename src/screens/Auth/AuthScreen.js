
// import React, { useState } from "react";

// import {
//     View,
//     Text,
//     TextInput,
//     TouchableOpacity,
//     StyleSheet,
//     ScrollView,
//     Alert,
//     ActivityIndicator
// } from "react-native";

// import {
//     login,
//     registerOwner
// } from "../../api/authApi";


// export default function AuthScreen({ onAuthenticated }) {

//     const [isRegister, setIsRegister] = useState(false);

//     const [loading, setLoading] = useState(false);

//     const [form, setForm] = useState({
//         full_name: "",
//         email: "",
//         phone: "",
//         password: "",
//         business_name: "",
//         business_phone: "",
//         address: ""
//     });

//     const update = (key, value) => {

//         setForm(previous => ({
//             ...previous,
//             [key]: value
//         }));

//     };

//     const handleSubmit = async () => {

//         try {

//             setLoading(true);

//             let result;

//             if (isRegister) {

//                 result = await registerOwner({

//                     ...form,

//                     business_type: "repair",

//                     preferred_language: "te"

//                 });

//             } else {

//                 result = await login(
//                     form.email || form.phone,
//                     form.password
//                 );

//             }

//             onAuthenticated(result);

//         } catch (error) {

//             Alert.alert(
//                 "Authentication",
//                 error.message
//             );

//         } finally {

//             setLoading(false);

//         }

//     };

//     return (

//         <ScrollView
//             contentContainerStyle={styles.container}
//         >

//             <Text style={styles.logo}>
//                 BizPilot AI
//             </Text>

//             <Text style={styles.subtitle}>
//                 Your business, powered by AI.
//             </Text>

//             <View style={styles.card}>

//                 <Text style={styles.heading}>
//                     {isRegister
//                         ? "Create your business account"
//                         : "Welcome back"}
//                 </Text>

//                 {isRegister && (

//                     <>
//                         <TextInput
//                             style={styles.input}
//                             placeholder="Full name"
//                             value={form.full_name}
//                             onChangeText={v => update("full_name", v)}
//                         />

//                         <TextInput
//                             style={styles.input}
//                             placeholder="Business name"
//                             value={form.business_name}
//                             onChangeText={v => update("business_name", v)}
//                         />

//                         <TextInput
//                             style={styles.input}
//                             placeholder="Business phone"
//                             keyboardType="phone-pad"
//                             value={form.business_phone}
//                             onChangeText={v => update("business_phone", v)}
//                         />

//                         <TextInput
//                             style={styles.input}
//                             placeholder="Business address"
//                             value={form.address}
//                             onChangeText={v => update("address", v)}
//                         />

//                     </>

//                 )}

//                 {isRegister ? (

//                     <>
//                         <TextInput
//                             style={styles.input}
//                             placeholder="Email (optional)"
//                             autoCapitalize="none"
//                             keyboardType="email-address"
//                             value={form.email}
//                             onChangeText={v => update("email", v)}
//                         />

//                         <TextInput
//                             style={styles.input}
//                             placeholder="Owner phone (optional)"
//                             keyboardType="phone-pad"
//                             value={form.phone}
//                             onChangeText={v => update("phone", v)}
//                         />
//                     </>

//                 ) : (

//                     <TextInput
//                         style={styles.input}
//                         placeholder="Email or phone number"
//                         autoCapitalize="none"
//                         value={form.email}
//                         onChangeText={v => update("email", v)}
//                     />

//                 )}

//                 <TextInput
//                     style={styles.input}
//                     placeholder="Password"
//                     secureTextEntry
//                     value={form.password}
//                     onChangeText={v => update("password", v)}
//                 />

//                 <TouchableOpacity
//                     style={styles.button}
//                     onPress={handleSubmit}
//                     disabled={loading}
//                 >

//                     {loading ? (

//                         <ActivityIndicator color="#FFFFFF" />

//                     ) : (

//                         <Text style={styles.buttonText}>
//                             {isRegister
//                                 ? "Create Account"
//                                 : "Login"}
//                         </Text>

//                     )}

//                 </TouchableOpacity>

//                 <TouchableOpacity
//                     onPress={() => setIsRegister(!isRegister)}
//                 >

//                     <Text style={styles.switchText}>
//                         {isRegister
//                             ? "Already have an account? Login"
//                             : "New business? Register here"}
//                     </Text>

//                 </TouchableOpacity>

//             </View>

//         </ScrollView>

//     );

// }

// const styles = StyleSheet.create({

//     container: {
//         flexGrow: 1,
//         justifyContent: "center",
//         padding: 24,
//         backgroundColor: "#F5F7FB"
//     },

//     logo: {
//         fontSize: 32,
//         fontWeight: "800",
//         color: "#142B4A"
//     },

//     subtitle: {
//         marginTop: 8,
//         color: "#64748B"
//     },

//     card: {
//         backgroundColor: "#FFFFFF",
//         padding: 22,
//         borderRadius: 18,
//         marginTop: 28
//     },

//     heading: {
//         fontSize: 21,
//         fontWeight: "700",
//         color: "#142B4A",
//         marginBottom: 20
//     },

//     input: {
//         backgroundColor: "#F5F7FB",
//         padding: 15,
//         borderRadius: 10,
//         marginBottom: 13,
//         color: "#142B4A"
//     },

//     button: {
//         backgroundColor: "#2457D6",
//         padding: 16,
//         borderRadius: 10,
//         alignItems: "center",
//         marginTop: 8
//     },

//     buttonText: {
//         color: "#FFFFFF",
//         fontWeight: "700"
//     },

//     switchText: {
//         textAlign: "center",
//         marginTop: 20,
//         color: "#2457D6",
//         fontWeight: "600"
//     }

// });



import React, { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { login, registerOwner } from "../../api/authApi";
import theme from "../../theme";

const C = theme.colors;

function Input({ label, value, onChangeText, placeholder, ...props }) {
    return (
        <View style={styles.field}>
            <Text style={styles.label}>{label}</Text>
            <TextInput
                style={styles.input}
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder || label}
                placeholderTextColor="#9AA69B"
                selectionColor={C.primary}
                {...props}
            />
        </View>
    );
}

export default function AuthScreen({ onAuthenticated }) {
    const [isRegister, setIsRegister] = useState(false);
    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState({
        full_name: "", email: "", phone: "", password: "",
        business_name: "", business_phone: "", address: "",
    });

    const update = (key, value) => setForm(previous => ({ ...previous, [key]: value }));

    const handleSubmit = async () => {
        if (!form.password.trim()) {
            Alert.alert("Password required", "Please enter your password to continue.");
            return;
        }
        if (isRegister && (!form.full_name.trim() || !form.business_name.trim())) {
            Alert.alert("Missing information", "Please enter your name and business name.");
            return;
        }
        if (!isRegister && !form.email.trim() && !form.phone.trim()) {
            Alert.alert("Login details required", "Enter your email address or phone number.");
            return;
        }
        try {
            setLoading(true);
            const result = isRegister
                ? await registerOwner({ ...form, business_type: "repair", preferred_language: "te" })
                : await login(form.email || form.phone, form.password);
            onAuthenticated(result);
        } catch (error) {
            Alert.alert(isRegister ? "Unable to create account" : "Login failed", error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
                <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
                    <View style={styles.topGlow} />
                    <View style={styles.brandRow}>
                        <View style={styles.brandIcon}><Text style={styles.brandIconText}>B</Text></View>
                        <View>
                            <Text style={styles.brandName}>BizPilot <Text style={styles.brandAI}>AI</Text></Text>
                            <Text style={styles.brandCaption}>BUSINESS MANAGEMENT, SIMPLIFIED</Text>
                        </View>
                    </View>

                    <View style={styles.intro}>
                        <Text style={styles.eyebrow}>{isRegister ? "GET STARTED" : "WELCOME BACK"}</Text>
                        <Text style={styles.title}>{isRegister ? "Build your business\nworkspace." : "Good to see\nyou again."}</Text>
                        <Text style={styles.subtitle}>{isRegister
                            ? "Bring your customers, service jobs and team together in one place."
                            : "Sign in to manage your business and keep every service moving."}</Text>
                    </View>

                    <View style={styles.card}>
                        <View style={styles.cardHeadingRow}>
                            <Text style={styles.cardTitle}>{isRegister ? "Create account" : "Sign in"}</Text>
                            <View style={styles.secureTag}><Text style={styles.secureTagText}>SECURE ACCESS</Text></View>
                        </View>

                        {isRegister && <>
                            <Input label="Your full name" value={form.full_name} onChangeText={v => update("full_name", v)} autoCapitalize="words" />
                            <Input label="Business name" value={form.business_name} onChangeText={v => update("business_name", v)} autoCapitalize="words" />
                            <Input label="Business phone" value={form.business_phone} onChangeText={v => update("business_phone", v)} keyboardType="phone-pad" />
                            <Input label="Business address" value={form.address} onChangeText={v => update("address", v)} multiline />
                        </>}

                        {isRegister ? <>
                            <Input label="Email address (optional)" value={form.email} onChangeText={v => update("email", v)} autoCapitalize="none" keyboardType="email-address" />
                            <Input label="Owner phone (optional)" value={form.phone} onChangeText={v => update("phone", v)} keyboardType="phone-pad" />
                        </> : <Input label="Email or phone number" value={form.email} onChangeText={v => update("email", v)} autoCapitalize="none" keyboardType="email-address" />}

                        <Input label="Password" value={form.password} onChangeText={v => update("password", v)} secureTextEntry autoCapitalize="none" />

                        <TouchableOpacity style={[styles.submit, loading && styles.submitDisabled]} onPress={handleSubmit} disabled={loading} activeOpacity={0.86}>
                            {loading ? <ActivityIndicator color={C.white} /> : <>
                                <Text style={styles.submitText}>{isRegister ? "Create my workspace" : "Sign in to BizPilot"}</Text>
                                <Text style={styles.submitArrow}>›</Text>
                            </>}
                        </TouchableOpacity>

                        <View style={styles.switchRow}>
                            <Text style={styles.switchPrompt}>{isRegister ? "Already have an account?" : "New to BizPilot AI?"}</Text>
                            <TouchableOpacity onPress={() => setIsRegister(value => !value)}>
                                <Text style={styles.switchAction}>{isRegister ? "Sign in" : "Create account"}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                    <Text style={styles.footer}>MADE FOR THE WAY YOUR BUSINESS WORKS</Text>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: C.background },
    flex: { flex: 1 },
    container: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 28, overflow: "hidden" },
    topGlow: { position: "absolute", top: -150, right: -110, width: 310, height: 310, borderRadius: 155, backgroundColor: "#E6EDE2" },
    brandRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    brandIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
    brandIconText: { color: C.white, fontSize: 26, fontWeight: "900" },
    brandName: { color: C.forest, fontSize: 21, fontWeight: "900", letterSpacing: -0.5 },
    brandAI: { color: C.primary, fontWeight: "700" },
    brandCaption: { color: C.muted, fontSize: 8, fontWeight: "800", letterSpacing: 1.25, marginTop: 3 },
    intro: { marginTop: 42, marginBottom: 25 },
    eyebrow: { color: C.primary, fontSize: 10, fontWeight: "900", letterSpacing: 1.8, marginBottom: 10 },
    title: { color: C.forest, fontSize: 34, lineHeight: 39, fontWeight: "900", letterSpacing: -1.1 },
    subtitle: { color: C.muted, fontSize: 13, lineHeight: 20, marginTop: 12, maxWidth: 310 },
    card: { backgroundColor: C.surface, borderRadius: 22, padding: 19, borderWidth: 1, borderColor: C.border, ...theme.shadow.card },
    cardHeadingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
    cardTitle: { color: C.forest, fontSize: 19, fontWeight: "900" },
    secureTag: { backgroundColor: C.successSoft, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 20 },
    secureTagText: { color: C.success, fontSize: 8, fontWeight: "900", letterSpacing: 0.8 },
    field: { marginBottom: 13 },
    label: { color: C.text, fontSize: 11, fontWeight: "800", marginBottom: 7 },
    input: { minHeight: 49, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: "#FAFBF8", paddingHorizontal: 13, paddingVertical: 12, color: C.text, fontSize: 13 },
    submit: { minHeight: 52, backgroundColor: C.primary, borderRadius: 13, paddingHorizontal: 17, marginTop: 6, flexDirection: "row", alignItems: "center", justifyContent: "center", shadowColor: C.forest, shadowOpacity: 0.16, shadowRadius: 9, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
    submitDisabled: { opacity: 0.7 },
    submitText: { color: C.white, fontSize: 13, fontWeight: "900" },
    submitArrow: { color: C.white, fontSize: 24, lineHeight: 25, marginLeft: 9, marginTop: -2 },
    switchRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", flexWrap: "wrap", gap: 5, marginTop: 20 },
    switchPrompt: { color: C.muted, fontSize: 11 },
    switchAction: { color: C.primary, fontSize: 11, fontWeight: "900" },
    footer: { color: "#9AA69B", fontSize: 8, fontWeight: "800", letterSpacing: 1.5, textAlign: "center", marginTop: 27 },
});
