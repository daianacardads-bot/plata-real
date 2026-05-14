import { useState, useEffect, useCallback } from "react";

const CATEGORIES = [
  { id: "comida", label: "Comida", icon: "🛒" },
  { id: "alquiler", label: "Alquiler", icon: "🏠" },
  { id: "servicios", label: "Servicios", icon: "💡" },
  { id: "transporte", label: "Transporte", icon: "🚌" },
  { id: "nafta", label: "Nafta", icon: "⛽" },
  { id: "delivery", label: "Delivery", icon: "🛵" },
  { id: "salidas", label: "Salidas", icon: "🍕" },
  { id: "salud", label: "Salud", icon: "💊" },
  { id: "ropa", label: "Ropa", icon: "👕" },
  { id: "apps", label: "Apps/Suscripciones", icon: "💻" },
  { id: "educacion", label: "Educación", icon: "📚" },
  { id: "otro", label: "Otro", icon: "📦" },
];

const AD_PLATFORMS = [
  { id: "meta", label: "Meta Ads", icon: "📘", color: "#60A5FA" },
  { id: "google", label: "Google Ads", icon: "🔍", color: "#FBBF24" },
  { id: "tiktok", label: "TikTok Ads", icon: "🎵", color: "#F472B6" },
  { id: "otro_ad", label: "Otro", icon: "📢", color: "#94A3B8" },
];

const MONTHS = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
const fmt = { ARS: n => "$" + Math.round(n).toLocaleString("es-AR"), USD: n => "USD " + n.toFixed(2), USD0: n => "USD " + Math.round(n).toLocaleString("es-AR") };
const today = () => new Date().toISOString().split("T")[0];
const mk = d => d.substring(0, 7);
const curMK = () => mk(today());
const mLabel = m => { const [y, mo] = m.split("-"); return MONTHS[parseInt(mo)-1] + " " + y; };

export default function PlataReal() {
  const [expenses, setExpenses] = useState([]);
  const [adEntries, setAdEntries] = useState([]);
  const [blueRate, setBlueRate] = useState(null);
  const [rateLoading, setRateLoading] = useState(true);
  const [view, setView] = useState("dashboard");
  const [amount, setAmount] = useState("");
  const [selectedCat, setSelectedCat] = useState(null);
  const [note, setNote] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(curMK());
  const [loaded, setLoaded] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [scanMode, setScanMode] = useState(false);
  const [scanText, setScanText] = useState("");

  const [adAmount, setAdAmount] = useState("");
  const [adPlatform, setAdPlatform] = useState("meta");
  const [adResults, setAdResults] = useState("");
  const [adRevenue, setAdRevenue] = useState("");
  const [adCampaign, setAdCampaign] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get("platareal-v4");
        if (r?.value) { const d = JSON.parse(r.value); setExpenses(d.expenses || []); setAdEntries(d.adEntries || []); }
      } catch { }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    (async () => { try { await window.storage.set("platareal-v4", JSON.stringify({ expenses, adEntries })); } catch { } })();
  }, [expenses, adEntries, loaded]);

  useEffect(() => {
    (async () => {
      try { const r = await fetch("https://dolarapi.com/v1/dolares/blue"); const d = await r.json(); setBlueRate(d.venta || 1400); } catch { setBlueRate(1400); }
      setRateLoading(false);
    })();
  }, []);

  const doSuccess = (msg, dest) => {
    setShowSuccess(true); setSuccessMsg(msg);
    setTimeout(() => { setShowSuccess(false); setView(dest); }, 1100);
  };

  const addExpense = useCallback(() => {
    if (!amount || !selectedCat || !blueRate) return;
    const ars = parseFloat(amount);
    if (isNaN(ars) || ars <= 0) return;
    setExpenses(p => [{ id: Date.now().toString(), date: today(), ars, usd: ars / blueRate, rate: blueRate, category: selectedCat, note: note.trim() }, ...p]);
    setAmount(""); setSelectedCat(null); setNote(""); setScanMode(false); setScanText("");
    doSuccess("¡Gasto registrado!", "dashboard");
  }, [amount, selectedCat, blueRate, note]);

  const addAdEntry = useCallback(() => {
    if (!adAmount || !blueRate) return;
    const ars = parseFloat(adAmount);
    if (isNaN(ars) || ars <= 0) return;
    const results = parseInt(adResults) || 0;
    const revenue = parseFloat(adRevenue) || 0;
    const usd = ars / blueRate;
    setAdEntries(p => [{ id: Date.now().toString(), date: today(), ars, usd, rate: blueRate, platform: adPlatform, campaign: adCampaign.trim(), results, revenue, revenueUSD: revenue / blueRate, cpa: results > 0 ? usd / results : 0, roas: ars > 0 ? revenue / ars : 0 }, ...p]);
    setAdAmount(""); setAdResults(""); setAdRevenue(""); setAdCampaign("");
    doSuccess("¡Inversión registrada!", "ads");
  }, [adAmount, adPlatform, adResults, adRevenue, adCampaign, blueRate]);

  const del = (type, id) => {
    if (type === "exp") setExpenses(p => p.filter(e => e.id !== id));
    if (type === "ad") setAdEntries(p => p.filter(e => e.id !== id));
  };

  const parseScanText = (text) => {
    const nums = text.match(/[\d.,]+/g);
    if (nums) {
      const amounts = nums.map(n => parseFloat(n.replace(/\./g, "").replace(",", "."))).filter(n => n > 100 && n < 50000000);
      if (amounts.length > 0) { setAmount(Math.max(...amounts).toString()); setScanMode(false); return; }
    }
    setScanMode(false);
  };

  // Calcs
  const mExp = expenses.filter(e => mk(e.date) === selectedMonth);
  const totARS = mExp.reduce((s, e) => s + e.ars, 0);
  const totUSD = mExp.reduce((s, e) => s + e.usd, 0);

  const catTotals = {};
  mExp.forEach(e => {
    if (!catTotals[e.category]) catTotals[e.category] = { ars: 0, usd: 0 };
    catTotals[e.category].ars += e.ars; catTotals[e.category].usd += e.usd;
  });
  const sortedCats = Object.entries(catTotals).sort((a, b) => b[1].usd - a[1].usd);

  const prevD = new Date(selectedMonth + "-01"); prevD.setMonth(prevD.getMonth() - 1);
  const prevMK = prevD.toISOString().substring(0, 7);
  const prevUSD = expenses.filter(e => mk(e.date) === prevMK).reduce((s, e) => s + e.usd, 0);
  const diff = prevUSD > 0 ? ((totUSD - prevUSD) / prevUSD * 100) : null;

  const m3D = new Date(selectedMonth + "-01"); m3D.setMonth(m3D.getMonth() - 3);
  const m3MK = m3D.toISOString().substring(0, 7);
  const m3USD = expenses.filter(e => mk(e.date) === m3MK).reduce((s, e) => s + e.usd, 0);
  const inflacion3m = m3USD > 0 ? ((totUSD - m3USD) / m3USD * 100) : null;

  const janMK = selectedMonth.substring(0, 4) + "-01";
  const janUSD = expenses.filter(e => mk(e.date) === janMK).reduce((s, e) => s + e.usd, 0);
  const inflacionAnual = janUSD > 0 ? ((totUSD - janUSD) / janUSD * 100) : null;

  // Alertas
  const alerts = [];
  if (diff !== null && diff > 15) alerts.push({ icon: "🔥", text: `Tus gastos subieron ${Math.abs(diff).toFixed(0)}% en USD vs ${mLabel(prevMK)}`, color: "#F87171" });
  if (diff !== null && diff < -10) alerts.push({ icon: "💪", text: `Bajaste ${Math.abs(diff).toFixed(0)}% tus gastos en USD`, color: "#34D399" });
  sortedCats.forEach(([catId, data]) => {
    const prevCat = expenses.filter(e => mk(e.date) === prevMK && e.category === catId).reduce((s, e) => s + e.usd, 0);
    if (prevCat > 0 && ((data.usd - prevCat) / prevCat * 100) > 30) {
      const cat = CATEGORIES.find(c => c.id === catId);
      alerts.push({ icon: "⚠️", text: `${cat?.label} subió ${((data.usd - prevCat) / prevCat * 100).toFixed(0)}% (${fmt.USD(prevCat)} → ${fmt.USD(data.usd)})`, color: "#FBBF24" });
    }
  });
  if ((catTotals["apps"]?.usd || 0) > 20) alerts.push({ icon: "💻", text: `Tus suscripciones equivalen a ${fmt.USD(catTotals["apps"].usd)}`, color: "#60A5FA" });

  const allMonths = [...new Set([...expenses.map(e => mk(e.date)), ...adEntries.map(e => mk(e.date))])].sort().reverse();
  if (!allMonths.includes(curMK())) allMonths.unshift(curMK());

  // Ads
  const mAds = adEntries.filter(e => mk(e.date) === selectedMonth);
  const adTotARS = mAds.reduce((s, e) => s + e.ars, 0);
  const adTotUSD = mAds.reduce((s, e) => s + e.usd, 0);
  const adTotResults = mAds.reduce((s, e) => s + e.results, 0);
  const adTotRevenue = mAds.reduce((s, e) => s + e.revenue, 0);
  const adTotRevenueUSD = mAds.reduce((s, e) => s + e.revenueUSD, 0);
  const adAvgCPA = adTotResults > 0 ? adTotUSD / adTotResults : 0;
  const adTotROAS = adTotARS > 0 ? adTotRevenue / adTotARS : 0;

  const S = {
    card: { background: "#0D1320", border: "1px solid #1E293B", borderRadius: 16, padding: 16 },
    label: { fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#4B5B73", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 10 },
    mono: { fontFamily: "'DM Mono', monospace" },
    input: { width: "100%", padding: "12px 16px", borderRadius: 12, border: "1px solid #1E293B", background: "#0D1320", color: "#E8ECF4", fontSize: 14, fontFamily: "inherit" },
    btn: (active) => ({ padding: "6px 14px", borderRadius: 100, border: "1px solid", borderColor: active ? "#34D399" : "#1E293B", background: active ? "rgba(52,211,153,.1)" : "transparent", color: active ? "#34D399" : "#94A3B8", fontSize: 13, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }),
    metricBox: { background: "#080C14", borderRadius: 10, padding: 10, textAlign: "center" },
  };

  const MonthSel = () => (
    <div style={{ display: "flex", gap: 8, padding: "16px 20px 8px", overflowX: "auto" }}>
      {allMonths.slice(0, 6).map(m => <button key={m} onClick={() => setSelectedMonth(m)} style={S.btn(selectedMonth === m)}>{mLabel(m)}</button>)}
    </div>
  );

  const Success = () => (
    <div style={{ textAlign: "center", paddingTop: 80, animation: "slideUp .3s ease" }}>
      <div style={{ width: 72, height: 72, borderRadius: "50%", background: "rgba(52,211,153,.1)", border: "2px solid #34D399", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, margin: "0 auto 16px", animation: "checkIn .4s ease" }}>✓</div>
      <div style={{ fontSize: 18, fontWeight: 600, color: "#34D399" }}>{successMsg}</div>
    </div>
  );

  const ShareCard = () => (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.85)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setShowShare(false)}>
      <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 360 }}>
        <div style={{ background: "linear-gradient(135deg, #080C14 0%, #0D1320 50%, #111827 100%)", borderRadius: 24, padding: 32, textAlign: "center", border: "1px solid #1E293B" }}>
          <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: -0.5, marginBottom: 4 }}>plata<span style={{ color: "#34D399" }}>real</span></div>
          <div style={{ fontSize: 11, color: "#4B5B73", marginBottom: 24 }}>{mLabel(selectedMonth)}</div>
          <div style={{ fontSize: 13, color: "#94A3B8", marginBottom: 8 }}>Mi vida costó</div>
          <div style={{ ...S.mono, fontSize: 48, fontWeight: 700, color: "#34D399", letterSpacing: -2, marginBottom: 4 }}>{fmt.USD0(totUSD)}</div>
          <div style={{ ...S.mono, fontSize: 14, color: "#4B5B73", marginBottom: 24 }}>{fmt.ARS(totARS)}</div>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginBottom: 20 }}>
            {sortedCats.slice(0, 4).map(([catId, data]) => {
              const cat = CATEGORIES.find(c => c.id === catId);
              return (
                <div key={catId} style={{ background: "rgba(52,211,153,.06)", border: "1px solid #1E293B", borderRadius: 10, padding: "8px 12px", textAlign: "center" }}>
                  <div style={{ fontSize: 14 }}>{cat?.icon}</div>
                  <div style={{ ...S.mono, fontSize: 11, color: "#34D399", marginTop: 2 }}>{fmt.USD0(data.usd)}</div>
                  <div style={{ fontSize: 9, color: "#4B5B73" }}>{cat?.label}</div>
                </div>
              );
            })}
          </div>
          {inflacion3m !== null && (
            <div style={{ ...S.mono, fontSize: 12, color: inflacion3m > 0 ? "#F87171" : "#34D399" }}>
              Inflación personal (3m): {inflacion3m > 0 ? "+" : ""}{inflacion3m.toFixed(1)}%
            </div>
          )}
          <div style={{ fontSize: 10, color: "#4B5B73", marginTop: 16 }}>platareal.app</div>
        </div>
        <div style={{ textAlign: "center", marginTop: 16 }}>
          <div style={{ fontSize: 13, color: "#94A3B8", marginBottom: 8 }}>Hacé captura de pantalla para compartir 📸</div>
          <button onClick={() => setShowShare(false)} style={{ padding: "10px 24px", borderRadius: 100, border: "1px solid #1E293B", background: "transparent", color: "#E8ECF4", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>Cerrar</button>
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ fontFamily: "'DM Sans', -apple-system, sans-serif", background: "#080C14", color: "#E8ECF4", minHeight: "100vh", maxWidth: 420, margin: "0 auto", position: "relative" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap');
        * { box-sizing: border-box; }
        input:focus, textarea:focus { outline: none; border-color: #34D399 !important; }
        ::-webkit-scrollbar { display: none; }
        @keyframes slideUp { from { opacity:0; transform:translateY(20px) } to { opacity:1; transform:translateY(0) } }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.5} }
        @keyframes checkIn { 0%{transform:scale(0)} 50%{transform:scale(1.2)} 100%{transform:scale(1)} }
      `}</style>

      {showShare && <ShareCard />}

      {/* Header */}
      <div style={{ padding: "16px 20px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #1E293B" }}>
        <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: -0.5 }}>plata<span style={{ color: "#34D399" }}>real</span></div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, background: "rgba(52,211,153,.08)", border: "1px solid rgba(52,211,153,.15)", padding: "4px 12px", borderRadius: 100, fontSize: 12, ...S.mono }}>
          <span style={{ width: 5, height: 5, borderRadius: "50%", background: rateLoading ? "#FBBF24" : "#34D399", animation: rateLoading ? "pulse 1s infinite" : "none" }} />
          <span style={{ color: "#60A5FA" }}>Blue</span>
          <span style={{ color: "#34D399", fontWeight: 500 }}>{rateLoading ? "..." : `$${blueRate?.toLocaleString("es-AR")}`}</span>
        </div>
      </div>

      <div style={{ padding: "0 0 100px", minHeight: "calc(100vh - 120px)" }}>

        {/* ===== DASHBOARD ===== */}
        {view === "dashboard" && (
          <div style={{ animation: "slideUp .3s ease" }}>
            <MonthSel />

            {/* Main card */}
            <div style={{ margin: "12px 20px 0", ...S.card, padding: 24, textAlign: "center", borderRadius: 20, position: "relative" }}>
              <button onClick={() => setShowShare(true)} style={{ position: "absolute", top: 12, right: 12, background: "rgba(52,211,153,.08)", border: "1px solid rgba(52,211,153,.15)", borderRadius: 8, padding: "4px 8px", cursor: "pointer", fontSize: 14 }} title="Compartir">📤</button>
              <div style={{ fontSize: 13, color: "#94A3B8", marginBottom: 4 }}>Tu vida costó este mes</div>
              <div style={{ ...S.mono, fontSize: 46, fontWeight: 700, color: "#34D399", letterSpacing: -2 }}>{fmt.USD0(totUSD)}</div>
              <div style={{ ...S.mono, fontSize: 14, color: "#4B5B73", marginTop: 4 }}>{fmt.ARS(totARS)}</div>
              {diff !== null && (
                <div style={{ marginTop: 10, fontSize: 13, color: diff > 0 ? "#F87171" : "#34D399", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                  <span>{diff > 0 ? "▲" : "▼"}</span>
                  <span>{Math.abs(diff).toFixed(1)}% vs {mLabel(prevMK)}</span>
                </div>
              )}
            </div>

            {/* Inflación personal */}
            {(inflacion3m !== null || inflacionAnual !== null) && (
              <div style={{ margin: "10px 20px 0", display: "grid", gridTemplateColumns: inflacion3m !== null && inflacionAnual !== null ? "1fr 1fr" : "1fr", gap: 8 }}>
                {inflacion3m !== null && (
                  <div style={{ ...S.card, padding: 12, textAlign: "center" }}>
                    <div style={{ fontSize: 9, color: "#94A3B8", marginBottom: 2 }}>Tu inflación 3 meses</div>
                    <div style={{ ...S.mono, fontSize: 22, fontWeight: 700, color: inflacion3m > 0 ? "#F87171" : "#34D399" }}>{inflacion3m > 0 ? "+" : ""}{inflacion3m.toFixed(1)}%</div>
                    <div style={{ fontSize: 10, color: "#4B5B73" }}>en USD reales</div>
                  </div>
                )}
                {inflacionAnual !== null && (
                  <div style={{ ...S.card, padding: 12, textAlign: "center" }}>
                    <div style={{ fontSize: 9, color: "#94A3B8", marginBottom: 2 }}>Tu inflación desde Ene</div>
                    <div style={{ ...S.mono, fontSize: 22, fontWeight: 700, color: inflacionAnual > 0 ? "#F87171" : "#34D399" }}>{inflacionAnual > 0 ? "+" : ""}{inflacionAnual.toFixed(1)}%</div>
                    <div style={{ fontSize: 10, color: "#4B5B73" }}>vs enero {selectedMonth.substring(0, 4)}</div>
                  </div>
                )}
              </div>
            )}

            {/* Alertas */}
            {alerts.length > 0 && (
              <div style={{ padding: "12px 20px 0" }}>
                {alerts.slice(0, 3).map((a, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: `${a.color}08`, border: `1px solid ${a.color}20`, borderRadius: 10, marginBottom: 6 }}>
                    <span style={{ fontSize: 14 }}>{a.icon}</span>
                    <span style={{ fontSize: 12, color: a.color }}>{a.text}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Ads mini */}
            {mAds.length > 0 && (
              <div onClick={() => setView("ads")} style={{ margin: "10px 20px 0", ...S.card, padding: 14, cursor: "pointer", display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(96,165,250,.08)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>📢</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>Inversión en Ads</div>
                  <div style={{ fontSize: 11, color: "#4B5B73" }}>ROAS {adTotROAS > 0 ? adTotROAS.toFixed(1) + "x" : "—"}</div>
                </div>
                <div style={{ ...S.mono, fontSize: 14, fontWeight: 600, color: "#60A5FA" }}>{fmt.USD0(adTotUSD)}</div>
                <span style={{ color: "#4B5B73" }}>›</span>
              </div>
            )}

            {/* Categories */}
            {sortedCats.length > 0 && (
              <div style={{ padding: "16px 20px 0" }}>
                <div style={S.label}>Qué categoría te destruye</div>
                {sortedCats.map(([catId, data]) => {
                  const cat = CATEGORIES.find(c => c.id === catId);
                  const pct = totUSD > 0 ? (data.usd / totUSD * 100) : 0;
                  return (
                    <div key={catId} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "1px solid #1E293B22" }}>
                      <span style={{ fontSize: 18 }}>{cat?.icon || "📦"}</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 500 }}>{cat?.label || catId}</div>
                        <div style={{ height: 3, borderRadius: 2, background: "#1E293B", marginTop: 4, overflow: "hidden" }}>
                          <div style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg, #34D399, #60A5FA)", borderRadius: 2 }} />
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ ...S.mono, fontSize: 13, fontWeight: 500, color: "#34D399" }}>{fmt.USD(data.usd)}</div>
                        <div style={{ ...S.mono, fontSize: 11, color: "#4B5B73" }}>{pct.toFixed(0)}%</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Recent */}
            <div style={{ padding: "16px 20px 0" }}>
              <div style={S.label}>Últimos gastos</div>
              {mExp.length === 0 ? (
                <div style={{ textAlign: "center", padding: 40, color: "#4B5B73", fontSize: 14 }}>
                  <div style={{ fontSize: 32, marginBottom: 12 }}>📊</div>
                  Todavía no cargaste gastos.<br /><span style={{ color: "#34D399" }}>Tocá + para arrancar</span>
                </div>
              ) : mExp.slice(0, 12).map(exp => {
                const cat = CATEGORIES.find(c => c.id === exp.category);
                return (
                  <div key={exp.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 0", borderBottom: "1px solid #1E293B44" }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(52,211,153,.06)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>{cat?.icon || "📦"}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>{cat?.label || exp.category}{exp.note && <span style={{ color: "#4B5B73", fontWeight: 400 }}> · {exp.note}</span>}</div>
                      <div style={{ fontSize: 11, color: "#4B5B73" }}>{new Date(exp.date + "T12:00:00").toLocaleDateString("es-AR", { day: "numeric", month: "short" })}</div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ ...S.mono, fontSize: 13, fontWeight: 500 }}>{fmt.ARS(exp.ars)}</div>
                      <div style={{ ...S.mono, fontSize: 11, color: "#34D399" }}>{fmt.USD(exp.usd)}</div>
                    </div>
                    <button onClick={() => del("exp", exp.id)} style={{ background: "none", border: "none", color: "#4B5B73", cursor: "pointer", fontSize: 16, padding: 4, opacity: 0.5 }}>×</button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ===== ADD EXPENSE ===== */}
        {view === "add" && (
          <div style={{ padding: 20, animation: "slideUp .3s ease" }}>
            {showSuccess ? <Success /> : (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                  <div style={S.label}>Nuevo gasto</div>
                  <button onClick={() => setScanMode(!scanMode)} style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 12px", borderRadius: 100, border: "1px solid #1E293B", background: scanMode ? "rgba(96,165,250,.1)" : "transparent", color: scanMode ? "#60A5FA" : "#94A3B8", fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>
                    📷 Escanear
                  </button>
                </div>

                {scanMode && (
                  <div style={{ marginBottom: 16 }}>
                    <textarea placeholder={"Pegá el texto del comprobante acá\n(copiá de WhatsApp, mail, o Mercado Pago)\n\nEl monto más alto se detecta automáticamente"} value={scanText} onChange={e => setScanText(e.target.value)} style={{ ...S.input, minHeight: 90, resize: "vertical", borderRadius: 12, lineHeight: 1.5 }} />
                    <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                      <button onClick={() => parseScanText(scanText)} style={{ flex: 1, padding: 10, borderRadius: 10, border: "none", background: "#60A5FA", color: "#061210", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Detectar monto</button>
                      <button onClick={() => { setScanMode(false); setScanText(""); }} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid #1E293B", background: "transparent", color: "#94A3B8", fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Cancelar</button>
                    </div>
                  </div>
                )}

                <div style={{ ...S.card, padding: 20, marginBottom: 16, textAlign: "center", borderRadius: 16 }}>
                  <div style={{ fontSize: 12, color: "#94A3B8", marginBottom: 8 }}>Monto en pesos</div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                    <span style={{ ...S.mono, fontSize: 28, color: "#4B5B73" }}>$</span>
                    <input type="number" inputMode="numeric" placeholder="0" value={amount} onChange={e => setAmount(e.target.value)} autoFocus={!scanMode} style={{ background: "transparent", border: "none", ...S.mono, fontSize: 42, fontWeight: 700, color: "#E8ECF4", width: "100%", textAlign: "center", letterSpacing: -1 }} />
                  </div>
                  {amount && blueRate && <div style={{ ...S.mono, fontSize: 16, color: "#34D399", marginTop: 8 }}>≈ {fmt.USD(parseFloat(amount) / blueRate)}</div>}
                </div>

                <div style={{ fontSize: 12, color: "#94A3B8", marginBottom: 10 }}>Categoría</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 16 }}>
                  {CATEGORIES.map(cat => (
                    <button key={cat.id} onClick={() => setSelectedCat(cat.id)} style={{ background: selectedCat === cat.id ? "rgba(52,211,153,.12)" : "#0D1320", border: "1px solid", borderColor: selectedCat === cat.id ? "#34D399" : "#1E293B", borderRadius: 12, padding: "10px 4px", cursor: "pointer", textAlign: "center", fontFamily: "inherit" }}>
                      <div style={{ fontSize: 18, marginBottom: 2 }}>{cat.icon}</div>
                      <div style={{ fontSize: 9, color: selectedCat === cat.id ? "#34D399" : "#94A3B8", fontWeight: 500 }}>{cat.label}</div>
                    </button>
                  ))}
                </div>

                <input placeholder="Nota (opcional)" value={note} onChange={e => setNote(e.target.value)} style={{ ...S.input, marginBottom: 20 }} />
                <button onClick={addExpense} disabled={!amount || !selectedCat} style={{ width: "100%", padding: 16, borderRadius: 100, border: "none", background: (!amount || !selectedCat) ? "#1E293B" : "#34D399", color: (!amount || !selectedCat) ? "#4B5B73" : "#061210", fontSize: 16, fontWeight: 600, cursor: (!amount || !selectedCat) ? "default" : "pointer", fontFamily: "inherit" }}>
                  Registrar gasto
                </button>
              </>
            )}
          </div>
        )}

        {/* ===== ADS DASHBOARD ===== */}
        {view === "ads" && (
          <div style={{ animation: "slideUp .3s ease" }}>
            <MonthSel />
            <div style={{ margin: "12px 20px 12px", ...S.card, padding: 20, borderRadius: 20 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 20 }}>📢</span>
                  <div><div style={{ fontSize: 15, fontWeight: 600 }}>Inversión publicitaria</div><div style={{ fontSize: 11, color: "#4B5B73" }}>{mLabel(selectedMonth)}</div></div>
                </div>
                <button onClick={() => setView("addAd")} style={{ padding: "6px 12px", borderRadius: 100, border: "1px solid #60A5FA33", background: "rgba(96,165,250,.08)", color: "#60A5FA", fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>+ Agregar</button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div style={S.metricBox}><div style={{ fontSize: 10, color: "#94A3B8", marginBottom: 2 }}>Invertido</div><div style={{ ...S.mono, fontSize: 20, fontWeight: 700, color: "#60A5FA" }}>{fmt.USD0(adTotUSD)}</div><div style={{ ...S.mono, fontSize: 11, color: "#4B5B73" }}>{fmt.ARS(adTotARS)}</div></div>
                <div style={S.metricBox}><div style={{ fontSize: 10, color: "#94A3B8", marginBottom: 2 }}>Facturado</div><div style={{ ...S.mono, fontSize: 20, fontWeight: 700, color: "#34D399" }}>{fmt.USD0(adTotRevenueUSD)}</div><div style={{ ...S.mono, fontSize: 11, color: "#4B5B73" }}>{fmt.ARS(adTotRevenue)}</div></div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                <div style={S.metricBox}><div style={{ fontSize: 9, color: "#94A3B8" }}>Resultados</div><div style={{ ...S.mono, fontSize: 18, fontWeight: 600 }}>{adTotResults}</div></div>
                <div style={S.metricBox}><div style={{ fontSize: 9, color: "#94A3B8" }}>CPA real</div><div style={{ ...S.mono, fontSize: 15, fontWeight: 600, color: "#60A5FA" }}>{adAvgCPA > 0 ? fmt.USD(adAvgCPA) : "—"}</div></div>
                <div style={S.metricBox}><div style={{ fontSize: 9, color: "#94A3B8" }}>ROAS</div><div style={{ ...S.mono, fontSize: 18, fontWeight: 600, color: adTotROAS >= 1 ? "#34D399" : "#F87171" }}>{adTotROAS > 0 ? adTotROAS.toFixed(2) + "x" : "—"}</div></div>
              </div>
            </div>
            <div style={{ padding: "0 20px" }}>
              <div style={S.label}>Registros</div>
              {mAds.length === 0 ? (
                <div style={{ textAlign: "center", padding: 40, color: "#4B5B73", fontSize: 14 }}>📢<br />Sin inversión este mes.<br /><span style={{ color: "#60A5FA", cursor: "pointer" }} onClick={() => setView("addAd")}>Cargar una</span></div>
              ) : mAds.map(ad => {
                const plat = AD_PLATFORMS.find(p => p.id === ad.platform);
                return (
                  <div key={ad.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 0", borderBottom: "1px solid #1E293B44" }}>
                    <span style={{ fontSize: 16 }}>{plat?.icon}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>{plat?.label}{ad.campaign && <span style={{ color: "#4B5B73", fontWeight: 400 }}> · {ad.campaign}</span>}</div>
                      <div style={{ fontSize: 11, color: "#4B5B73" }}>{new Date(ad.date + "T12:00:00").toLocaleDateString("es-AR", { day: "numeric", month: "short" })}{ad.results > 0 && ` · ${ad.results} conv.`}{ad.roas > 0 && ` · ${ad.roas.toFixed(1)}x`}</div>
                    </div>
                    <div style={{ textAlign: "right" }}><div style={{ ...S.mono, fontSize: 13, fontWeight: 500 }}>{fmt.ARS(ad.ars)}</div><div style={{ ...S.mono, fontSize: 11, color: "#60A5FA" }}>{fmt.USD(ad.usd)}</div></div>
                    <button onClick={() => del("ad", ad.id)} style={{ background: "none", border: "none", color: "#4B5B73", cursor: "pointer", fontSize: 16, opacity: 0.5 }}>×</button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ===== ADD AD ===== */}
        {view === "addAd" && (
          <div style={{ padding: 20, animation: "slideUp .3s ease" }}>
            {showSuccess ? <Success /> : (
              <>
                <div style={S.label}>Nueva inversión</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 16 }}>
                  {AD_PLATFORMS.map(p => (
                    <button key={p.id} onClick={() => setAdPlatform(p.id)} style={{ background: adPlatform === p.id ? "rgba(96,165,250,.12)" : "#0D1320", border: "1px solid", borderColor: adPlatform === p.id ? "#60A5FA" : "#1E293B", borderRadius: 12, padding: "10px 4px", cursor: "pointer", textAlign: "center", fontFamily: "inherit" }}>
                      <div style={{ fontSize: 20, marginBottom: 2 }}>{p.icon}</div>
                      <div style={{ fontSize: 9, color: adPlatform === p.id ? "#60A5FA" : "#94A3B8", fontWeight: 500 }}>{p.label}</div>
                    </button>
                  ))}
                </div>
                <div style={{ ...S.card, padding: 20, marginBottom: 12, textAlign: "center", borderRadius: 16 }}>
                  <div style={{ fontSize: 12, color: "#94A3B8", marginBottom: 8 }}>Inversión en pesos</div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                    <span style={{ ...S.mono, fontSize: 24, color: "#4B5B73" }}>$</span>
                    <input type="number" inputMode="numeric" placeholder="0" value={adAmount} onChange={e => setAdAmount(e.target.value)} autoFocus style={{ background: "transparent", border: "none", ...S.mono, fontSize: 36, fontWeight: 700, color: "#E8ECF4", width: "100%", textAlign: "center" }} />
                  </div>
                  {adAmount && blueRate && <div style={{ ...S.mono, fontSize: 14, color: "#60A5FA", marginTop: 6 }}>≈ {fmt.USD(parseFloat(adAmount) / blueRate)}</div>}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                  <div><div style={{ fontSize: 12, color: "#94A3B8", marginBottom: 6 }}>Resultados</div><input type="number" inputMode="numeric" placeholder="0" value={adResults} onChange={e => setAdResults(e.target.value)} style={S.input} /></div>
                  <div><div style={{ fontSize: 12, color: "#94A3B8", marginBottom: 6 }}>Facturación ARS</div><input type="number" inputMode="numeric" placeholder="$0" value={adRevenue} onChange={e => setAdRevenue(e.target.value)} style={S.input} /></div>
                </div>
                {adAmount && (adResults || adRevenue) && blueRate && (
                  <div style={{ ...S.card, padding: 12, marginBottom: 12, display: "flex", gap: 16, justifyContent: "center" }}>
                    {adResults && parseInt(adResults) > 0 && <div style={{ textAlign: "center" }}><div style={{ fontSize: 9, color: "#94A3B8" }}>CPA real</div><div style={{ ...S.mono, fontSize: 15, fontWeight: 600, color: "#60A5FA" }}>{fmt.USD((parseFloat(adAmount) / blueRate) / parseInt(adResults))}</div></div>}
                    {adRevenue && parseFloat(adRevenue) > 0 && <div style={{ textAlign: "center" }}><div style={{ fontSize: 9, color: "#94A3B8" }}>ROAS</div><div style={{ ...S.mono, fontSize: 15, fontWeight: 600, color: (parseFloat(adRevenue) / parseFloat(adAmount)) >= 1 ? "#34D399" : "#F87171" }}>{(parseFloat(adRevenue) / parseFloat(adAmount)).toFixed(2)}x</div></div>}
                  </div>
                )}
                <input placeholder="Campaña (opcional)" value={adCampaign} onChange={e => setAdCampaign(e.target.value)} style={{ ...S.input, marginBottom: 20 }} />
                <button onClick={addAdEntry} disabled={!adAmount} style={{ width: "100%", padding: 16, borderRadius: 100, border: "none", background: !adAmount ? "#1E293B" : "#60A5FA", color: !adAmount ? "#4B5B73" : "#061210", fontSize: 16, fontWeight: 600, cursor: !adAmount ? "default" : "pointer", fontFamily: "inherit" }}>Registrar inversión</button>
              </>
            )}
          </div>
        )}
      </div>

      {/* ===== NAV ===== */}
      <div style={{ position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 420, display: "flex", justifyContent: "center", alignItems: "center", gap: 32, padding: "10px 0 18px", background: "linear-gradient(transparent, #080C14 30%)", borderTop: "1px solid #1E293B55" }}>
        <button onClick={() => setView("dashboard")} style={{ background: "none", border: "none", cursor: "pointer", textAlign: "center", padding: 8 }}>
          <div style={{ fontSize: 20, marginBottom: 2, opacity: (view === "dashboard" || view === "add") ? 1 : 0.35 }}>📊</div>
          <div style={{ fontSize: 10, color: (view === "dashboard" || view === "add") ? "#34D399" : "#4B5B73", fontWeight: 500, ...S.mono }}>Gastos</div>
        </button>

        <button onClick={() => (view === "ads" || view === "addAd") ? setView("addAd") : setView("add")} style={{
          background: (view === "ads" || view === "addAd") ? "#60A5FA" : "#34D399",
          border: "none", width: 52, height: 52, borderRadius: "50%", cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 26, color: "#061210", fontWeight: 300,
          boxShadow: `0 0 24px ${(view === "ads" || view === "addAd") ? "rgba(96,165,250,.3)" : "rgba(52,211,153,.3)"}`,
          marginTop: -16,
        }}>+</button>

        <button onClick={() => setView("ads")} style={{ background: "none", border: "none", cursor: "pointer", textAlign: "center", padding: 8 }}>
          <div style={{ fontSize: 20, marginBottom: 2, opacity: (view === "ads" || view === "addAd") ? 1 : 0.35 }}>📢</div>
          <div style={{ fontSize: 10, color: (view === "ads" || view === "addAd") ? "#60A5FA" : "#4B5B73", fontWeight: 500, ...S.mono }}>Ads</div>
        </button>
      </div>
    </div>
  );
}
