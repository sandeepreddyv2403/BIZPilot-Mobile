import React, { useCallback, useMemo, useState } from "react";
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
import { Ionicons } from "@expo/vector-icons";
import { askMobileBusinessAssistant } from "../../api/bizpilotApi";
import theme from "../../theme";

const C = theme.colors;

const SUGGESTIONS = [
    { icon: "briefcase-outline", title: "Business summary", prompt: "Give me a summary of my business." },
    { icon: "alert-circle-outline", title: "Priority issues", prompt: "What should I focus on today?" },
    { icon: "cube-outline", title: "Inventory health", prompt: "Should I restock anything?" },
    { icon: "people-outline", title: "Customer insights", prompt: "Give me an overview of my customer activity." },
];

function priorityStyle(priority) {
    const value = String(priority || "medium").toLowerCase();
    if (value === "high") return { label: "HIGH", color: "#C94D5A", background: "#FCEBED" };
    if (value === "low") return { label: "LOW", color: "#18A999", background: "#E5F7F4" };
    return { label: "MEDIUM", color: "#C28A35", background: "#FFF5E5" };
}

function RecommendationCard({ item }) {
    const priority = priorityStyle(item.priority);
    return (
        <View style={styles.recommendationCard}>
            <View style={styles.recommendationTop}>
                <Text style={styles.category}>{String(item.category || "business").replace(/[._-]+/g, " ").toUpperCase()}</Text>
                <View style={[styles.priorityPill, { backgroundColor: priority.background }]}>
                    <Text style={[styles.priorityText, { color: priority.color }]}>{priority.label}</Text>
                </View>
            </View>
            <Text style={styles.recommendationTitle}>{item.title || "Suggested action"}</Text>
            {!!item.reason && (
                <View style={styles.detailBlock}>
                    <Text style={styles.detailLabel}>WHY THIS MATTERS</Text>
                    <Text style={styles.detailText}>{item.reason}</Text>
                </View>
            )}
            {!!item.action && (
                <View style={styles.detailBlock}>
                    <Text style={styles.detailLabel}>SUGGESTED NEXT STEP</Text>
                    <Text style={styles.detailText}>{item.action}</Text>
                </View>
            )}
        </View>
    );
}

export default function AIAdvisorScreen({ onBack }) {
    const [messages, setMessages] = useState([]);
    const [question, setQuestion] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [language, setLanguage] = useState("en");

    const conversationHistory = useMemo(
        () => messages.slice(-10).map(({ role, content }) => ({ role, content })),
        [messages]
    );

    const sendQuestion = useCallback(async (value = question) => {
        const cleanQuestion = String(value || "").trim();
        if (!cleanQuestion || loading) return;
        if (cleanQuestion.length > 500) {
            setError("Please keep your question under 500 characters.");
            return;
        }

        const nextMessages = [...messages, { role: "user", content: cleanQuestion }];
        setMessages(nextMessages);
        setQuestion("");
        setError("");
        setLoading(true);

        try {
            const response = await askMobileBusinessAssistant(
                cleanQuestion,
                messages.slice(-10).map(({ role, content }) => ({ role, content })),
                language
            );
            setMessages(current => [
                ...current,
                {
                    role: "assistant",
                    content: response.answer || "I couldn't generate an answer for that question.",
                    provider: response.provider,
                    data: response.result?.data || {},
                },
            ]);
        } catch (requestError) {
            setError(requestError.message || "Unable to reach BizPilot AI. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [question, loading, messages, language]);

    const startNewChat = () => {
        if (loading) return;
        setMessages([]);
        setQuestion("");
        setError("");
    };

    return (
        <KeyboardAvoidingView
            style={styles.screen}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
        >
            <View style={styles.header}>
                <TouchableOpacity onPress={onBack} style={styles.backButton} accessibilityRole="button">
                    <Ionicons name="chevron-back" size={21} color={C.text} />
                </TouchableOpacity>
                <View style={styles.headerIcon}>
                    <Ionicons name="sparkles" size={20} color="#FFFFFF" />
                </View>
                <View style={styles.headerCopy}>
                    <Text style={styles.headerTitle}>AI Business Advisor</Text>
                    <Text style={styles.headerSubtitle}>Insights from your business data</Text>
                </View>
                <View style={styles.languageToggle}>
                    <TouchableOpacity
                        onPress={() => setLanguage("en")}
                        disabled={loading}
                        style={[styles.languageOption, language === "en" && styles.languageOptionActive]}
                    >
                        <Text style={[styles.languageOptionText, language === "en" && styles.languageOptionTextActive]}>EN</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => setLanguage("te")}
                        disabled={loading}
                        style={[styles.languageOption, language === "te" && styles.languageOptionActive]}
                    >
                        <Text style={[styles.languageOptionText, language === "te" && styles.languageOptionTextActive]}>తెలుగు</Text>
                    </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={startNewChat} disabled={loading || messages.length === 0} style={styles.newChatButton}>
                    <Ionicons name="add" size={19} color={messages.length ? C.primary : C.muted} />
                </TouchableOpacity>
            </View>

            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
            >
                {messages.length === 0 ? (
                    <View style={styles.welcome}>
                        <View style={styles.welcomeIcon}>
                            <Ionicons name="sparkles" size={27} color="#FFFFFF" />
                        </View>
                        <Text style={styles.eyebrow}>BIZPILOT INTELLIGENCE</Text>
                        <Text style={styles.welcomeTitle}>How can I help your business today?</Text>
                        <Text style={styles.welcomeText}>
                            Ask about jobs, customers, inventory and operational priorities. Answers are based on the latest available business data.
                        </Text>
                        <View style={styles.suggestions}>
                            {SUGGESTIONS.map(item => (
                                <TouchableOpacity
                                    key={item.title}
                                    style={styles.suggestion}
                                    onPress={() => sendQuestion(item.prompt)}
                                    disabled={loading}
                                >
                                    <View style={styles.suggestionIcon}>
                                        <Ionicons name={item.icon} size={19} color={C.primary} />
                                    </View>
                                    <View style={styles.suggestionCopy}>
                                        <Text style={styles.suggestionTitle}>{item.title}</Text>
                                        <Text style={styles.suggestionPrompt}>{item.prompt}</Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={17} color={C.muted} />
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                ) : (
                    messages.map((message, index) => (
                        <View key={`${message.role}-${index}`} style={[styles.messageRow, message.role === "user" && styles.userMessageRow]}>
                            {message.role === "assistant" && (
                                <View style={styles.messageAvatar}>
                                    <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                                </View>
                            )}
                            <View style={[styles.messageBubble, message.role === "user" ? styles.userBubble : styles.assistantBubble]}>
                                <Text style={[styles.messageRole, message.role === "user" && styles.userMessageRole]}>
                                    {message.role === "user" ? "YOU" : "BIZPILOT AI"}
                                </Text>
                                <Text style={[styles.messageText, message.role === "user" && styles.userMessageText]}>{message.content}</Text>
                                {message.role === "assistant" && Array.isArray(message.data?.ai_recommendations) && message.data.ai_recommendations.length > 0 && (
                                    <View style={styles.recommendations}>
                                        <Text style={styles.recommendationsTitle}>AI RECOMMENDED ACTIONS</Text>
                                        {message.data.ai_recommendations.map((item, itemIndex) => (
                                            <RecommendationCard key={item.id || itemIndex} item={item} />
                                        ))}
                                    </View>
                                )}
                            </View>
                        </View>
                    ))
                )}

                {loading && (
                    <View style={styles.loadingRow}>
                        <ActivityIndicator size="small" color={C.primary} />
                        <Text style={styles.loadingText}>BizPilot is analysing your business…</Text>
                    </View>
                )}

                {!!error && (
                    <View style={styles.errorBox}>
                        <Ionicons name="alert-circle-outline" size={18} color={C.danger} />
                        <Text style={styles.errorText}>{error}</Text>
                        <TouchableOpacity onPress={() => sendQuestion(messages[messages.length - 1]?.content || question)} disabled={loading}>
                            <Text style={styles.retryText}>Retry</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </ScrollView>

            <View style={styles.composerWrap}>
                <View style={styles.composer}>
                    <TextInput
                        value={question}
                        onChangeText={setQuestion}
                        placeholder="Ask about your business…"
                        placeholderTextColor="#929BAD"
                        multiline
                        maxLength={500}
                        editable={!loading}
                        style={styles.input}
                        onSubmitEditing={() => sendQuestion()}
                        blurOnSubmit={false}
                    />
                    <TouchableOpacity
                        style={[styles.sendButton, (!question.trim() || loading) && styles.sendDisabled]}
                        onPress={() => sendQuestion()}
                        disabled={!question.trim() || loading}
                    >
                        {loading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="arrow-up" size={21} color="#FFFFFF" />}
                    </TouchableOpacity>
                </View>
                <Text style={styles.disclaimer}>AI suggestions are informational. Review business records before taking action.</Text>
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: C.background },
    header: { minHeight: 66, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border },
    backButton: { width: 34, height: 38, alignItems: "flex-start", justifyContent: "center" },
    headerIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
    headerCopy: { flex: 1, marginLeft: 10 },
    headerTitle: { color: C.text, fontSize: 16, fontWeight: "800" },
    headerSubtitle: { color: C.muted, fontSize: 10, marginTop: 3 },
    newChatButton: { width: 36, height: 36, borderRadius: 11, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" },
    languageToggle: { flexDirection: "row", alignItems: "center", padding: 3, borderRadius: 10, backgroundColor: C.surfaceMuted, marginRight: 7 },
    languageOption: { paddingHorizontal: 7, paddingVertical: 7, borderRadius: 8 },
    languageOptionActive: { backgroundColor: C.primary },
    languageOptionText: { color: C.muted, fontSize: 9, fontWeight: "800" },
    languageOptionTextActive: { color: "#FFFFFF" },
    scroll: { flex: 1 },
    scrollContent: { padding: 16, paddingBottom: 22 },
    welcome: { paddingTop: 20 },
    welcomeIcon: { width: 58, height: 58, borderRadius: 18, backgroundColor: C.primary, alignItems: "center", justifyContent: "center", marginBottom: 18 },
    eyebrow: { color: C.primary, fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
    welcomeTitle: { color: C.text, fontSize: 25, lineHeight: 32, fontWeight: "900", marginTop: 9 },
    welcomeText: { color: C.muted, fontSize: 12, lineHeight: 19, marginTop: 9, marginBottom: 22 },
    suggestions: { gap: 10 },
    suggestion: { minHeight: 68, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, flexDirection: "row", alignItems: "center" },
    suggestionIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: C.infoSoft, alignItems: "center", justifyContent: "center" },
    suggestionCopy: { flex: 1, marginHorizontal: 10 },
    suggestionTitle: { color: C.text, fontSize: 12, fontWeight: "800" },
    suggestionPrompt: { color: C.muted, fontSize: 10, marginTop: 4 },
    messageRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 15, gap: 8 },
    userMessageRow: { justifyContent: "flex-end" },
    messageAvatar: { width: 30, height: 30, borderRadius: 10, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
    messageBubble: { maxWidth: "88%", minWidth: 80, padding: 13, borderRadius: 15 },
    assistantBubble: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderTopLeftRadius: 5 },
    userBubble: { backgroundColor: C.primary, borderTopRightRadius: 5 },
    messageRole: { color: C.primary, fontSize: 8, fontWeight: "900", letterSpacing: 1, marginBottom: 7 },
    userMessageRole: { color: "#DCE6FF" },
    messageText: { color: C.text, fontSize: 12, lineHeight: 19 },
    userMessageText: { color: "#FFFFFF" },
    recommendations: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border },
    recommendationsTitle: { color: C.text, fontSize: 10, fontWeight: "900", letterSpacing: .8, marginBottom: 9 },
    recommendationCard: { padding: 11, borderRadius: 12, backgroundColor: C.surfaceMuted, marginBottom: 8, borderWidth: 1, borderColor: C.border },
    recommendationTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
    category: { color: C.muted, fontSize: 8, fontWeight: "800", flex: 1 },
    priorityPill: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 20 },
    priorityText: { fontSize: 8, fontWeight: "900" },
    recommendationTitle: { color: C.text, fontSize: 12, fontWeight: "800", marginTop: 8 },
    detailBlock: { marginTop: 8 },
    detailLabel: { color: C.muted, fontSize: 8, fontWeight: "900", marginBottom: 3 },
    detailText: { color: C.text, fontSize: 10, lineHeight: 16 },
    loadingRow: { flexDirection: "row", alignItems: "center", gap: 9, padding: 12 },
    loadingText: { color: C.muted, fontSize: 11 },
    errorBox: { padding: 11, borderRadius: 12, backgroundColor: C.dangerSoft, flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
    errorText: { flex: 1, color: C.danger, fontSize: 10 },
    retryText: { color: C.primary, fontWeight: "800", fontSize: 10 },
    composerWrap: { paddingHorizontal: 13, paddingTop: 10, paddingBottom: 10, backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.border },
    composer: { minHeight: 48, maxHeight: 120, borderWidth: 1, borderColor: C.border, borderRadius: 14, backgroundColor: C.background, flexDirection: "row", alignItems: "flex-end", padding: 7 },
    input: { flex: 1, minHeight: 34, maxHeight: 100, paddingHorizontal: 7, paddingTop: 8, color: C.text, fontSize: 12 },
    sendButton: { width: 36, height: 36, borderRadius: 11, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
    sendDisabled: { opacity: .45 },
    disclaimer: { color: C.muted, fontSize: 8, textAlign: "center", marginTop: 7 },
});
