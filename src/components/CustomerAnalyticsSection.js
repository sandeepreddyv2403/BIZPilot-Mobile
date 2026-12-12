import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
const BLUE = "#3867F0";
const MUTED = "#8290A5";
export default function CustomerAnalyticsSection({ data, loading, error }) {
    if (loading) return <View style={s.panel}><ActivityIndicator color={BLUE}/><Text style={s.muted}>Loading customer insights…</Text></View>;
    if (error) return <View style={s.panel}><Text style={s.muted}>{error}</Text></View>;
    const summary = data?.summary || {};
    const cards = [["Total customers",summary.total_customers??0],["New customers",summary.new_customers??0],["Repeat customers",summary.repeat_customers_lifetime??0],["Repeat rate",`${Number(summary.repeat_rate_percent||0).toFixed(1)}%`],["Customers served",summary.customers_in_period??0],["No service in 90+ days",summary.inactive_90_days??0]];
    return <View><View style={s.grid}>{cards.map(([label,value])=><View key={label} style={s.metric}><Text style={s.value}>{value}</Text><Text style={s.label}>{label}</Text></View>)}</View><View style={s.panel}><Text style={s.heading}>Top returning customers</Text>{(data?.top_repeat_customers||[]).length?data.top_repeat_customers.map((c,i)=><View key={`${c.customer_name}-${i}`} style={s.row}><View style={{flex:1}}><Text style={s.name}>{c.customer_name}</Text><Text style={s.muted}>{c.last_service_at?new Date(c.last_service_at).toLocaleDateString():"No service date"}</Text></View><Text style={s.jobs}>{c.total_jobs} jobs</Text></View>):<Text style={s.muted}>No repeat customers found yet.</Text>}</View></View>;
}
const s=StyleSheet.create({panel:{backgroundColor:"#fff",borderRadius:17,padding:16,borderWidth:1,borderColor:"#E6EBF3",marginBottom:15},heading:{fontSize:14,fontWeight:"900",color:"#1C2B43",marginBottom:12},grid:{flexDirection:"row",flexWrap:"wrap",gap:10,marginBottom:14},metric:{width:"48%",flexGrow:1,backgroundColor:"#fff",borderRadius:15,padding:14,borderWidth:1,borderColor:"#E6EBF3",minHeight:82},value:{fontSize:21,fontWeight:"900",color:"#1C2B43"},label:{fontSize:10,fontWeight:"800",color:"#65748B",marginTop:5},row:{flexDirection:"row",alignItems:"center",paddingVertical:11,borderTopWidth:1,borderTopColor:"#EEF1F6"},name:{fontSize:12,fontWeight:"800",color:"#26364D"},muted:{fontSize:10,color:MUTED,marginTop:4},jobs:{fontSize:12,fontWeight:"900",color:BLUE}});
