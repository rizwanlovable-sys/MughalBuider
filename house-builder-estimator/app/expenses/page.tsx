"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { ArrowLeft, Plus, RefreshCw, Wallet } from "lucide-react";

type Project = { id: string; project_number: string; project_name: string };
type Expense = {
  id: string;
  project_id: string;
  expense_type: string;
  description: string;
  amount: number;
  expense_date: string;
  vendor_name: string | null;
};
type ProjectBoqItem = {
  id: string;
  description: string;
  item_type: string | null;
  unit: string;
  quantity: number;
  material_rate: number;
  labour_rate: number;
};

type ExpenseType = "material" | "labour" | "transport" | "equipment" | "other";
const money = (v: number) => `Rs ${Number(v || 0).toLocaleString("en-PK", { maximumFractionDigits: 0 })}`;
const expenseTypes: { value: ExpenseType; label: string }[] = [
  { value: "material", label: "Material purchase" },
  { value: "labour", label: "Labour payment" },
  { value: "transport", label: "Transport" },
  { value: "equipment", label: "Equipment" },
  { value: "other", label: "Other / Custom Expense" },
];

function matchesExpenseType(item: ProjectBoqItem, type: ExpenseType) {
  const classification = (item.item_type || "").toLowerCase();
  const description = (item.description || "").toLowerCase();
  if (type === "material") return Number(item.material_rate || 0) > 0 || classification.includes("material");
  if (type === "labour") return Number(item.labour_rate || 0) > 0 || classification.includes("labour") || classification.includes("labor");
  if (type === "transport") return classification.includes("transport") || /transport|delivery|freight|cartage|loading|unloading/.test(description);
  if (type === "equipment") return classification.includes("equipment") || /equipment|machinery|machine|rental|scaffolding|mixer|excavator/.test(description);
  return false;
}

export default function ExpensesPage() {
  const router = useRouter();
  const supabase = getSupabaseBrowserClient();
  const [projects, setProjects] = useState<Project[]>([]);
  const [rows, setRows] = useState<Expense[]>([]);
  const [boqItems, setBoqItems] = useState<ProjectBoqItem[]>([]);
  const [show, setShow] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [boqLoading, setBoqLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [descriptionMode, setDescriptionMode] = useState<"boq" | "custom">("boq");
  const [descriptionSearch, setDescriptionSearch] = useState("");
  const [f, setF] = useState({
    project_id: "",
    expense_type: "material" as ExpenseType,
    description: "",
    amount: "",
    expense_date: new Date().toISOString().slice(0, 10),
    vendor_name: "",
  });

  async function load() {
    if (!supabase) { router.replace("/login"); return; }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.replace("/login"); return; }
    const { data: profile } = await supabase.from("profiles").select("is_active").eq("user_id", session.user.id).maybeSingle();
    if (!profile?.is_active) { await supabase.auth.signOut(); router.replace("/login"); return; }
    const [p, e] = await Promise.all([
      supabase.from("projects").select("id,project_number,project_name").order("created_at", { ascending: false }),
      supabase.from("project_expenses").select("id,project_id,expense_type,description,amount,expense_date,vendor_name").order("expense_date", { ascending: false }),
    ]);
    if (p.error || e.error) setError(p.error?.message || e.error?.message || "Unable to load expenses");
    setProjects((p.data ?? []) as Project[]);
    setRows((e.data ?? []) as Expense[]);
    if (!f.project_id && p.data?.[0]) setF(x => ({ ...x, project_id: p.data![0].id }));
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    let active = true;
    async function loadProjectBoq() {
      setBoqItems([]);
      setF(current => ({ ...current, description: "" }));
      setDescriptionSearch("");
      setDescriptionMode("boq");
      if (!supabase || !f.project_id) return;
      setBoqLoading(true);
      const { data, error: boqError } = await supabase
        .from("project_boq_items")
        .select("id,description,item_type,unit,quantity,material_rate,labour_rate")
        .eq("project_id", f.project_id)
        .order("sort_order", { ascending: true });
      if (!active) return;
      if (boqError) setError(`Unable to load this project's BOQ items: ${boqError.message}`);
      setBoqItems((data ?? []) as ProjectBoqItem[]);
      setBoqLoading(false);
    }
    void loadProjectBoq();
    return () => { active = false; };
  }, [supabase, f.project_id]);

  const matchingBoqItems = useMemo(
    () => boqItems.filter(item => matchesExpenseType(item, f.expense_type)),
    [boqItems, f.expense_type],
  );
  const visibleBoqItems = useMemo(() => {
    const query = descriptionSearch.trim().toLowerCase();
    return matchingBoqItems.filter(item => !query || item.description.toLowerCase().includes(query));
  }, [matchingBoqItems, descriptionSearch]);

  function changeExpenseType(value: ExpenseType) {
    setF(current => ({ ...current, expense_type: value, description: "" }));
    setDescriptionSearch("");
    setDescriptionMode(value === "other" ? "custom" : "boq");
  }

  function editExpense(row: Expense) {
    setEditingId(row.id); setF({ project_id: row.project_id, expense_type: row.expense_type as ExpenseType, description: row.description, amount: String(row.amount), expense_date: row.expense_date, vendor_name: row.vendor_name || "" });
    setDescriptionMode("custom"); setDescriptionSearch(row.description); setShow(true); setError("");
  }
  async function deleteExpense(row: Expense) {
    if (!supabase || !window.confirm(`Delete expense “${row.description}” (${money(row.amount)})?`)) return;
    const { data: deleted, error: deleteError } = await supabase.from("project_expenses").delete().eq("id", row.id).select("id");
    if (deleteError) setError(deleteError.message); else if (!deleted?.length) setError("No expense was deleted. Check authenticated delete permissions in Supabase."); else { setNotice("Expense deleted successfully."); await load(); }
  }

  async function save(ev: FormEvent) {
    ev.preventDefault();
    if (!supabase) return;
    if (!f.project_id) { setError("Please select a project."); return; }
    if (!f.description.trim()) { setError("Please select a BOQ item or enter a custom description."); return; }
    setSaving(true);
    setError("");
    setNotice("");
    const { data: { user } } = await supabase.auth.getUser();
    const payload = {
      project_id: f.project_id,
      expense_type: f.expense_type,
      description: f.description.trim(),
      amount: Number(f.amount),
      expense_date: f.expense_date,
      vendor_name: f.vendor_name || null,
      ...(editingId ? {} : { created_by: user?.id }),
    };
    const result = editingId ? await supabase.from("project_expenses").update(payload).eq("id", editingId) : await supabase.from("project_expenses").insert(payload);
    if (result.error) setError(result.error.message);
    else {
      setNotice("Expense saved successfully.");
      setF(current => ({ ...current, description: "", amount: "", vendor_name: "" }));
      setDescriptionSearch("");
      setShow(false);
      setEditingId(null);
      await load();
    }
    setSaving(false);
  }

  const total = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const materialTotal = rows.filter(row => row.expense_type === "material").reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const labourTotal = rows.filter(row => row.expense_type === "labour").reduce((sum, row) => sum + Number(row.amount || 0), 0);

  return (
    <main className="moduleShell">
      <header className="moduleTop">
        <Link href="/dashboard" className="moduleBrand"><Wallet size={22} /> BuildCost Pakistan</Link>
        <Link href="/dashboard" className="moduleBack"><ArrowLeft size={15} /> Dashboard</Link>
      </header>
      <section className="moduleContent">
        <div className="moduleHeading">
          <div><small>PROJECT COST CONTROL · LAHORE</small><h1>Project Expenses</h1><p>Record actual material purchases, labour payments and other project costs.</p></div>
          <button className="modulePrimary" onClick={() => { setEditingId(null); setF(current => ({ ...current, description: "", amount: "", vendor_name: "" })); setShow(!show); }}><Plus size={16} /> Add Expense</button>
        </div>
        {error && <div className="moduleError">{error}</div>}
        {notice && <div className="moduleSuccess">{notice}</div>}
        <div className="dashStats">
          <article><span className="dashIcon"><Wallet size={19} /></span><small>Total recorded expenses</small><strong>{money(total)}</strong><em>{rows.length} entries</em></article>
          <article><span className="dashIcon"><Wallet size={19} /></span><small>Material purchases</small><strong>{money(materialTotal)}</strong><em>Actual material cost</em></article>
          <article><span className="dashIcon"><Wallet size={19} /></span><small>Labour payments</small><strong>{money(labourTotal)}</strong><em>Actual labour cost</em></article>
        </div>

        {show && (
          <form className="moduleForm" onSubmit={save}>
            <h2>{editingId ? "Edit project expense" : "Record project expense"}</h2>
            <div className="moduleGrid">
              <label>Project
                <select required value={f.project_id} onChange={e => setF(current => ({ ...current, project_id: e.target.value }))}>
                  <option value="">Select project</option>
                  {projects.map(project => <option key={project.id} value={project.id}>{project.project_number} · {project.project_name}</option>)}
                </select>
              </label>
              <label>Expense type
                <select value={f.expense_type} onChange={e => changeExpenseType(e.target.value as ExpenseType)}>
                  {expenseTypes.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
                </select>
              </label>

              {f.expense_type !== "other" && (
                <label className="moduleFull">Description source
                  <select value={descriptionMode} onChange={e => { setDescriptionMode(e.target.value as "boq" | "custom"); setF(current => ({ ...current, description: "" })); setDescriptionSearch(""); }}>
                    <option value="boq">Select from this project's BOQ items</option>
                    <option value="custom">Other / Custom Expense</option>
                  </select>
                </label>
              )}

              {descriptionMode === "boq" && f.expense_type !== "other" ? (
                <label className="moduleFull">Search and select BOQ item
                  <input
                    required
                    list="project-boq-expense-options"
                    value={descriptionSearch}
                    onChange={e => {
                      const value = e.target.value;
                      setDescriptionSearch(value);
                      const exact = matchingBoqItems.find(item => item.description.toLowerCase() === value.trim().toLowerCase());
                      setF(current => ({ ...current, description: exact ? exact.description : "" }));
                    }}
                    placeholder={boqLoading ? "Loading project BOQ items…" : matchingBoqItems.length ? "Type to search BOQ items" : "No matching BOQ items — choose custom expense"}
                    disabled={!f.project_id || boqLoading || matchingBoqItems.length === 0}
                  />
                  <datalist id="project-boq-expense-options">
                    {visibleBoqItems.map(item => <option key={item.id} value={item.description}>{item.unit ? `${item.unit} · Qty ${item.quantity}` : "Project BOQ item"}</option>)}
                  </datalist>
                  <small>{boqLoading ? "Loading selected project's BOQ…" : `${matchingBoqItems.length} matching item(s) from this project's applied BOQ.`}</small>
                </label>
              ) : (
                <label className="moduleFull">Custom description
                  <input required value={f.description} onChange={e => setF(current => ({ ...current, description: e.target.value }))} placeholder="Enter expense description (e.g. site delivery charges)" />
                </label>
              )}

              <label>Amount (PKR)<input required type="number" min="0.01" step="0.01" value={f.amount} onChange={e => setF(current => ({ ...current, amount: e.target.value }))} /></label>
              <label>Expense date<input required type="date" value={f.expense_date} onChange={e => setF(current => ({ ...current, expense_date: e.target.value }))} /></label>
              <label>Vendor / Payee<input value={f.vendor_name} onChange={e => setF(current => ({ ...current, vendor_name: e.target.value }))} placeholder="Optional" /></label>
            </div>
            <div className="moduleFormActions">
              <button type="button" className="moduleSecondary" onClick={() => { setShow(false); setEditingId(null); }}>Cancel</button>
              <button disabled={saving || !projects.length || (descriptionMode === "boq" && f.expense_type !== "other" && !f.description)} className="modulePrimary">{saving ? "Saving…" : editingId ? "Update Expense" : "Save Expense"}</button>
            </div>
          </form>
        )}

        <section className="modulePanel">
          <div className="modulePanelHead"><div><h2>Expense ledger</h2><p>Expenses visible under your project permissions</p></div><button className="moduleSecondary" onClick={() => void load()}><RefreshCw size={15} /> Refresh</button></div>
          {loading ? <p className="moduleEmpty">Loading expenses…</p> : rows.length === 0 ? <p className="moduleEmpty">No expenses recorded yet.</p> : (
            <div className="moduleTableWrap"><table className="moduleTable"><thead><tr><th>Date</th><th>Project</th><th>Type</th><th>Description</th><th>Vendor / Payee</th><th>Amount</th><th>Actions</th></tr></thead><tbody>
              {rows.map(row => <tr key={row.id}><td>{row.expense_date}</td><td>{projects.find(project => project.id === row.project_id)?.project_name || "Project"}</td><td>{expenseTypes.find(type => type.value === row.expense_type)?.label || row.expense_type}</td><td>{row.description}</td><td>{row.vendor_name || "—"}</td><td><b>{money(row.amount)}</b></td><td><button className="moduleSecondary" onClick={() => editExpense(row)}>Edit</button> <button className="moduleSecondary" onClick={() => void deleteExpense(row)}>Delete</button></td></tr>)}
            </tbody></table></div>
          )}
        </section>
        <p className="moduleHint">Actual project cost is calculated from recorded material purchases, labour payments and other expenses. BOQ descriptions are suggestions from the selected project's applied BOQ; the amount you enter is the actual amount paid.</p>
      </section>
    </main>
  );
}
