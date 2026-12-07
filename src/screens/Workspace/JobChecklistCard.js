import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import theme from "../../theme";
const C = theme.colors;
const API_URL = process.env.EXPO_PUBLIC_API_URL;
async function request(path, options = {}) {
  if (!API_URL) throw new Error("EXPO_PUBLIC_API_URL is not configured.");
  const token = await SecureStore.getItemAsync("bizpilot_access_token");
  const response = await fetch(`${API_URL}${path}`, { ...options, headers: { Accept: "application/json", "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) throw new Error(body.message || body.error || `Request failed (${response.status})`);
  return body.data;
}
export default function JobChecklistCard({ jobId, role = "technician" }) {
  const canManage = ["owner", "manager"].includes(String(role).toLowerCase());
  const [data, setData] = useState({ items: [], summary: {} });
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [attaching, setAttaching] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!jobId) return;
    setLoading(true); setError("");
    try {
      const [checklist, list] = await Promise.all([request(`/job-checklists/jobs/${encodeURIComponent(jobId)}`), request("/job-checklists/templates")]);
      setData(checklist || { items: [], summary: {} }); setTemplates(Array.isArray(list) ? list : []);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [jobId]);
  useEffect(() => { load(); }, [load]);
  async function toggle(item) {
    setBusyId(item.id); setError("");
    try { setData(await request(`/job-checklists/jobs/${encodeURIComponent(jobId)}/items/${encodeURIComponent(item.id)}`, { method: "PATCH", body: JSON.stringify({ is_completed: !item.is_completed, completion_notes: item.completion_notes || "" }) })); }
    catch (e) { setError(e.message); }
    finally { setBusyId(null); }
  }
  async function attach() {
    if (!selectedTemplate) return;
    setAttaching(true); setError("");
    try { setData(await request(`/job-checklists/jobs/${encodeURIComponent(jobId)}/attach`, { method: "POST", body: JSON.stringify({ template_id: selectedTemplate }) })); }
    catch (e) { setError(e.message); }
    finally { setAttaching(false); }
  }
  const summary = data.summary || {};
  return <View style={styles.card}>
    <View style={styles.header}><View><Text style={styles.eyebrow}>REPAIR WORKFLOW</Text><Text style={styles.title}>Job checklist</Text></View><TouchableOpacity onPress={load}><Text style={styles.refresh}>Refresh</Text></TouchableOpacity></View>
    {loading ? <ActivityIndicator color={C.primary} /> : <>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {data.items?.length ? <>
        <View style={styles.progressRow}><Text style={styles.muted}>{summary.completed || 0} of {summary.total || 0} completed</Text><Text style={styles.percent}>{summary.completion_percent || 0}%</Text></View>
        <View style={styles.track}><View style={[styles.fill, { width: `${summary.completion_percent || 0}%` }]} /></View>
        {data.items.map(item => <TouchableOpacity key={item.id} disabled={busyId === item.id} onPress={() => toggle(item)} style={styles.item}>
          <View style={[styles.checkbox, item.is_completed && styles.checked]}><Text style={styles.checkmark}>{item.is_completed ? "✓" : ""}</Text></View>
          <View style={styles.itemText}><Text style={[styles.itemTitle, item.is_completed && styles.done]}>{item.title}</Text>{item.instructions ? <Text style={styles.instructions}>{item.instructions}</Text> : null}<Text style={styles.required}>{item.is_required ? "Required" : "Optional"}</Text></View>
          {busyId === item.id ? <ActivityIndicator size="small" color={C.primary} /> : null}
        </TouchableOpacity>)}
        <Text style={styles.muted}>{summary.required_pending || 0} required steps remaining</Text>
      </> : <Text style={styles.empty}>No checklist attached to this job.</Text>}
      {canManage && !data.items?.length && templates.length > 0 ? <View style={styles.attachArea}><Text style={styles.muted}>Available templates</Text>{templates.map(t => <TouchableOpacity key={t.id} style={[styles.template, selectedTemplate === t.id && styles.templateSelected]} onPress={() => setSelectedTemplate(t.id)}><Text style={styles.templateText}>{selectedTemplate === t.id ? "● " : "○ "}{t.name}</Text></TouchableOpacity>)}<TouchableOpacity disabled={!selectedTemplate || attaching} onPress={attach} style={styles.attachButton}><Text style={styles.attachText}>{attaching ? "Attaching…" : "Attach checklist"}</Text></TouchableOpacity></View> : null}
    </>}
  </View>;
}
const styles = StyleSheet.create({ card: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 16, marginTop: 14, borderWidth: 1, borderColor: "#E5EAF2" }, header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }, eyebrow: { color: "#718096", fontSize: 9, fontWeight: "800", letterSpacing: 1.3 }, title: { color: "#17243A", fontSize: 18, fontWeight: "800", marginTop: 4 }, refresh: { color: C.primary, fontWeight: "700", fontSize: 12 }, progressRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 7 }, muted: { color: "#64748B", fontSize: 12 }, percent: { color: C.primary, fontWeight: "800", fontSize: 12 }, track: { height: 7, backgroundColor: "#E8EEF7", borderRadius: 8, overflow: "hidden", marginBottom: 12 }, fill: { height: 7, backgroundColor: C.primary, borderRadius: 8 }, item: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 12, borderTopWidth: 1, borderTopColor: "#EEF2F7", gap: 10 }, checkbox: { width: 22, height: 22, borderWidth: 1.5, borderColor: "#CBD5E1", borderRadius: 7, alignItems: "center", justifyContent: "center" }, checked: { backgroundColor: C.primary, borderColor: C.primary }, checkmark: { color: "#FFFFFF", fontWeight: "900" }, itemText: { flex: 1 }, itemTitle: { color: "#1E293B", fontWeight: "700", fontSize: 13 }, done: { textDecorationLine: "line-through", color: "#64748B" }, instructions: { color: "#64748B", fontSize: 11, marginTop: 4 }, required: { color: "#64748B", fontSize: 10, marginTop: 5 }, empty: { color: "#64748B", fontSize: 13, paddingVertical: 10 }, attachArea: { marginTop: 12, gap: 8 }, template: { borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 9, padding: 10 }, templateSelected: { borderColor: C.primary, backgroundColor: "#EFF6FF" }, templateText: { color: "#1E293B", fontSize: 12, fontWeight: "600" }, attachButton: { backgroundColor: C.primary, borderRadius: 10, padding: 12, alignItems: "center" }, attachText: { color: "#FFFFFF", fontWeight: "800" }, error: { color: "#BE123C", fontSize: 12, marginBottom: 10 } });
