"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { ArrowLeft, Save, Ruler } from "lucide-react";

const HOUSE_SIZES = ["3 Marla", "5 Marla", "7 Marla", "10 Marla", "1 Kanal"];
type AreaRow = { house_size: string; covered_area_sqft: number | null };

export default function HouseSizeSettingsPage() {
  const router = useRouter();
  const supabase = getSupabaseBrowserClient();
  const [rows, setRows] = useState<AreaRow[]>(HOUSE_SIZES.map(house_size => ({ house_size, covered_area_sqft: null })));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) { router.replace("/login"); return; }
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.replace("/login"); return; }
      const { data: profile, error: profileError } = await supabase.from("profiles").select("is_active").eq("user_id", session.user.id).maybeSingle();
      if (profileError || !profile?.is_active) { await supabase.auth.signOut(); router.replace("/login"); return; }
      const { data, error } = await supabase.from("house_size_settings").select("house_size,covered_area_sqft");
      if (!alive) return;
      if (error) setMessage(`Unable to load covered-area settings: ${error.message}`);
      else {
        const saved = new Map((data ?? []).map((r: any) => [r.house_size, r.covered_area_sqft]));
        setRows(HOUSE_SIZES.map(house_size => ({ house_size, covered_area_sqft: saved.has(house_size) ? Number(saved.get(house_size)) : null })));
      }
      setLoading(false);
    }
    void load();
    return () => { alive = false; };
  }, [router, supabase]);

  function updateArea(house_size: string, value: string) {
    setRows(current => current.map(row => row.house_size === house_size ? { ...row, covered_area_sqft: value.trim() === "" ? null : Number(value) } : row));
  }

  async function save() {
    if (!supabase) return;
    const invalid = rows.find(row => row.covered_area_sqft !== null && (!Number.isFinite(row.covered_area_sqft) || row.covered_area_sqft <= 0));
    if (invalid) { setMessage(`Enter a valid positive covered area for ${invalid.house_size}, or leave it blank.`); return; }
    setSaving(true); setMessage("");
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("house_size_settings").upsert(rows.map(row => ({ house_size: row.house_size, covered_area_sqft: row.covered_area_sqft, updated_at: new Date().toISOString(), updated_by: user?.id ?? null })), { onConflict: "house_size" });
    setSaving(false);
    setMessage(error ? `Save failed: ${error.message}` : "Covered-area configuration saved. New estimates will use these values automatically.");
  }

  if (loading) return <main className="authLoading"><div className="authSpinner"/><p>Loading covered-area settings…</p></main>;
  return <main className="dashShell">
    <header className="dashTop"><Link href="/dashboard" className="dashBrand"><span><Ruler size={22}/></span><b>BuildCost Pakistan</b></Link><Link href="/dashboard" className="dashUser"><ArrowLeft size={15}/> Back to Dashboard</Link></header>
    <section className="dashContent">
      <div className="dashWelcome"><div><p className="dashEyebrow">ESTIMATION CONFIGURATION</p><h1>Covered Area Settings</h1><p>Configure default covered construction area for each house size. These values are used only as defaults; an estimator can override the area on an individual estimate.</p></div></div>
      <section className="dashPanel">
        <div className="dashPanelHead"><div><h2>House-size covered areas</h2><p>Enter covered area in square feet, not plot area.</p></div></div>
        <div className="dashTable">
          <div className="dashTableRow dashTableHeader areaSettingsRow"><span>House size</span><span>Default covered area (sq ft)</span></div>
          {rows.map(row => <div className="dashTableRow areaSettingsRow" key={row.house_size}><span><b>{row.house_size}</b></span><span><input aria-label={`${row.house_size} covered area in square feet`} type="number" min="1" step="1" value={row.covered_area_sqft ?? ""} placeholder="Not configured" onChange={event => updateArea(row.house_size, event.target.value)} /></span></div>)}
        </div>
        <p className="dashFootnote"><Ruler size={14}/> Leave a value blank if there is no standard default. The Per Sq Ft card will remain blank until an actual covered area is entered.</p>
        {message && <p className="notice">{message}</p>}
        <button className="dashPrimary areaSave" onClick={() => void save()} disabled={saving}>{saving ? "Saving…" : <><Save size={16}/> Save covered-area settings</>}</button>
      </section>
    </section>
  </main>;
}
