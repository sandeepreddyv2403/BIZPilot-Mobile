import React, { useCallback, useEffect, useMemo, useState } from "react";
import * as Location from "expo-location";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Linking,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    Modal,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { CreateJobScreen, TeamScreen } from "./ManagementScreens";
import CustomerScreen from "./CustomerScreen";
import InventoryScreen from "./InventoryScreen";   
import StockRequestScreen from "./StockRequestScreen";
import CustomerCommunicationsScreen from "./CustomerCommunicationsScreen";
import MapView, { Marker } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import JobChecklistCard from "./JobChecklistCard";
import TechnicianExpenseCard from "./TechnicianExpenseCard";
import ExpenseApprovalsScreen from "./ExpenseApprovalsScreen";
import JobCostingCard from "./JobCostingCard";
import BusinessReportsScreen from "./BusinessReportsScreen";
import AIAdvisorScreen from "./AIAdvisorScreen";
import ServiceRemindersScreen from "./ServiceRemindersScreen";
import NotificationCenterScreen from "./NotificationCenterScreen";
import NotificationSettingsScreen from "./NotificationSettingsScreen";
import theme from "../../theme";
import NotificationBell from "../../components/NotificationBell";
import { registerForBizPilotPushNotifications } from "../../services/pushNotificationService";

import {
    fetchMobileJobs,
    fetchMobileJob,
    fetchMobileJobHistory,
    fetchTechnicianDashboard,
    updateMobileJob,
    updateTechnicianVisitStatus,
    fetchTechnicianVisitHistory,
    updateTechnicianLiveLocation,
    fetchTechnicianLiveLocation,
} from "../../api/bizpilotApi";

const C = theme.colors;

const STATUS_LABELS = {
    received: "Received",
    diagnosing: "Diagnosing",
    waiting_for_parts: "Waiting for parts",
    in_repair: "In repair",
    quality_check: "Quality check",
    ready_for_delivery: "Ready for delivery",
    delivered: "Delivered",
    cancelled: "Cancelled",
};

const STATUS_COLORS = {
    received: "#64748B",
    diagnosing: "#7C6BB0",
    waiting_for_parts: "#C28A35",
    in_repair: "#3867F0",
    quality_check: "#18A999",
    ready_for_delivery: "#3867F0",
    delivered: "#18A999",
    cancelled: "#C94D5A",
};

const JOB_TRANSITIONS = {
    received: ["diagnosing", "cancelled"],
    diagnosing: ["waiting_for_parts", "in_repair", "cancelled"],
    waiting_for_parts: ["in_repair", "cancelled"],
    in_repair: ["waiting_for_parts", "quality_check", "cancelled"],
    quality_check: ["in_repair", "ready_for_delivery"],
    ready_for_delivery: ["delivered", "in_repair"],
    delivered: [],
    cancelled: [],
};

// Technicians may submit completed repair work for inspection, but approval
// and delivery decisions remain with the owner/manager.
const TECHNICIAN_JOB_TRANSITIONS = {
    received: ["diagnosing"],
    diagnosing: ["waiting_for_parts", "in_repair"],
    waiting_for_parts: ["in_repair"],
    in_repair: ["waiting_for_parts", "quality_check"],
    quality_check: ["in_repair"],
    ready_for_delivery: [],
    delivered: [],
    cancelled: [],
};

const VISIT_TRANSITIONS = {
    scheduled: ["en_route"],
    en_route: ["arrived"],
    arrived: ["work_started"],
    work_started: ["work_completed"],
    work_completed: [],
};

const VISIT_LABELS = {
    scheduled: "Scheduled",
    en_route: "On the way",
    arrived: "Arrived",
    work_started: "Work started",
    work_completed: "Work completed",
};

function money(value) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(Number(value || 0));
}

function dateLabel(value) {
    if (!value) return "Not scheduled";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Not scheduled";
    return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function StatusPill({ status }) {
    const color = STATUS_COLORS[status] || C.muted;
    return (
        <View style={[styles.statusPill, { backgroundColor: `${color}18` }]}>
            <View style={[styles.statusDot, { backgroundColor: color }]} />
            <Text style={[styles.statusText, { color }]}>
                {STATUS_LABELS[status] || String(status || "Unknown").replaceAll("_", " ")}
            </Text>
        </View>
    );
}

function Metric({ label, value, tint }) {
    return (
        <View style={styles.metricCard}>
            <View style={[styles.metricAccent, { backgroundColor: tint }]} />
            <Text style={styles.metricValue}>{value}</Text>
            <Text style={styles.metricLabel}>{label}</Text>
        </View>
    );
}

function DashboardStat({ label, value, detail, accent, icon }) {
    return (
        <View style={styles.dashboardStat}>
            <View style={styles.dashboardStatTop}>
                <View style={[styles.dashboardStatIcon, { backgroundColor: `${accent}18` }]}>
                    <Text style={[styles.dashboardStatIconText, { color: accent }]}>{icon}</Text>
                </View>
                <View style={[styles.dashboardStatDot, { backgroundColor: accent }]} />
            </View>
            <Text style={styles.dashboardStatValue}>{value}</Text>
            <Text style={styles.dashboardStatLabel}>{label}</Text>
            <Text style={styles.dashboardStatDetail}>{detail}</Text>
        </View>
    );
}

function MiniBarChart({ data }) {
    const max = Math.max(1, ...data.map(item => item.value));
    return (
        <View style={styles.chartBars}>
            {data.map((item, index) => (
                <View key={`${item.label}-${index}`} style={styles.chartColumn}>
                    <Text style={styles.chartBarValue}>{item.value || ""}</Text>
                    <View style={styles.chartBarTrack}>
                        <View style={[styles.chartBarFill, { height: `${Math.max(item.value ? 9 : 3, (item.value / max) * 100)}%` }]} />
                    </View>
                    <Text style={styles.chartDay}>{item.label}</Text>
                </View>
            ))}
        </View>
    );
}

function WorkflowBreakdown({ data, total }) {
    const colors = ["#3F7655", "#D6A34D", "#6489B5", "#8D79B6", "#B9C8B5"];
    return (
        <View style={styles.workflowRows}>
            {data.map((item, index) => (
                <View key={item.label} style={styles.workflowRow}>
                    <View style={styles.workflowLabelRow}>
                        <View style={[styles.workflowDot, { backgroundColor: colors[index % colors.length] }]} />
                        <Text style={styles.workflowLabel}>{item.label}</Text>
                        <Text style={styles.workflowCount}>{item.value}</Text>
                    </View>
                    <View style={styles.workflowTrack}>
                        <View style={[styles.workflowFill, { width: `${total ? (item.value / total) * 100 : 0}%`, backgroundColor: colors[index % colors.length] }]} />
                    </View>
                </View>
            ))}
        </View>
    );
}

function JobCard({ job, onPress }) {
    const isOnSite = job.service_mode === "on_site";
    return (
        <TouchableOpacity activeOpacity={0.85} style={styles.jobCard} onPress={onPress}>
            <View style={styles.jobTopRow}>
                <Text style={styles.jobNumber}>{job.job_number || "Service job"}</Text>
                <StatusPill status={job.status} />
            </View>

            <Text style={styles.deviceName}>
                {[job.device_type, job.brand, job.model].filter(Boolean).join(" · ") || "Device details"}
            </Text>

            <Text style={styles.customerName}>
                {job.customer_name || "Customer"}
                {job.customer_phone ? `  ·  ${job.customer_phone}` : ""}
            </Text>

            <View style={styles.jobMetaRow}>
                <Text style={styles.metaText}>
                    {isOnSite ? "On-site visit" : "Workshop service"}
                </Text>
                <Text style={styles.metaText}>
                    {String(job.priority || "normal").toUpperCase()}
                </Text>
            </View>

            {isOnSite && (
                <Text style={styles.visitText}>
                    Visit: {dateLabel(job.scheduled_visit_at)}
                </Text>
            )}

            <View style={styles.cardFooter}>
                <Text style={styles.costText}>{money(job.estimated_cost)}</Text>
                <View style={styles.viewDetailsButton}><Text style={styles.viewDetails}>View details</Text><Ionicons name="chevron-forward" size={15} color="#3867F0" /></View>
            </View>
        </TouchableOpacity>
    );
}

export default function WorkspaceScreen({ profile, onLogout }) {
    const [activeTab, setActiveTab] = useState("home");
    const [aiAdvisorVisible, setAiAdvisorVisible] = useState(false);
    const [jobs, setJobs] = useState([]);
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedJob, setSelectedJob] = useState(null);
    const [jobHistory, setJobHistory] = useState([]);
    const [detailLoading, setDetailLoading] = useState(false);
    const [savingJob, setSavingJob] = useState(false);
    const [diagnosisDraft, setDiagnosisDraft] = useState("");
    const [repairNotesDraft, setRepairNotesDraft] = useState("");
    const [statusNotesDraft, setStatusNotesDraft] = useState("");
    const [visitNotesDraft, setVisitNotesDraft] = useState("");
    const [visitHistory, setVisitHistory] = useState([]);
    const [filter, setFilter] = useState("all");
    const [jobSearch, setJobSearch] = useState("");
    const [liveLocation, setLiveLocation] = useState(null);
    const [liveLocationError, setLiveLocationError] = useState("");
    const [technicianAddress, setTechnicianAddress] = useState("");

    const role = String(profile?.role || "").toLowerCase();
    const isTechnician = role === "technician";

    const loadWorkspace = useCallback(async (showLoader = true) => {
        if (showLoader) setLoading(true);

        try {
            const [jobsResult, dashboardResult] = await Promise.all([
                fetchMobileJobs({ page: 1, perPage: 50, status: "all" }),
                isTechnician
                    ? fetchTechnicianDashboard().catch(() => null)
                    : Promise.resolve(null),
            ]);

            setJobs(jobsResult.jobs);
            setDashboard(dashboardResult);
        } catch (error) {
            Alert.alert("Unable to load workspace", error.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [isTechnician]);

    useEffect(() => {
        loadWorkspace();
    }, [loadWorkspace]);

    useEffect(() => {
        registerForBizPilotPushNotifications().catch((error) => {
            console.warn("BizPilot push registration skipped:", error?.message || error);
        });
    }, []);



useEffect(() => {
    let subscription = null;
    let isActive = true;
    let sending = false;
    let pollTimer = null;


const readLocation = (response) => {
    if (!response) return null;

    const payload =
        response.live_location ??
        response.data ??
        response;

    if (payload.has_location === false) return null;

    const location = payload.location ?? payload;

    if (
        location.latitude == null ||
        location.longitude == null
    ) {
        return null;
    }

    const latitude = Number(location.latitude);
    const longitude = Number(location.longitude);

    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
    ) {
        return null;
    }

    return {
        latitude,
        longitude,
        accuracy_m: location.accuracy_m != null
            ? Number(location.accuracy_m)
            : null,
        updatedAt: location.last_updated_at || null,
        isTracking:
            payload.is_tracking ??
            location.is_tracking ??
            false,
    };
};


    const loadLatestLocation = async () => {
        try {
            const response = await fetchTechnicianLiveLocation(
                selectedJob.id
            );

            if (!isActive) return;

            const location = readLocation(response);

            setLiveLocation(location);
            setLiveLocationError("");
        } catch (error) {
            if (isActive) {
                setLiveLocationError(error.message);
            }
        }
    };

    const sendCurrentLocation = async (coords) => {
        if (!isActive || sending) return;

        sending = true;

        try {
            const response = await updateTechnicianLiveLocation(
                selectedJob.id,
                {
                    latitude: coords.latitude,
                    longitude: coords.longitude,
                    accuracy_m: coords.accuracy,
                    heading: coords.heading,
                    speed_mps: coords.speed,
                }
            );

            if (!isActive) return;

            const savedLocation = readLocation(response);

            setLiveLocation(
                savedLocation || {
                    latitude: coords.latitude,
                    longitude: coords.longitude,
                    accuracy_m: coords.accuracy,
                    updatedAt: new Date().toISOString(),
                    isTracking: true,
                }
            );

            setLiveLocationError("");
        } catch (error) {
            if (isActive) {
                setLiveLocationError(error.message);
            }
        } finally {
            sending = false;
        }
    };

    const startLiveTracking = async () => {
        if (!selectedJob || selectedJob.service_mode !== "on_site") {
            return;
        }

        // Load the last saved location for every role.
        await loadLatestLocation();

        if (!isActive) return;

        // Owners and managers receive updates from the backend.
        if (!isTechnician) {
            pollTimer = setInterval(() => {
                loadLatestLocation();
            }, 8000);

            return;
        }

        const shouldTrack =
            selectedJob.visit_status === "en_route" &&
            !["delivered", "cancelled"].includes(selectedJob.status);

        if (!shouldTrack) return;

        const permission =
            await Location.requestForegroundPermissionsAsync();

        if (!isActive) return;

        if (permission.status !== "granted") {
            setLiveLocationError(
                "Location permission is required for live tracking."
            );
            return;
        }

        // Get and send an initial GPS position.
        const initialPosition =
            await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
            });

        if (!isActive) return;

        await sendCurrentLocation(initialPosition.coords);

        if (!isActive) return;

        // Continue sending GPS updates while the app is active.
        subscription = await Location.watchPositionAsync(
            {
                accuracy: Location.Accuracy.Balanced,
                timeInterval: 15000,
                distanceInterval: 20,
            },
            async (position) => {
                await sendCurrentLocation(position.coords);
            }
        );
    };

    if (selectedJob?.id) {
        setLiveLocation(null);
        setLiveLocationError("");
        startLiveTracking().catch((error) => {
            if (isActive) {
                setLiveLocationError(error.message);
            }
        });
    } else {
        setLiveLocation(null);
        setLiveLocationError("");
    }

    return () => {
        isActive = false;

        if (subscription) {
            subscription.remove();
        }

        if (pollTimer) {
            clearInterval(pollTimer);
        }
    };
}, [
    isTechnician,
    selectedJob?.id,
    selectedJob?.service_mode,
    selectedJob?.visit_status,
    selectedJob?.status,
]);
useEffect(() => {
    let active = true;

    const loadTechnicianAddress = async () => {
        if (
            !liveLocation?.latitude ||
            !liveLocation?.longitude
        ) {
            setTechnicianAddress("");
            return;
        }

        try {
            const results = await Location.reverseGeocodeAsync({
                latitude: liveLocation.latitude,
                longitude: liveLocation.longitude,
            });

            if (!active) return;

            const place = results?.[0];

            if (!place) {
                setTechnicianAddress("Address unavailable");
                return;
            }

            const address = [
                place.name,
                place.street,
                place.district,
                place.city,
                place.region,
                place.postalCode,
            ]
                .filter(Boolean)
                .filter((value, index, array) =>
                    array.indexOf(value) === index
                )
                .join(", ");

            setTechnicianAddress(
                address || "Address unavailable"
            );
        } catch (error) {
            if (active) {
                setTechnicianAddress("Unable to retrieve address");
            }
        }
    };

    loadTechnicianAddress();

    return () => {
        active = false;
    };
}, [liveLocation?.latitude, liveLocation?.longitude]);

    const onRefresh = () => {
        setRefreshing(true);
        loadWorkspace(false);
    };

    const filteredJobs = useMemo(() => {
        let rows = jobs;
        if (filter === "active") rows = rows.filter(job => !["delivered", "cancelled"].includes(job.status));
        if (filter === "completed") rows = rows.filter(job => job.status === "delivered");
        if (filter === "unassigned") rows = rows.filter(job => !job.assigned_technician_id);
        const query = jobSearch.trim().toLowerCase();
        if (query) rows = rows.filter(job => [job.job_number, job.customer_name, job.customer_phone, job.device_type, job.brand, job.model].filter(Boolean).some(value => String(value).toLowerCase().includes(query)));
        return rows;
    }, [jobs, filter, jobSearch]);

    const counts = useMemo(() => ({
        total: jobs.length,
        active: jobs.filter(job => !["delivered", "cancelled"].includes(job.status)).length,
        completed: jobs.filter(job => job.status === "delivered").length,
        urgent: jobs.filter(job => job.priority === "urgent").length,
    }), [jobs]);

    const weeklyIntake = useMemo(() => {
        const days = Array.from({ length: 7 }, (_, index) => {
            const date = new Date();
            date.setHours(0, 0, 0, 0);
            date.setDate(date.getDate() - (6 - index));
            return { date, label: date.toLocaleDateString("en-IN", { weekday: "short" }), value: 0 };
        });
        jobs.forEach(job => {
            const rawDate = job.created_at || job.createdAt || job.received_at;
            if (!rawDate) return;
            const created = new Date(rawDate);
            if (Number.isNaN(created.getTime())) return;
            created.setHours(0, 0, 0, 0);
            const day = days.find(item => item.date.getTime() === created.getTime());
            if (day) day.value += 1;
        });
        return days;
    }, [jobs]);

    const workflowStats = useMemo(() => {
        const stages = [
            ["Received", "received"], ["Diagnosing", "diagnosing"],
            ["In repair", "in_repair"], ["Waiting parts", "waiting_for_parts"],
            ["Ready / QC", "ready_for_delivery", "quality_check"],
        ];
        return stages.map(([label, ...statuses]) => ({
            label,
            value: jobs.filter(job => statuses.includes(job.status)).length,
        })).filter(item => item.value > 0);
    }, [jobs]);

    const openJob = async (job) => {
        setDetailLoading(true);
        setSelectedJob(job);
        setJobHistory([]);

        try {
            const [details, history] = await Promise.all([
                fetchMobileJob(job.id),
                fetchMobileJobHistory(job.id).catch(() => []),
            ]);
            setSelectedJob(details);
            setJobHistory(history);
            setDiagnosisDraft(details.diagnosis || "");
            setRepairNotesDraft(details.repair_notes || "");
            setStatusNotesDraft("");
            setVisitNotesDraft("");
            const visitRecords = details.service_mode === "on_site"
                ? await fetchTechnicianVisitHistory(job.id).catch(() => [])
                : [];
            setVisitHistory(visitRecords);
        } catch (error) {
            Alert.alert("Job details", error.message);
        } finally {
            setDetailLoading(false);
        }
    };


    const handleNotificationOpen = async (notification) => {
        const metadata = notification?.metadata && typeof notification.metadata === "object"
            ? notification.metadata
            : {};
        const payload = metadata.event_payload && typeof metadata.event_payload === "object"
            ? metadata.event_payload
            : {};
        const category = String(notification?.category || metadata.category || metadata.event_type || "").toLowerCase();
        const entityType = String(notification?.entity_type || metadata.entity_type || payload.entity_type || "").toLowerCase();
        const entityId = notification?.entity_id || metadata.entity_id || payload.entity_id ||
            payload.job_id || payload.service_job_id || payload.expense_id ||
            payload.stock_request_id || payload.reminder_id || null;

        if (entityType === "service_job" || entityType === "job" || category.startsWith("service_job") || category === "job") {
            if (!entityId) {
                Alert.alert("Job notification", "This notification does not contain a job reference.");
                return;
            }
            setActiveTab("jobs");
            await openJob({ id: String(entityId) });
            return;
        }

        if (category.includes("expense") || entityType.includes("expense")) {
            setActiveTab(isTechnician ? "more" : "expenseApprovals");
            if (isTechnician) {
                Alert.alert("Expense update", "Open your expense section from the workspace to view this update.");
            }
            return;
        }

        if (category.includes("stock_request") || category.includes("stock-request") || entityType.includes("stock_request")) {
            setActiveTab(isTechnician ? "requests" : "inventory");
            return;
        }

        if (category.includes("inventory") || category.includes("stock") || entityType.includes("inventory")) {
            setActiveTab(isTechnician ? "requests" : "inventory");
            return;
        }

        if (category.includes("service_reminder") || category.includes("reminder") || entityType.includes("service_reminder")) {
            setActiveTab(isTechnician ? "notifications" : "serviceReminders");
            return;
        }

        if (category.includes("customer") || entityType === "customer") {
            setActiveTab(isTechnician ? "notifications" : "customers");
            return;
        }

        Alert.alert("Notification", "This update does not have a linked screen yet. You can still read its details here.");
    };

    const refreshSelectedJob = async (jobId) => {
        const [details, history] = await Promise.all([
            fetchMobileJob(jobId),
            fetchMobileJobHistory(jobId).catch(() => []),
        ]);
        setSelectedJob(details);
        setJobHistory(history);
        setDiagnosisDraft(details.diagnosis || "");
        setRepairNotesDraft(details.repair_notes || "");
        if (details.service_mode === "on_site") {
            const records = await fetchTechnicianVisitHistory(jobId).catch(() => []);
            setVisitHistory(records);
        }
        await loadWorkspace(false);
    };

    const saveRepairNotes = async () => {
        if (!selectedJob) return;
        setSavingJob(true);
        try {
            await updateMobileJob(selectedJob.id, {
                diagnosis: diagnosisDraft,
                repair_notes: repairNotesDraft,
            });
            await refreshSelectedJob(selectedJob.id);
            Alert.alert("Saved", "Diagnosis and repair notes updated.");
        } catch (error) {
            Alert.alert("Unable to save", error.message);
        } finally {
            setSavingJob(false);
        }
    };

    const changeJobStatus = async (newStatus) => {
        if (!selectedJob) return;
        setSavingJob(true);
        try {
            await updateMobileJob(selectedJob.id, {
                status: newStatus,
                status_notes: statusNotesDraft,
            });
            setStatusNotesDraft("");
            await refreshSelectedJob(selectedJob.id);
            Alert.alert("Updated", `Job status changed to ${STATUS_LABELS[newStatus] || newStatus}.`);
        } catch (error) {
            Alert.alert("Status update failed", error.message);
        } finally {
            setSavingJob(false);
        }
    };

    const changeVisitStatus = async (newStatus) => {
        if (!selectedJob) return;

        setSavingJob(true);

        try {
            // Capture technician GPS separately from the customer's saved destination.
            const permission = await Location.requestForegroundPermissionsAsync();

            if (permission.status !== "granted") {
                throw new Error(
                    "Location permission is required to record this visit update. Enable location access for BizPilot AI and try again."
                );
            }

            const position = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.High,
            });

            const coords = position.coords;

            await updateTechnicianVisitStatus(selectedJob.id, {
                visit_status: newStatus,
                notes: visitNotesDraft,
                technician_latitude: coords.latitude,
                technician_longitude: coords.longitude,
                location_accuracy_m: coords.accuracy,
            });

            setVisitNotesDraft("");
            await refreshSelectedJob(selectedJob.id);

            Alert.alert(
                "Visit updated",
                `${VISIT_LABELS[newStatus] || newStatus} recorded with GPS location.`
            );
        } catch (error) {
            Alert.alert("Visit update failed", error.message);
        } finally {
            setSavingJob(false);
        }
    };

    const closeJob = () => {
        setSelectedJob(null);
        setJobHistory([]);
        setVisitHistory([]);
    };

    if (loading) {
        return (
            <SafeAreaView edges={["top", "left", "right"]} style={styles.center}>
                <ActivityIndicator size="large" color={C.primary} />
                <Text style={styles.loadingText}>Loading your workspace...</Text>
            </SafeAreaView>
        );
    }

    if (selectedJob) {
        return (
            <SafeAreaView edges={["top", "left", "right"]} style={styles.safe}>
                <StatusBar
                    barStyle="dark-content"
                    backgroundColor={C.background}
                    translucent={false}
                />
                <ScrollView contentContainerStyle={styles.detailContainer}>
                    {detailLoading ? (
                        <ActivityIndicator size="large" color={C.primary} />
                    ) : (
                        <>
                            <View style={styles.detailHero}>
                                <View style={styles.detailHeroTop}>
                                    <TouchableOpacity onPress={closeJob} style={styles.detailBackChip}>
                                        <Ionicons name="arrow-back" size={15} color="#FFFFFF" /><Text style={styles.detailBackChipText}>Jobs</Text>
                                    </TouchableOpacity>
                                    <Text style={styles.detailEyebrow}>SERVICE JOB</Text>
                                </View>
                                <Text style={styles.detailJobNumber}>{selectedJob.job_number || "Service job"}</Text>
                                <Text style={styles.detailDeviceTitle}>
                                    {[selectedJob.device_type, selectedJob.brand, selectedJob.model]
                                        .filter(Boolean).join(" · ") || "Device details"}
                                </Text>
                                <View style={styles.detailHeroBottom}>
                                    <StatusPill status={selectedJob.status} />
                                    <Text style={styles.detailPriority}>
                                        {String(selectedJob.priority || "normal").toUpperCase()} PRIORITY
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.detailQuickGrid}>
                                <View style={styles.detailQuickCard}>
                                    <Text style={styles.detailQuickLabel}>ESTIMATED COST</Text>
                                    <Text style={styles.detailQuickValue}>{money(selectedJob.estimated_cost)}</Text>
                                </View>
                                <View style={styles.detailQuickCard}>
                                    <Text style={styles.detailQuickLabel}>SERVICE TYPE</Text>
                                    <Text style={styles.detailQuickValue}>
                                        {selectedJob.service_mode === "on_site" ? "On-site" : "Workshop"}
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.detailCard}>
                                <Text style={styles.detailSectionEyebrow}>CUSTOMER</Text>
                                <Text style={styles.detailCardTitle}>
                                    {selectedJob.customer_name || "Customer details"}
                                </Text>
                                <InfoRow label="Phone number" value={selectedJob.customer_phone} />
                                <InfoRow label="Assigned technician" value={selectedJob.technician_name || "Unassigned"} />
                            </View>

                            <View style={styles.detailCard}>
                                <Text style={styles.detailSectionEyebrow}>DEVICE INFORMATION</Text>
                                <Text style={styles.detailCardTitle}>
                                    {[selectedJob.device_type, selectedJob.brand, selectedJob.model]
                                        .filter(Boolean).join(" · ") || "Device"}
                                </Text>
                                <InfoRow label="Serial number" value={selectedJob.serial_number} />
                                <InfoRow label="IMEI number" value={selectedJob.imei_number} />
                                <InfoRow label="Job category" value={selectedJob.job_category} />
                            </View>

                            <View style={styles.detailCard}>
                                <Text style={styles.detailSectionEyebrow}>SERVICE & VISIT</Text>
                                <Text style={styles.detailCardTitle}>
                                    {selectedJob.service_mode === "on_site" ? "Customer location visit" : "Workshop service"}
                                </Text>
                                <InfoRow label="Expected delivery" value={dateLabel(selectedJob.expected_delivery_at)} />
                                {selectedJob.service_mode === "on_site" && (
                                    <>
                                        <InfoRow label="Customer address" value={selectedJob.service_address} />
                                        <InfoRow label="Scheduled visit" value={dateLabel(selectedJob.scheduled_visit_at)} />
                                        <InfoRow label="Visit status" value={String(selectedJob.visit_status || "not_scheduled").replaceAll("_", " ")} />
                                    </>
                                )}
                            </View>

                            <View style={styles.detailCard}>
                                <Text style={styles.detailSectionEyebrow}>REPAIR DETAILS</Text>
                                <Text style={styles.detailCardTitle}>Reported issue</Text>
                                <Text style={styles.bodyText}>{selectedJob.reported_issue || "No issue description provided."}</Text>
                                <View style={styles.detailDivider} />
                                <Text style={styles.detailCardTitle}>Diagnosis</Text>
                                <Text style={styles.bodyText}>{selectedJob.diagnosis || "Not updated yet"}</Text>
                                <View style={styles.detailDivider} />
                                <Text style={styles.detailCardTitle}>Repair notes</Text>
                                <Text style={styles.bodyText}>{selectedJob.repair_notes || "No repair notes yet"}</Text>
                            </View>

{selectedJob.service_mode === "on_site" &&
 selectedJob.service_latitude != null &&
 selectedJob.service_longitude != null && (
    <View style={styles.detailCard}>
        <Text style={styles.detailSectionEyebrow}>
            CUSTOMER LOCATION
        </Text>

        <Text style={styles.detailCardTitle}>
            Visit location map
        </Text>

        <MapView
            style={styles.serviceMap}
            initialRegion={{
                latitude: Number(selectedJob.service_latitude),
                longitude: Number(selectedJob.service_longitude),
                latitudeDelta: 0.012,
                longitudeDelta: 0.012,
            }}
            showsUserLocation={isTechnician}
            showsMyLocationButton={isTechnician}
            showsCompass
            loadingEnabled
        >
            <Marker
                coordinate={{
                    latitude: Number(selectedJob.service_latitude),
                    longitude: Number(selectedJob.service_longitude),
                }}
                title="Customer location"
                description={selectedJob.service_address || "Service destination"}
                pinColor="green"
            />

            {liveLocation && (
                <Marker
                    coordinate={{
                        latitude: liveLocation.latitude,
                        longitude: liveLocation.longitude,
                    }}
                    title="Technician location"
                    description="Latest reported position"
                    pinColor="blue"
                />
            )}
        </MapView>

        <Text style={styles.mutedText}>
            Green marker: customer destination
        </Text>

        <Text style={styles.mutedText}>
            Blue marker: technician's latest reported location
        </Text>

        <TouchableOpacity
            style={styles.mapButton}
            onPress={() => {
                const url =
                    `https://www.google.com/maps/dir/?api=1&destination=${selectedJob.service_latitude},${selectedJob.service_longitude}`;

                Linking.openURL(url).catch(() =>
                    Alert.alert("Maps", "Unable to open Google Maps.")
                );
            }}
        >
            <Text style={styles.mapButtonText}>
                Open directions in Google Maps
            </Text>
        </TouchableOpacity>
    </View>
)}

                            <View style={styles.detailCard}>
                                <Text style={styles.detailSectionEyebrow}>TECHNICIAN WORK</Text>
                                <Text style={styles.detailCardTitle}>Diagnosis</Text>
                                <TextInput
                                    style={styles.notesInput}
                                    value={diagnosisDraft}
                                    onChangeText={setDiagnosisDraft}
                                    placeholder="Enter your diagnosis..."
                                    placeholderTextColor={C.muted}
                                    multiline
                                    textAlignVertical="top"
                                    maxLength={5000}
                                />
                                <Text style={styles.detailCardTitle}>Repair notes</Text>
                                <TextInput
                                    style={styles.notesInput}
                                    value={repairNotesDraft}
                                    onChangeText={setRepairNotesDraft}
                                    placeholder="Describe the repair work..."
                                    placeholderTextColor={C.muted}
                                    multiline
                                    textAlignVertical="top"
                                    maxLength={5000}
                                />
                                <TouchableOpacity
                                    style={[styles.primaryAction, savingJob && styles.disabledAction]}
                                    disabled={savingJob}
                                    onPress={saveRepairNotes}
                                >
                                    <Text style={styles.primaryActionText}>
                                        {savingJob ? "Saving..." : "Save work notes"}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <View style={styles.detailCard}>
                                <Text style={styles.detailSectionEyebrow}>JOB WORKFLOW</Text>
                                <Text style={styles.detailCardTitle}>Update job status</Text>
                                <Text style={styles.mutedText}>
                                    Available actions follow your business job-status rules.
                                </Text>
                                <TextInput
                                    style={styles.singleLineInput}
                                    value={statusNotesDraft}
                                    onChangeText={setStatusNotesDraft}
                                    placeholder="Optional status note"
                                    placeholderTextColor={C.muted}
                                    maxLength={1000}
                                />
                                <View style={styles.actionWrap}>
                                    {((role === "technician" ? TECHNICIAN_JOB_TRANSITIONS : JOB_TRANSITIONS)[selectedJob.status] || [])
                                        .map(status => (
                                            <TouchableOpacity
                                                key={status}
                                                disabled={savingJob}
                                                style={[styles.statusAction, savingJob && styles.disabledAction]}
                                                onPress={() => changeJobStatus(status)}
                                            >
                                                <Text style={styles.statusActionText}>
                                                    {STATUS_LABELS[status] || status}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    {((role === "technician" ? TECHNICIAN_JOB_TRANSITIONS : JOB_TRANSITIONS)[selectedJob.status] || []).length === 0 && (
                                        <Text style={styles.mutedText}>No further job-status actions are available for this role.</Text>
                                    )}
                                </View>
                            </View>

                            {selectedJob.service_mode === "on_site" && role === "technician" && (
                                <View style={styles.detailCard}>
                                    <Text style={styles.detailSectionEyebrow}>ON-SITE VISIT</Text>
                                    <Text style={styles.detailCardTitle}>
                                        {VISIT_LABELS[selectedJob.visit_status] || "Visit not started"}
                                    </Text>
                                    <Text style={styles.mutedText}>
                                        Follow the scheduled visit sequence. Only the assigned technician can update this visit.
                                    </Text>
                                    <TextInput
                                        style={styles.notesInput}
                                        value={visitNotesDraft}
                                        onChangeText={setVisitNotesDraft}
                                        placeholder="Visit notes (optional)..."
                                        placeholderTextColor={C.muted}
                                        multiline
                                        textAlignVertical="top"
                                        maxLength={2000}
                                    />
                                    <View style={styles.actionWrap}>
                                        {(VISIT_TRANSITIONS[selectedJob.visit_status] || []).map(status => (
                                            <TouchableOpacity
                                                key={status}
                                                disabled={savingJob}
                                                style={[styles.primaryAction, savingJob && styles.disabledAction]}
                                                onPress={() => changeVisitStatus(status)}
                                            >
                                                <Text style={styles.primaryActionText}>
                                                    {VISIT_LABELS[status] || status}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                    <Text style={styles.subSectionTitle}>Visit activity</Text>
                                    {visitHistory.length === 0 ? (
                                        <Text style={styles.mutedText}>No visit updates recorded yet.</Text>
                                    ) : visitHistory.map((item, index) => (
                                        <View key={item.id || index} style={styles.historyItem}>
                                            <Text style={styles.historyTitle}>
                                                {VISIT_LABELS[item.new_status] || item.new_status}
                                            </Text>
                                            {!!item.notes && <Text style={styles.mutedText}>{item.notes}</Text>}
                                            {item.technician_latitude != null && item.technician_longitude != null && (
                                                <Text style={styles.historyLocation}>
                                                    GPS: {Number(item.technician_latitude).toFixed(5)}, {Number(item.technician_longitude).toFixed(5)}
                                                    {item.technician_location_accuracy_m != null
                                                        ? ` · ±${Math.round(Number(item.technician_location_accuracy_m))} m`
                                                        : ""}
                                                </Text>
                                            )}
                                            <Text style={styles.historyDate}>{dateLabel(item.created_at)}</Text>
                                        </View>
                                    ))}
                                </View>
                            )}

{selectedJob.service_mode === "on_site" &&
    selectedJob.visit_status === "en_route" && (
        <View style={styles.liveTrackingCard}>
            <View style={styles.liveTrackingHeader}>
                <View
                    style={[
                        styles.liveTrackingDot,
                        liveLocationError && {
                            backgroundColor: C.danger,
                        },
                        !liveLocation && {
                            backgroundColor: C.amber,
                        },
                    ]}
                />

                <Text style={styles.liveTrackingTitle}>
                    {liveLocationError
                        ? "Location unavailable"
                        : liveLocation
                            ? "Technician location available"
                            : "Waiting for technician location"}
                </Text>
            </View>

            <Text style={styles.liveTrackingText}>
                {isTechnician
                    ? "Your location is shared while you are on this active visit and the app is running."
                    : "Showing the latest location reported by the assigned technician."}
            </Text>

            {liveLocation ? (
                <>

                    {technicianAddress ? (
                        <Text style={styles.liveTrackingCoordinates}>
                            Current place: {technicianAddress}
                        </Text>
                    ) : null}
                    <Text style={styles.liveTrackingCoordinates}>
                        Last updated:{" "}
                        {liveLocation.updatedAt
                            ? dateLabel(liveLocation.updatedAt)
                            : "Recently"}
                    </Text>

                    {liveLocation.accuracy_m != null && (
                        <Text style={styles.mutedText}>
                            GPS accuracy: ±
                            {Math.round(liveLocation.accuracy_m)} m
                        </Text>
                    )}


                </>
            ) : (
                <Text style={styles.liveTrackingCoordinates}>
                    Waiting for GPS coordinates...
                </Text>
            )}

            {!!liveLocationError && (
                <Text style={styles.liveTrackingError}>
                    {liveLocationError}
                </Text>
            )}
        </View>
    )}

                            <View style={styles.detailCard}>
                                <Text style={styles.sectionTitle}>Job history</Text>
                                {jobHistory.length === 0 ? (
                                    <Text style={styles.mutedText}>No history available.</Text>
                                ) : jobHistory.map((item, index) => (
                                    <View key={item.id || index} style={styles.historyItem}>
                                        <Text style={styles.historyTitle}>
                                            {item.old_status ? `${STATUS_LABELS[item.old_status] || item.old_status} → ` : ""}
                                            {STATUS_LABELS[item.new_status] || item.new_status || "Update"}
                                        </Text>
                                        {!!item.notes && <Text style={styles.mutedText}>{item.notes}</Text>}
                                        <Text style={styles.historyDate}>{dateLabel(item.created_at)}</Text>
                                    </View>
                                ))}
                            </View>

                            <JobChecklistCard jobId={selectedJob.id} role={role} />
                            <JobCostingCard jobId={selectedJob.id} isTechnician={isTechnician} />
                            {isTechnician && <TechnicianExpenseCard jobId={selectedJob.id} />}
                        </>
                    )}
                </ScrollView>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView edges={["top", "left", "right"]} style={styles.safe}>
            <StatusBar
                    barStyle="dark-content"
                    backgroundColor={C.background}
                    translucent={false}
                />
            <View style={styles.header}>
                <View style={styles.brandLockup}>
                    <View style={styles.brandMark}>
                        <Text style={styles.brandMarkText}>B</Text>
                    </View>
                    <View>
                        <Text style={styles.brand}>BizPilot <Text style={styles.brandAI}>AI</Text></Text>
                        <Text style={styles.headerSub} numberOfLines={1}>
                            {profile?.business?.business_name || "Business workspace"}
                        </Text>
                    </View>
                </View>

                <NotificationBell
                    onPress={() => setActiveTab("notifications")}
                />
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Open profile"
                    style={styles.avatar}
                    onPress={() => setActiveTab("profile")}
                >
                    <Text style={styles.avatarText}>
                        {(profile?.user?.full_name || "U").slice(0, 1).toUpperCase()}
                    </Text>
                </TouchableOpacity>
            </View>

            {activeTab === "aiAdvisor" && !isTechnician ? (
                <AIAdvisorScreen onBack={() => setActiveTab("more")} />
            ) : activeTab === "requests" && isTechnician ? (
                <StockRequestScreen role={role} />
            ) : activeTab === "inventory" && !isTechnician ? (
                <InventoryScreen />
            ) : activeTab === "communications" && !isTechnician ? (
                <CustomerCommunicationsScreen />
            ) : activeTab === "customers" && !isTechnician ? (
                <CustomerScreen />
            ) : activeTab === "create" && !isTechnician ? (
                <CreateJobScreen
                    onCancel={() => setActiveTab("jobs")}
                    onCreated={async () => {
                        setActiveTab("jobs");
                        await loadWorkspace(false);
                    }}
                />
            ) : activeTab === "team" && !isTechnician ? (
                <TeamScreen />
            ) : activeTab === "expenseApprovals" && !isTechnician ? (
                <ExpenseApprovalsScreen onBack={() => setActiveTab("more")} />
            ) : activeTab === "businessReports" && !isTechnician ? (
                <BusinessReportsScreen onBack={() => setActiveTab("more")} />
            ) : activeTab === "serviceReminders" && !isTechnician ? (
                <ServiceRemindersScreen onBack={() => setActiveTab("more")} />
            ) : activeTab === "notifications" ? (
                <NotificationCenterScreen onBack={() => setActiveTab("more")} onOpenNotification={handleNotificationOpen} />
            ) : activeTab === "notificationSettings" ? (
                <NotificationSettingsScreen onBack={() => setActiveTab("more")} />
            ): activeTab === "more" ? (
                <ScrollView contentContainerStyle={styles.profileScroll} showsVerticalScrollIndicator={false}>
                    <Text style={styles.pageEyebrow}>WORKSPACE / MENU</Text>
                    <Text style={styles.pageTitle}>More</Text>
                    <Text style={styles.welcomeSub}>Additional tools for your business.</Text>
                    {!isTechnician && <MoreMenuItem icon="wallet-outline" title="Expense approvals" description="Review technician expenses" onPress={() => setActiveTab("expenseApprovals")} />}
                    {!isTechnician && <MoreMenuItem icon="bar-chart-outline" title="Business reports" description="Jobs, workflow and inventory insights" onPress={() => setActiveTab("businessReports")} />}
                    {!isTechnician && <MoreMenuItem icon="sparkles-outline" title="AI Business Advisor" description="Open your floating AI business assistant" onPress={() => setAiAdvisorVisible(true)} />}
                    {!isTechnician && <MoreMenuItem icon="calendar-outline" title="Service reminders" description="Customer follow-ups and automatic emails" onPress={() => setActiveTab("serviceReminders")} />}
                    {!isTechnician && <MoreMenuItem icon="mail-outline" title="Messages" description="Customer communication history" onPress={() => setActiveTab("communications")} />}
                    {!isTechnician && <MoreMenuItem icon="people-outline" title="Customers" description="Manage customer records" onPress={() => setActiveTab("customers")} />}
                    {!isTechnician && <MoreMenuItem icon="people-circle-outline" title="Team" description="Manage your team" onPress={() => setActiveTab("team")} />}
                    <MoreMenuItem
                        icon="notifications-outline"
                        title="Notifications"
                        description="Business alerts and updates"
                        onPress={() => setActiveTab("notifications")}
                    />
                    <MoreMenuItem
                        icon="options-outline"
                        title="Notification settings"
                        description="Choose which push alerts you receive"
                        onPress={() => setActiveTab("notificationSettings")}
                    />
                    <MoreMenuItem icon="person-outline" title="Profile" description="Account and business details" onPress={() => setActiveTab("profile")} />
                </ScrollView>
            ) : activeTab === "profile" ? (
                <ScrollView contentContainerStyle={styles.profileScroll} showsVerticalScrollIndicator={false}>
                    <View style={styles.profileHero}>
                        <View style={styles.profileHeroGlow} />
                        <View style={styles.profileAvatar}><Text style={styles.profileAvatarText}>{(profile?.user?.full_name || "U").slice(0, 1).toUpperCase()}</Text></View>
                        <Text style={styles.profileName}>{profile?.user?.full_name || "User"}</Text>
                        <Text style={styles.profileBusiness}>{profile?.business?.business_name || "BizPilot workspace"}</Text>
                        <View style={styles.profileRolePill}><View style={styles.profileRoleDot} /><Text style={styles.roleBadge}>{role.toUpperCase()} ACCOUNT</Text></View>
                    </View>
                    <View style={styles.profileSectionHead}><Text style={styles.profileSectionTitle}>Account details</Text><Text style={styles.profileSectionHint}>YOUR INFORMATION</Text></View>
                    <View style={styles.profileInfoCard}>
                        <InfoRow label="Full name" value={profile?.user?.full_name} />
                        <InfoRow label="Email address" value={profile?.user?.email} />
                        <InfoRow label="Phone number" value={profile?.user?.phone} />
                    </View>
                    <View style={styles.profileSectionHead}><Text style={styles.profileSectionTitle}>Business workspace</Text><Text style={styles.profileSectionHint}>ORGANIZATION</Text></View>
                    <View style={styles.profileInfoCard}>
                        <InfoRow label="Business name" value={profile?.business?.business_name} />
                        <InfoRow label="Business type" value={profile?.business?.business_type} />
                        <InfoRow label="Access role" value={role} />
                    </View>
                    <View style={styles.profileSecurityNote}><Text style={styles.profileSecurityIcon}>✓</Text><View style={{flex:1}}><Text style={styles.profileSecurityTitle}>Your workspace is protected</Text><Text style={styles.profileSecurityText}>Your account access is managed by your business role.</Text></View></View>
                    <TouchableOpacity style={styles.logoutButton} onPress={onLogout} activeOpacity={0.85}><Text style={styles.logoutIcon}>↗</Text><Text style={styles.logoutText}>Log out of BizPilot</Text></TouchableOpacity>
                </ScrollView>
            ) : (
                <FlatList
                    key={activeTab}
                    data={activeTab === "home" ? [] : filteredJobs}
                    keyExtractor={(item) => String(item.id)}
                    renderItem={({ item }) => (
                        <JobCard job={item} onPress={() => openJob(item)} />
                    )}
                    ListHeaderComponent={
                        <View>
                            {activeTab === "home" ? (
                                <>
                                    <View style={styles.dashboardHero}>
                                        <View style={styles.dashboardHeroTop}>
                                            <View style={styles.liveBadge}><View style={styles.liveBadgeDot} /><Text style={styles.liveBadgeText}>LIVE OVERVIEW</Text></View>
                                            <Text style={styles.dashboardHeroDate}>{new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</Text>
                                        </View>
                                        <Text style={styles.dashboardGreeting}>Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, {profile?.user?.full_name?.split(" ")[0] || "there"}</Text>
                                        <Text style={styles.dashboardHeroSub}>{isTechnician ? "Your service workload, all in one place." : "A clear view of how your service business is running."}</Text>
                                        <View style={styles.heroBottomRow}>
                                            <View><Text style={styles.heroBigNumber}>{counts.active}</Text><Text style={styles.heroMetricCaption}>JOBS IN PROGRESS</Text></View>
                                            <View style={styles.heroDivider} />
                                            <View><Text style={styles.heroBigNumber}>{counts.completed}</Text><Text style={styles.heroMetricCaption}>DELIVERED</Text></View>
                                            <View style={styles.heroOrb}><Text style={styles.heroOrbText}>BP</Text></View>
                                        </View>
                                    </View>

                                    <View style={styles.dashboardSectionHeading}>
                                        <View><Text style={styles.dashboardEyebrow}>AT A GLANCE</Text><Text style={styles.dashboardSectionTitle}>Business performance</Text></View>
                                        <Text style={styles.dashboardPeriod}>ALL JOBS</Text>
                                    </View>
                                    <View style={styles.dashboardStatsGrid}>
                                        <DashboardStat label="Total jobs" value={counts.total} detail="All received" accent="#3867F0" icon="▦" />
                                        <DashboardStat label="Active jobs" value={counts.active} detail="Currently open" accent="#D89A35" icon="◷" />
                                        <DashboardStat label="Completed" value={counts.completed} detail="Successfully delivered" accent="#3867F0" icon="✓" />
                                        <DashboardStat label="Urgent" value={counts.urgent} detail="Needs attention" accent="#D36B70" icon="!" />
                                    </View>

                                    <View style={styles.chartCard}>
                                        <View style={styles.chartCardHeader}>
                                            <View><Text style={styles.dashboardEyebrow}>JOB ACTIVITY</Text><Text style={styles.chartTitle}>New jobs this week</Text></View>
                                            <View style={styles.chartPeriodPill}><Text style={styles.chartPeriodText}>7 DAYS</Text></View>
                                        </View>
                                        <MiniBarChart data={weeklyIntake} />
                                        <Text style={styles.chartFootnote}>Based on job creation dates available in your workspace.</Text>
                                    </View>

                                    <View style={styles.chartCard}>
                                        <View style={styles.chartCardHeader}>
                                            <View><Text style={styles.dashboardEyebrow}>WORKFLOW HEALTH</Text><Text style={styles.chartTitle}>Jobs by stage</Text></View>
                                            <Text style={styles.workflowTotal}>{counts.total} <Text style={styles.workflowTotalLabel}>TOTAL</Text></Text>
                                        </View>
                                        {workflowStats.length ? <WorkflowBreakdown data={workflowStats} total={counts.total} /> : <Text style={styles.chartEmpty}>Your job-stage breakdown will appear here when jobs are added.</Text>}
                                    </View>

                                    {!isTechnician && (
                                        <View style={styles.actionSection}>
                                            <View style={styles.dashboardSectionHeading}><View><Text style={styles.dashboardEyebrow}>SHORTCUTS</Text><Text style={styles.dashboardSectionTitle}>Move work forward</Text></View></View>
                                            <View style={styles.dashboardActions}>
                                                <TouchableOpacity style={styles.dashboardActionPrimary} onPress={() => setActiveTab("create")} activeOpacity={0.85}>
                                                    <View style={styles.actionIconLight}><Text style={styles.actionIconLightText}>＋</Text></View>
                                                    <Text style={styles.actionTitleLight}>Create new job</Text>
                                                    <Text style={styles.actionSubLight}>Register a service request</Text>
                                                    <Text style={styles.actionArrowLight}>↗</Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity style={styles.dashboardActionSecondary} onPress={() => setActiveTab("team")} activeOpacity={0.85}>
                                                    <View style={styles.actionIconGreen}><Text style={styles.actionIconGreenText}>♙</Text></View>
                                                    <Text style={styles.actionTitleDark}>Manage team</Text>
                                                    <Text style={styles.actionSubDark}>Technicians & access</Text>
                                                    <Text style={styles.actionArrowDark}>↗</Text>
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                    )}

                                    <View style={styles.sectionHeader}>
                                        <Text style={styles.sectionTitle}>Recent service jobs</Text>
                                        <TouchableOpacity onPress={() => setActiveTab("jobs")}>
                                            <Text style={styles.linkText}>View all</Text>
                                        </TouchableOpacity>
                                    </View>
                                    {jobs.slice(0, 3).map(job => (
                                        <JobCard key={job.id} job={job} onPress={() => openJob(job)} />
                                    ))}
                                    {jobs.length === 0 && <EmptyState message="No service jobs assigned yet." />}
                                </>
                            ) : (
                                <>
                                    <View style={styles.jobsHeadingRow}><View style={{flex:1}}><Text style={styles.pageEyebrow}>WORKSPACE / OPERATIONS</Text><Text style={styles.pageTitle}>Service jobs</Text><Text style={styles.welcomeSub}>Track every repair and service request.</Text></View><View style={styles.jobsCountBadge}><Text style={styles.jobsCountValue}>{filteredJobs.length}</Text><Text style={styles.jobsCountLabel}>JOBS</Text></View></View>
                                    <View style={styles.jobSearchWrap}><Text style={styles.jobSearchIcon}>⌕</Text><TextInput value={jobSearch} onChangeText={setJobSearch} placeholder="Search job, customer or device" placeholderTextColor="#91A095" style={styles.jobSearchInput} returnKeyType="search" /></View>
                                    <View style={styles.filterRow}>
                                        {[
                                            ["all", "All"],
                                            ["active", "Active"],
                                            ["completed", "Completed"],
                                            ...(!isTechnician ? [["unassigned", "Unassigned"]] : []),
                                        ].map(([value, label]) => (
                                            <TouchableOpacity
                                                key={value}
                                                onPress={() => setFilter(value)}
                                                style={[styles.filterChip, filter === value && styles.filterChipActive]}
                                            >
                                                <Text style={[styles.filterText, filter === value && styles.filterTextActive]}>{label}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </>
                            )}
                        </View>
                    }
                    ListEmptyComponent={activeTab === "jobs" ? <EmptyState message="No service jobs found for this filter." /> : null}
                    contentContainerStyle={styles.listContent}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
                />
            )}

            {!isTechnician && activeTab !== "aiAdvisor" && (
                <TouchableOpacity
                    activeOpacity={0.88}
                    style={styles.aiFloatingButton}
                    onPress={() => setAiAdvisorVisible(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Open BizPilot AI assistant"
                >
                    <View style={styles.aiFloatingIcon}>
                        <Ionicons name="sparkles" size={17} color="#FFFFFF" />
                    </View>
                    <Text style={styles.aiFloatingText}>Ask BizPilot</Text>
                    <View style={styles.aiOnlineDot} />
                </TouchableOpacity>
            )}

            <Modal
                visible={aiAdvisorVisible && !isTechnician}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setAiAdvisorVisible(false)}
            >
                <View style={styles.aiModalBackdrop}>
                    <TouchableOpacity
                        style={styles.aiModalDismissArea}
                        activeOpacity={1}
                        onPress={() => setAiAdvisorVisible(false)}
                        accessibilityRole="button"
                        accessibilityLabel="Close AI assistant"
                    />
                    <View style={styles.aiModalSheet}>
                        <AIAdvisorScreen onBack={() => setAiAdvisorVisible(false)} />
                    </View>
                </View>
            </Modal>

            <View style={styles.bottomNav}>
                <BottomTab icon="home-outline" label="Home" active={activeTab === "home"} onPress={() => setActiveTab("home")} />
                <BottomTab icon="briefcase-outline" label="Jobs" active={activeTab === "jobs"} onPress={() => setActiveTab("jobs")} />
                {!isTechnician ? (
                    <BottomTab icon="cube-outline" label="Stock" active={activeTab === "inventory"} onPress={() => setActiveTab("inventory")} />
                ) : (
                    <BottomTab icon="cube-outline" label="Requests" active={activeTab === "requests"} onPress={() => setActiveTab("requests")} />
                )}
                {!isTechnician && <BottomTab icon="add" label="Create" active={activeTab === "create"} onPress={() => setActiveTab("create")} prominent />}
                <BottomTab icon="grid-outline" label="More" active={["more", "communications", "customers", "team", "profile", "expenseApprovals", "businessReports", "aiAdvisor", "notifications", "notificationSettings"].includes(activeTab)} onPress={() => setActiveTab("more")} />
            </View>
        </SafeAreaView>
    );
}


function InfoRow({ label, value }) {
    return (
        <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{label}</Text>
            <Text style={styles.infoValue}>{value || "—"}</Text>
        </View>
    );
}

function Tab({ label, active, onPress }) {
    return (
        <TouchableOpacity onPress={onPress} style={[styles.tab, active && styles.tabActive]}>
            <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
        </TouchableOpacity>
    );
}

function MoreMenuItem({ icon, title, description, onPress }) {
    return (
        <TouchableOpacity style={styles.moreMenuItem} onPress={onPress} activeOpacity={0.8}>
            <View style={styles.moreMenuIcon}><Ionicons name={icon} size={21} color="#3867F0" /></View>
            <View style={styles.moreMenuText}><Text style={styles.moreMenuItemTitle}>{title}</Text><Text style={styles.moreMenuItemDescription}>{description}</Text></View>
            <Ionicons name="chevron-forward" size={18} color="#98A4B8" />
        </TouchableOpacity>
    );
}

function BottomTab({ icon, label, active, onPress, prominent }) {
    const iconColor = prominent ? "#FFFFFF" : active ? "#3867F0" : "#8491A7";
    return (
        <TouchableOpacity onPress={onPress} style={[styles.bottomTab, prominent && styles.bottomTabCreate]} accessibilityRole="button" accessibilityState={{ selected: active }} activeOpacity={0.78}>
            <View style={[styles.bottomIconWrap, active && styles.bottomIconActive, prominent && styles.bottomIconProminent]}>
                <Ionicons name={icon} size={prominent ? 25 : 22} color={iconColor} />
            </View>
            <Text style={[styles.bottomLabel, active && styles.bottomLabelActive, prominent && styles.bottomLabelCreate]}>{label}</Text>
            {active && !prominent && <View style={styles.bottomActiveDot} />}
        </TouchableOpacity>
    );
}

function EmptyState({ message }) {
    return (
        <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Nothing here yet</Text>
            <Text style={styles.mutedText}>{message}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: "#F3F6FC" },
    center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.background },
    loadingText: { marginTop: 12, color: C.muted },

    header: {
        paddingHorizontal: 20, paddingTop: 12, paddingBottom: 18, minHeight: 82,
        flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    },
    brandLockup: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
    brandMark: {
        width: 46, height: 46, borderRadius: 15, backgroundColor: C.primary,
        alignItems: "center", justifyContent: "center",
        shadowColor: C.forest, shadowOpacity: 0.16, shadowRadius: 9,
        shadowOffset: { width: 0, height: 4 }, elevation: 3,
    },
    brandMarkText: { color: "#FFFFFF", fontSize: 24, fontWeight: "900" },
    brand: { color: C.dark, fontSize: 23, fontWeight: "900", letterSpacing: -0.8 },
    brandAI: { color: C.primary, fontWeight: "700" },
    headerSub: { color: C.muted, marginTop: 3, fontSize: 12, maxWidth: 230 },
    avatar: {
        width: 44, height: 44, borderRadius: 16, backgroundColor: "#E8EEFF",
        borderWidth: 1, borderColor: "#D8E2FF", alignItems: "center", justifyContent: "center",
    },
    avatarText: { color: C.dark, fontSize: 17, fontWeight: "800" },

    tabs: { flexDirection: "row", marginHorizontal: 18, marginBottom: 3, padding: 4, backgroundColor: "#EEF3FC", borderRadius: 14, borderWidth: 1, borderColor: C.border },
    tab: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 12, borderRadius: 11 },
    tabActive: { backgroundColor: C.surface, elevation: 2, shadowColor: "#24382B", shadowOpacity: 0.07, shadowRadius: 5, shadowOffset: { width: 0, height: 2 } },
    tabText: { color: "#7C887D", fontWeight: "700", fontSize: 12 },
    tabTextActive: { color: C.primaryDark },

    listContent: { paddingHorizontal: 17, paddingTop: 8, paddingBottom: 30, backgroundColor: "#F3F6FC" },
    welcomePanel: {
        backgroundColor: C.forest || "#14243A", borderRadius: 24, padding: 21,
        marginBottom: 17, minHeight: 150, flexDirection: "row",
        alignItems: "center", justifyContent: "space-between", overflow: "hidden",
        shadowColor: "#14243A", shadowOpacity: 0.16, shadowRadius: 15,
        shadowOffset: { width: 0, height: 7 }, elevation: 4,
    },
    welcomeCopy: { flex: 1, paddingRight: 8 },
    welcomeEyebrow: { color: "#C7DCC8", fontSize: 10, fontWeight: "900", letterSpacing: 1.5, marginBottom: 10 },
    welcome: { color: "#FFFFFF", fontSize: 23, fontWeight: "900", letterSpacing: -0.7 },
    welcomeSub: { color: "#D5E1D5", fontSize: 13, marginTop: 7, lineHeight: 19 },
    welcomeMark: {
        width: 62, height: 62, borderRadius: 21, backgroundColor: "#DDE9D9",
        alignItems: "center", justifyContent: "center",
    },
    welcomeMarkText: { color: C.primaryDark, fontSize: 32, fontWeight: "900" },

    metricsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 11, marginBottom: 19 },
    metricCard: {
        width: "48%", flexGrow: 1, backgroundColor: C.surface, borderRadius: 19,
        padding: 16, borderWidth: 1, borderColor: "#E8EEFF", minHeight: 122,
        justifyContent: "center", shadowColor: "#1C2B43", shadowOpacity: 0.055,
        shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2,
    },
    metricAccent: { width: 31, height: 5, borderRadius: 5, marginBottom: 13 },
    metricValue: { color: C.forest || C.dark, fontSize: 31, fontWeight: "900", letterSpacing: -0.8 },
    metricLabel: { color: "#788579", fontSize: 12, marginTop: 5, fontWeight: "600" },

    dashboardHero: { backgroundColor: "#14243A", borderRadius: 27, padding: 21, marginBottom: 23, overflow: "hidden", shadowColor: "#14243A", shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
    dashboardHeroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    liveBadge: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
    liveBadgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#9ED7A8", marginRight: 7 },
    liveBadgeText: { color: "#D6E8D8", fontSize: 9, fontWeight: "900", letterSpacing: 1.1 },
    dashboardHeroDate: { color: "#C7D5F4", fontSize: 11, fontWeight: "700" },
    dashboardGreeting: { color: "#FFFFFF", fontSize: 25, fontWeight: "900", letterSpacing: -0.8, marginTop: 22 },
    dashboardHeroSub: { color: "#C7D5F4", fontSize: 12, lineHeight: 18, marginTop: 6 },
    heroBottomRow: { flexDirection: "row", alignItems: "center", marginTop: 24, paddingTop: 17, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.16)" },
    heroBigNumber: { color: "#FFFFFF", fontSize: 27, fontWeight: "900" },
    heroMetricCaption: { color: "#B8CEBD", fontSize: 8, fontWeight: "900", letterSpacing: 1, marginTop: 3 },
    heroDivider: { width: 1, height: 37, backgroundColor: "rgba(255,255,255,0.2)", marginHorizontal: 24 },
    heroOrb: { marginLeft: "auto", width: 48, height: 48, borderRadius: 17, backgroundColor: "#DCE9D9", alignItems: "center", justifyContent: "center", transform: [{ rotate: "-8deg" }] },
    heroOrbText: { color: "#14243A", fontSize: 15, fontWeight: "900" },
    dashboardSectionHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 13, marginTop: 2 },
    dashboardEyebrow: { color: "#7D8AA1", fontSize: 9, fontWeight: "900", letterSpacing: 1.4, marginBottom: 5 },
    dashboardSectionTitle: { color: "#14243A", fontSize: 18, fontWeight: "900", letterSpacing: -0.45 },
    dashboardPeriod: { color: "#7D8AA1", fontSize: 9, fontWeight: "900", letterSpacing: 1 },
    dashboardStatsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginBottom: 19 },
    dashboardStat: { width: "48.2%", backgroundColor: "#FFFFFF", borderRadius: 19, padding: 15, marginBottom: 11, borderWidth: 1, borderColor: "#E8EEFF", minHeight: 137, shadowColor: "#14243A", shadowOpacity: 0.035, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
    dashboardStatTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
    dashboardStatIcon: { width: 31, height: 31, borderRadius: 11, alignItems: "center", justifyContent: "center" },
    dashboardStatIconText: { fontSize: 16, fontWeight: "900" },
    dashboardStatDot: { width: 6, height: 6, borderRadius: 3 },
    dashboardStatValue: { color: "#1F3B2A", fontSize: 28, fontWeight: "900", letterSpacing: -0.7 },
    dashboardStatLabel: { color: "#354B3B", fontSize: 12, fontWeight: "800", marginTop: 2 },
    dashboardStatDetail: { color: "#8A978C", fontSize: 9, marginTop: 5 },
    chartCard: { backgroundColor: "#FFFFFF", borderRadius: 21, padding: 17, marginBottom: 14, borderWidth: 1, borderColor: "#E8EEFF", shadowColor: "#14243A", shadowOpacity: 0.035, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
    chartCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
    chartTitle: { color: "#14243A", fontSize: 16, fontWeight: "900", letterSpacing: -0.3 },
    chartPeriodPill: { backgroundColor: "#F1F5FC", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
    chartPeriodText: { color: "#58745D", fontSize: 8, fontWeight: "900", letterSpacing: 1 },
    chartBars: { height: 132, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-around", paddingTop: 6 },
    chartColumn: { flex: 1, alignItems: "center", height: "100%", justifyContent: "flex-end" },
    chartBarValue: { color: "#718477", fontSize: 9, fontWeight: "800", height: 14 },
    chartBarTrack: { height: 91, width: 19, backgroundColor: "#F1F5FC", borderRadius: 7, justifyContent: "flex-end", overflow: "hidden", marginTop: 4 },
    chartBarFill: { width: "100%", backgroundColor: "#4E805C", borderRadius: 7, minHeight: 3 },
    chartDay: { color: "#849187", fontSize: 9, fontWeight: "700", marginTop: 8 },
    chartFootnote: { color: "#98A398", fontSize: 9, marginTop: 12 },
    workflowTotal: { color: "#14243A", fontSize: 17, fontWeight: "900" },
    workflowTotalLabel: { color: "#8B98AE", fontSize: 8, letterSpacing: 0.8 },
    workflowRows: { gap: 13 },
    workflowRow: { gap: 7 },
    workflowLabelRow: { flexDirection: "row", alignItems: "center" },
    workflowDot: { width: 7, height: 7, borderRadius: 4, marginRight: 8 },
    workflowLabel: { color: "#536457", fontSize: 11, fontWeight: "700", flex: 1 },
    workflowCount: { color: "#263D2D", fontSize: 11, fontWeight: "900" },
    workflowTrack: { height: 7, borderRadius: 5, backgroundColor: "#F1F5FC", overflow: "hidden" },
    workflowFill: { height: "100%", borderRadius: 5 },
    chartEmpty: { color: "#879489", fontSize: 11, lineHeight: 17, paddingVertical: 7 },
    actionSection: { marginTop: 5, marginBottom: 20 },
    dashboardActions: { flexDirection: "row", gap: 11 },
    dashboardActionPrimary: { flex: 1, minHeight: 142, borderRadius: 19, padding: 14, backgroundColor: "#3867F0", overflow: "hidden" },
    dashboardActionSecondary: { flex: 1, minHeight: 142, borderRadius: 19, padding: 14, backgroundColor: "#E8EEFF", overflow: "hidden" },
    actionIconLight: { width: 31, height: 31, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
    actionIconLightText: { color: "#FFFFFF", fontSize: 21, fontWeight: "700" },
    actionIconGreen: { width: 31, height: 31, borderRadius: 10, backgroundColor: "#D3E2CF", alignItems: "center", justifyContent: "center" },
    actionIconGreenText: { color: "#3867F0", fontSize: 17, fontWeight: "900" },
    actionTitleLight: { color: "#FFFFFF", fontSize: 13, fontWeight: "900", marginTop: 15 },
    actionSubLight: { color: "#D2E2D4", fontSize: 9, marginTop: 5 },
    actionArrowLight: { color: "#FFFFFF", fontSize: 17, position: "absolute", right: 14, bottom: 12 },
    actionTitleDark: { color: "#14243A", fontSize: 13, fontWeight: "900", marginTop: 15 },
    actionSubDark: { color: "#7D8AA1", fontSize: 9, marginTop: 5 },
    actionArrowDark: { color: "#3867F0", fontSize: 17, position: "absolute", right: 14, bottom: 12 },

    sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 13, marginTop: 5 },
    sectionTitle: { color: C.text, fontSize: 18, fontWeight: "900", marginBottom: 12, letterSpacing: -0.4 },
    linkText: { color: C.primary, fontWeight: "800", fontSize: 13 },

    jobCard: {
        backgroundColor: C.surface, borderRadius: 20, padding: 17,
        borderWidth: 1, borderColor: "#E4EAE1", marginBottom: 13,
        shadowColor: "#1C2B43", shadowOpacity: 0.055, shadowRadius: 11,
        shadowOffset: { width: 0, height: 4 }, elevation: 2,
    },
    jobTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    jobNumber: { color: C.primary, fontWeight: "900", fontSize: 12, flexShrink: 1, letterSpacing: 0.2 },
    statusPill: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
    statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
    statusText: { fontSize: 10, fontWeight: "800" },
    deviceName: { color: C.text, fontSize: 16, fontWeight: "800", marginTop: 14, letterSpacing: -0.2 },
    customerName: { color: C.muted, fontSize: 12, marginTop: 6 },
    jobMetaRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 15 },
    metaText: { color: C.muted, fontSize: 10, fontWeight: "800", letterSpacing: 0.4 },
    visitText: { color: C.amber, fontSize: 11, marginTop: 10, fontWeight: "700" },
    cardFooter: { borderTopWidth: 1, borderTopColor: "#E9EDE7", marginTop: 14, paddingTop: 13, flexDirection: "row", justifyContent: "space-between" },
    costText: { color: C.dark, fontWeight: "900", fontSize: 14 },
    viewDetails: { color: "#3867F0", fontWeight: "800", fontSize: 11 },
    viewDetailsButton: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#EEF3FF", borderRadius: 12, paddingHorizontal: 11, paddingVertical: 8 },

    pageTitle: { color: C.text, fontSize: 25, fontWeight: "900", marginTop: 12, letterSpacing: -0.6 },
    filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 15, marginTop: 12 },
    filterChip: { borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, paddingHorizontal: 15, paddingVertical: 9, borderRadius: 20 },
    filterChipActive: { backgroundColor: C.primary, borderColor: C.primary },
    filterText: { color: C.muted, fontWeight: "700", fontSize: 11 },
    filterTextActive: { color: "#FFFFFF" },
    emptyState: { backgroundColor: C.surface, padding: 25, borderRadius: 18, alignItems: "center", borderWidth: 1, borderColor: C.border, marginTop: 8 },
    emptyTitle: { color: C.text, fontWeight: "800", fontSize: 16, marginBottom: 6 },
    mutedText: { color: C.muted, fontSize: 12, lineHeight: 18 },

    aiFloatingButton: {
        position: "absolute",
        right: 18,
        bottom: 88,
        zIndex: 30,
        elevation: 18,
        minHeight: 48,
        paddingLeft: 10,
        paddingRight: 15,
        borderRadius: 26,
        backgroundColor: C.primary,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: C.primary,
        shadowOpacity: 0.28,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 5 },
    },
    aiFloatingIcon: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: "rgba(255,255,255,0.18)",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 8,
    },
    aiFloatingText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
    aiOnlineDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: "#65E6B2",
        marginLeft: 8,
    },
    aiModalBackdrop: {
        flex: 1,
        backgroundColor: "rgba(13, 25, 20, 0.48)",
        justifyContent: "flex-end",
        paddingTop: 28,
    },
    aiModalDismissArea: { flex: 1 },
    aiModalSheet: {
        height: "88%",
        width: "100%",
        overflow: "hidden",
        borderTopLeftRadius: 25,
        borderTopRightRadius: 25,
        backgroundColor: C.background,
        borderWidth: 1,
        borderColor: C.border,
    },

    bottomNav: {
        flexDirection: "row", alignItems: "center", justifyContent: "space-around",
        backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#DDE5F2",
        paddingTop: 9, paddingBottom: 7, paddingHorizontal: 5,
        shadowColor: "#14243A", shadowOpacity: 0.06, shadowRadius: 12,
        shadowOffset: { width: 0, height: -4 }, elevation: 12,
    },
    bottomTab: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 57 },
    bottomIconWrap: { width: 38, height: 34, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    bottomIconActive: { backgroundColor: "#E8EEFF" },
    bottomIconProminent: {
        width: 48, height: 43, backgroundColor: C.primary, borderRadius: 15,
        marginTop: -17, elevation: 5, shadowColor: C.forest,
        shadowOpacity: 0.2, shadowRadius: 7, shadowOffset: { width: 0, height: 4 },
    },
    bottomIcon: { color: "#77849A", fontSize: 22, fontWeight: "800" },
    bottomIconSelected: { color: "#FFFFFF" },
    bottomLabel: { color: "#77849A", fontSize: 10, fontWeight: "700", marginTop: 3 },
    bottomLabelActive: { color: C.primaryDark, fontWeight: "900" },

    quickActions: { flexDirection: "row", gap: 11, marginBottom: 21 },
    quickAction: {
        flex: 1, backgroundColor: C.surface, borderWidth: 1, borderColor: "#DDE5F2",
        borderRadius: 18, paddingVertical: 16, paddingHorizontal: 13,
        alignItems: "center", shadowColor: "#1C2B43", shadowOpacity: 0.04,
        shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1,
    },
    quickActionIcon: { color: C.primary, fontSize: 25, fontWeight: "800" },
    quickActionText: { color: C.primaryDark, fontSize: 12, fontWeight: "800", marginTop: 7 },

    profileScroll: { padding: 18, paddingBottom: 28, flexGrow: 1 },
    profileHero: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 22, padding: 24, alignItems: "center", marginBottom: 14 },
    profileInfoCard: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 18, paddingHorizontal: 15 },
    profileContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
    profileAvatar: { width: 80, height: 80, borderRadius: 27, backgroundColor: "#E8EEFF", alignItems: "center", justifyContent: "center", marginBottom: 15 },
    profileAvatarText: { color: C.dark, fontSize: 32, fontWeight: "900" },
    profileName: { color: C.text, fontSize: 22, fontWeight: "900" },
    profileBusiness: { color: C.muted, marginTop: 6 },
    roleBadge: { color: C.primary, backgroundColor: C.sage, borderRadius: 20, overflow: "hidden", paddingHorizontal: 14, paddingVertical: 8, marginTop: 14, fontSize: 11, fontWeight: "800" },
    logoutButton: { marginTop: 28, backgroundColor: "#FCE9E7", paddingVertical: 14, paddingHorizontal: 30, borderRadius: 13 },
    logoutText: { color: C.danger, fontWeight: "800" },

    detailContainer: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 40 },
    detailHero: { backgroundColor: C.dark, borderRadius: 22, padding: 19, marginBottom: 12 },
    detailHeroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    detailBackChip: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "rgba(255,255,255,0.14)", borderRadius: 20, paddingHorizontal: 13, paddingVertical: 9 },
    detailBackChipText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
    detailEyebrow: { color: "#D4E2D5", fontSize: 9, fontWeight: "900", letterSpacing: 1.4 },
    detailJobNumber: { color: "#FFFFFF", fontSize: 24, fontWeight: "900", marginTop: 20 },
    detailDeviceTitle: { color: "#D8E3D9", fontSize: 14, marginTop: 6 },
    detailHeroBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 18 },
    detailPriority: { color: "#E0E9E1", fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
    detailQuickGrid: { flexDirection: "row", gap: 10, marginBottom: 2 },
    detailQuickCard: { flex: 1, backgroundColor: C.surface, borderRadius: 17, padding: 15, borderWidth: 1, borderColor: C.border },
    detailQuickLabel: { color: C.muted, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
    detailQuickValue: { color: C.dark, fontSize: 16, fontWeight: "900", marginTop: 8 },
    detailCard: { backgroundColor: C.surface, borderRadius: 18, padding: 17, borderWidth: 1, borderColor: C.border, marginTop: 13 },
    detailSectionEyebrow: { color: C.primary, fontSize: 9, fontWeight: "900", letterSpacing: 1.1, marginBottom: 8 },
    detailCardTitle: { color: C.text, fontSize: 15, fontWeight: "800", marginBottom: 8 },
    detailDivider: { height: 1, backgroundColor: C.border, marginVertical: 13 },
    notesInput: { minHeight: 92, borderWidth: 1, borderColor: C.border, backgroundColor: "#FFFFFF", borderRadius: 13, padding: 13, color: C.text, fontSize: 13, lineHeight: 19, marginBottom: 13 },
    singleLineInput: { minHeight: 46, borderWidth: 1, borderColor: C.border, backgroundColor: "#FFFFFF", borderRadius: 12, paddingHorizontal: 13, color: C.text, fontSize: 12, marginTop: 12, marginBottom: 12 },
    primaryAction: { backgroundColor: C.primary, borderRadius: 13, paddingHorizontal: 16, paddingVertical: 13, alignItems: "center", justifyContent: "center", marginTop: 4 },
    primaryActionText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
    statusAction: { backgroundColor: C.sage, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 11, marginRight: 7, marginBottom: 8 },
    statusActionText: { color: C.primaryDark, fontSize: 11, fontWeight: "800" },
    actionWrap: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginTop: 10, gap: 7 },
    disabledAction: { opacity: 0.55 },
    infoRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
    infoLabel: { color: C.muted, fontSize: 11, marginBottom: 4 },
    infoValue: { color: C.text, fontSize: 13, fontWeight: "600" },
    bodyText: { color: C.muted, fontSize: 13, lineHeight: 21, marginTop: 2 },
    subSectionTitle: { color: C.text, fontSize: 13, fontWeight: "800", marginTop: 16, marginBottom: 6 },
    mapButton: { backgroundColor: C.sage, borderRadius: 13, padding: 14, marginTop: 13, alignItems: "center" },
    mapButtonText: { color: C.primaryDark, fontWeight: "800" },
    historyItem: { borderLeftWidth: 2, borderLeftColor: C.sage, paddingLeft: 12, paddingVertical: 9, marginLeft: 4 },
    historyTitle: { color: C.text, fontWeight: "700", fontSize: 12 },
    historyDate: { color: C.muted, fontSize: 10, marginTop: 4 },
    historyLocation: { color: C.primary, fontSize: 10, marginTop: 5, fontWeight: "700" },
    liveTrackingCard: { backgroundColor: "#E8EEFF", borderWidth: 1, borderColor: "#D1DFCE", borderRadius: 15, padding: 14, marginTop: 14, marginBottom: 12 },
    liveTrackingHeader: { flexDirection: "row", alignItems: "center" },
    liveTrackingDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#18A999", marginRight: 8 },
    liveTrackingTitle: { color: C.primaryDark, fontSize: 12, fontWeight: "800" },
    liveTrackingText: { color: C.muted, fontSize: 11, lineHeight: 17, marginTop: 7 },
    liveTrackingCoordinates: { color: C.primary, fontSize: 10, fontWeight: "700", marginTop: 7 },
    liveTrackingError: { color: C.danger, fontSize: 10, marginTop: 7 },
    serviceMap: { width: "100%", height: 260, borderRadius: 14, marginTop: 10, marginBottom: 12 },

    // Complete workspace redesign: floating navigation, operations list and profile.
    moreMenuContent: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 30 },
    moreEyebrow: { color: "#3867F0", fontSize: 10, fontWeight: "900", letterSpacing: 1.5 },
    moreTitle: { color: "#14243A", fontSize: 28, fontWeight: "900", marginTop: 5 },
    moreSubtitle: { color: "#8491A7", fontSize: 12, marginTop: 5, marginBottom: 20 },
    moreMenuItem: { minHeight: 76, flexDirection: "row", alignItems: "center", padding: 13, marginBottom: 10, borderRadius: 16, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E3EAF4" },
    moreMenuIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: "#EAF0FF", alignItems: "center", justifyContent: "center", marginRight: 12 },
    moreMenuText: { flex: 1 },
    moreMenuItemTitle: { color: "#263247", fontSize: 13, fontWeight: "800" },
    moreMenuItemDescription: { color: "#8491A7", fontSize: 10, marginTop: 4 },
    bottomNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-around", marginHorizontal: 13, marginBottom: 8, paddingTop: 9, paddingBottom: 8, paddingHorizontal: 5, backgroundColor: "#FFFFFF", borderRadius: 24, borderWidth: 1, borderColor: "#DDE5F2", shadowColor: "#14243A", shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 12 },
    bottomTab: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center", minHeight: 58, position: "relative" },
    bottomTabCreate: { flex: 1.05 },
    bottomIconWrap: { width: 42, height: 34, borderRadius: 13, alignItems: "center", justifyContent: "center" },
    bottomIconActive: { backgroundColor: "#E8EEFF" },
    bottomIconProminent: { width: 50, height: 46, borderRadius: 17, backgroundColor: "#3867F0", marginTop: -20, borderWidth: 4, borderColor: "#FFFFFF", shadowColor: "#14243A", shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 7 },
    bottomIcon: { color: "#7D8AA1", fontSize: 22, fontWeight: "700" },
    bottomIconSelected: { color: "#3867F0" },
    bottomLabel: { color: "#8491A7", fontSize: 10, fontWeight: "700", marginTop: 4 },
    bottomLabelCreate: { color: "#3867F0", fontWeight: "900" },
    bottomLabelActive: { color: "#3867F0", fontWeight: "900" },
    bottomActiveDot: { position: "absolute", bottom: -2, width: 4, height: 4, borderRadius: 2, backgroundColor: "#3867F0" },
    jobsHeadingRow: { flexDirection: "row", alignItems: "center", marginBottom: 14, marginTop: 5 },
    pageEyebrow: { color: "#7D8AA1", fontSize: 9, fontWeight: "900", letterSpacing: 1.4, marginBottom: 5 },
    pageTitle: { color: "#14243A", fontSize: 28, fontWeight: "900", marginTop: 0, letterSpacing: -0.8 },
    welcomeSub: { color: "#7D8AA1", fontSize: 12, marginTop: 5, lineHeight: 18 },
    jobsCountBadge: { width: 58, height: 58, borderRadius: 18, backgroundColor: "#E8EEFF", alignItems: "center", justifyContent: "center", marginLeft: 10 },
    jobsCountValue: { color: "#3867F0", fontSize: 19, fontWeight: "900" },
    jobsCountLabel: { color: "#7D8AA1", fontSize: 8, fontWeight: "900", letterSpacing: 1 },
    jobSearchWrap: { height: 50, borderRadius: 15, borderWidth: 1, borderColor: "#E3EAE1", backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", paddingHorizontal: 13, marginBottom: 13 },
    jobSearchIcon: { fontSize: 25, color: "#6E8874", marginRight: 9 },
    jobSearchInput: { flex: 1, color: "#1C2B43", fontSize: 12, paddingVertical: 0 },
    filterRow: { flexDirection: "row", flexWrap: "nowrap", gap: 7, marginBottom: 15, marginTop: 0 },
    filterChip: { borderWidth: 1, borderColor: "#DDE5F2", backgroundColor: "#FFFFFF", paddingHorizontal: 13, paddingVertical: 9, borderRadius: 13 },
    filterChipActive: { backgroundColor: "#3867F0", borderColor: "#3867F0" },
    filterText: { color: "#738277", fontWeight: "800", fontSize: 10 },
    filterTextActive: { color: "#FFFFFF" },
    profileScroll: { paddingHorizontal: 17, paddingTop: 8, paddingBottom: 30, flexGrow: 1 },
    profileHero: { backgroundColor: "#14243A", borderRadius: 26, paddingVertical: 28, paddingHorizontal: 22, alignItems: "center", marginBottom: 22, overflow: "hidden", position: "relative", shadowColor: "#14243A", shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 7 }, elevation: 4 },
    profileHeroGlow: { position: "absolute", width: 190, height: 190, borderRadius: 95, backgroundColor: "rgba(255,255,255,0.055)", right: -65, top: -100 },
    profileAvatar: { width: 78, height: 78, borderRadius: 27, backgroundColor: "#E0EBDD", borderWidth: 4, borderColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center", marginBottom: 13 },
    profileAvatarText: { color: "#14243A", fontSize: 31, fontWeight: "900" },
    profileName: { color: "#FFFFFF", fontSize: 21, fontWeight: "900", letterSpacing: -0.4 },
    profileBusiness: { color: "#C7D9CB", marginTop: 5, fontSize: 12 },
    profileRolePill: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.13)", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, marginTop: 15 },
    profileRoleDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#A9D7A9", marginRight: 7 },
    roleBadge: { color: "#E2EEE3", fontSize: 9, fontWeight: "900", letterSpacing: 1 },
    profileSectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 9, marginTop: 2 },
    profileSectionTitle: { color: "#243A2B", fontSize: 15, fontWeight: "900" },
    profileSectionHint: { color: "#8B98AE", fontSize: 8, fontWeight: "900", letterSpacing: 1 },
    profileInfoCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DDE5F2", borderRadius: 18, paddingHorizontal: 15, marginBottom: 18 },
    infoRow: { paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: "#EEF3FC" },
    infoLabel: { color: "#8A978D", fontSize: 10, fontWeight: "700", marginBottom: 5 },
    infoValue: { color: "#1C2B43", fontSize: 13, fontWeight: "800" },
    profileSecurityNote: { flexDirection: "row", alignItems: "center", backgroundColor: "#E8EEFF", borderRadius: 16, padding: 14, marginTop: 2 },
    profileSecurityIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: "#D4E5D1", color: "#3867F0", textAlign: "center", textAlignVertical: "center", overflow: "hidden", fontSize: 17, fontWeight: "900", marginRight: 11 },
    profileSecurityTitle: { color: "#3867F0", fontSize: 11, fontWeight: "900" },
    profileSecurityText: { color: "#7D8AA1", fontSize: 10, marginTop: 3 },
    logoutButton: { marginTop: 17, marginBottom: 12, backgroundColor: "#FFF0EE", borderWidth: 1, borderColor: "#F5DAD6", paddingVertical: 15, paddingHorizontal: 18, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "center" },
    logoutIcon: { color: "#C94D5A", fontSize: 17, fontWeight: "900", marginRight: 9 },
    logoutText: { color: "#C94D5A", fontWeight: "900", fontSize: 12 },
});
