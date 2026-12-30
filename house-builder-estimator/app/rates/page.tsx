
"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { ArrowLeft, Plus, RefreshCw, History } from "lucide-react";

type CatalogueItem={id:string;description:string;unit:string};
type Rate = {
  id: string;
  boq_item_id: string | null;
  item_name: string;
  rate_type: string;
  category: string | null;
  unit: string;
  rate: number;
  city: string;
  effective_from: string;
  effective_to: string | null;
  notes: string | null;
  created_at: string;
};

const RATE_CATEGORIES = ["Standard", "VIP", "Premium"] as const;

type RateCategory = (typeof RATE_CATEGORIES)[number];

const money = (v: number) =>
  "Rs " +
  Number(v || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  });

const initialForm = () => ({
  boq_item_id: "",
  item_name: "",
  rate_type: "material",
  category: "Standard" as RateCategory,
  unit: "Per unit",
  rate: "",
  effective_from: new Date().toISOString().slice(0, 10),
  effective_to: "",
  notes: "",
});

export default function RatesPage() {
  const router = useRouter();
  const supabase = getSupabaseBrowserClient();

  const [rows, setRows] = useState<Rate[]>([]);
  const [catalogue,setCatalogue]=useState<CatalogueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kind, setKind] = useState("all");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(initialForm);

  async function load() {
    if (!supabase) {
      router.replace("/login");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session) {
        router.replace("/login");
        return;
      }

      const {data:catalogueRows,error:catalogueError}=await supabase.from("boq_item_catalogue").select("id,description,unit").eq("is_active",true).order("description");
      if(catalogueError)throw catalogueError;
      setCatalogue((catalogueRows??[]) as CatalogueItem[]);
      const { data, error: queryError } = await supabase
        .from("rate_cards")
        .select(
          "id,boq_item_id,item_name,rate_type,category,unit,rate,city,effective_from,effective_to,notes,created_at"
        )
        .eq("city", "Lahore")
        .order("effective_from", { ascending: false });

      if (queryError) throw queryError;

      setRows((data ?? []) as Rate[]);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to load rate records."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase || saving) return;

    setSaving(true);
    setError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        throw new Error("Please sign in again.");
      }

      const category = String(form.category ?? "").trim();

      if (
        !RATE_CATEGORIES.includes(category as RateCategory)
      ) {
        throw new Error(
          "Please select Standard, VIP, or Premium."
        );
      }

      const selectedItem=catalogue.find(x=>x.id===form.boq_item_id);
      const itemName = selectedItem?.description || "";
      const unit = selectedItem?.unit || "";
      const rateValue = Number(form.rate);

      if (!form.boq_item_id || !itemName) {
        throw new Error("Please select a BOQ item from the catalogue.");
      }

      if (!unit) {
        throw new Error("Please enter the rate unit.");
      }

      if (
        form.rate.trim() === "" ||
        !Number.isFinite(rateValue) ||
        rateValue < 0
      ) {
        throw new Error("Please enter a valid rate.");
      }

      if (!form.effective_from) {
        throw new Error("Please select an effective date.");
      }

      const payload = {
        boq_item_id: form.boq_item_id,
        item_name: itemName,
        rate_type: form.rate_type,
        category,
        unit,
        rate: rateValue,
        city: "Lahore",
        effective_from: form.effective_from,
        effective_to: form.effective_to || null,
        notes: String(form.notes ?? "").trim() || null,
        created_by: user.id,
      };

      const result = editingId ? await supabase.from("rate_cards").update(payload).eq("id", editingId) : await supabase.from("rate_cards").insert(payload);
      if (result.error) throw result.error;

      setShow(false);
      setEditingId(null);
      setForm(initialForm());

      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to save rate. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  async function editRate(r: Rate) {
    setEditingId(r.id); setForm({ boq_item_id:r.boq_item_id||catalogue.find(c=>c.description.toLowerCase()===r.item_name.toLowerCase()&&c.unit.toLowerCase()===r.unit.toLowerCase())?.id||"", item_name:r.item_name, rate_type:r.rate_type, category:(r.category||"Standard") as RateCategory, unit:r.unit, rate:String(r.rate), effective_from:r.effective_from, effective_to:r.effective_to||"", notes:r.notes||"" }); setShow(true); setError("");
  }

  async function deleteRate(r: Rate) {
    if (!supabase || !window.confirm(`Delete rate record for ${r.item_name}?`)) return;
    const { data: deleted, error } = await supabase.from("rate_cards").delete().eq("id", r.id).select("id");
    if (error) setError(error.message); else if (!deleted?.length) setError("No rate record was deleted. Check authenticated delete permissions in Supabase."); else await load();
  }

  const visible = rows.filter(
    (r) =>
      (kind === "all" || r.rate_type === kind) &&
      `${r.item_name} ${r.category || ""} ${r.unit}`
        .toLowerCase()
        .includes(search.toLowerCase())
  );

  return (
    <main className="moduleShell">
      <header className="moduleTop">
        <Link href="/dashboard" className="moduleBrand">
          BuildCost Pakistan
        </Link>

        <Link href="/dashboard" className="moduleBack">
          <ArrowLeft size={15} />
          Dashboard
        </Link>
      </header>

      <section className="moduleContent">
        <div className="moduleHeading">
          <div>
            <small>RATE MANAGEMENT · LAHORE ONLY</small>
            <h1>Material & Labour Rates</h1>
            <p>
              Maintain current rates and preserve previous rates as
              history. Select a master BOQ item. Its description and unit are inherited automatically; maintain separate Material and Labour rates by category.
            </p>
          </div>

          <button
            type="button"
            className="modulePrimary"
            onClick={() => {
              setError("");
              if (show) { setEditingId(null); setForm(initialForm()); }
              setShow(!show);
            }}
          >
            <Plus size={16} />
            Add new rate
          </button>
        </div>

        {error && (
          <div className="moduleError" role="alert">
            {error}
          </div>
        )}

        {show && (
          <form className="moduleForm" onSubmit={save}>
            <h2>{editingId ? "Edit rate card entry" : "Add rate card entry"}</h2>

            <p className="moduleHint">
              Select a catalogue item. A new entry preserves rate history; existing
              rate records are not overwritten.
            </p>

            <div className="moduleGrid">
              <label>
                Rate type

                <select
                  value={form.rate_type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      rate_type: e.target.value,
                    })
                  }
                >
                  <option value="material">Material</option>
                  <option value="labour">Labour</option>
                </select>
              </label>

              <label>
                BOQ item
                <select required value={form.boq_item_id} onChange={(e)=>{const item=catalogue.find(x=>x.id===e.target.value);setForm({...form,boq_item_id:e.target.value,item_name:item?.description||"",unit:item?.unit||""});}}>
                  <option value="">Select BOQ item from catalogue</option>
                  {catalogue.map(item=><option key={item.id} value={item.id}>{item.description} · {item.unit}</option>)}
                </select>
              </label>

              <label>
                Category

                <select
                  required
                  value={form.category}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      category: e.target.value as RateCategory,
                    })
                  }
                >
                  <option value="">Select category</option>

                  {RATE_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Unit

                <input value={form.unit} readOnly placeholder="Inherited from BOQ Item Catalogue" />
              </label>

              <label>
                Rate (PKR)

                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.rate}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      rate: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Effective from

                <input
                  required
                  type="date"
                  value={form.effective_from}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      effective_from: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Effective to (optional)
                <input type="date" value={form.effective_to} onChange={(e) => setForm({ ...form, effective_to: e.target.value })} />
              </label>

              <label className="moduleFull">
                Notes

                <input
                  value={form.notes}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      notes: e.target.value,
                    })
                  }
                  placeholder="Supplier, specification or rate source"
                />
              </label>
            </div>

            <div className="moduleFormActions">
              <button
                type="button"
                className="moduleSecondary"
                disabled={saving}
                onClick={() => {
                  setShow(false);
                  setEditingId(null);
                  setForm(initialForm());
                  setError("");
                }}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="modulePrimary"
              >
                {saving ? "Saving…" : editingId ? "Update rate" : "Save rate"}
              </button>
            </div>
          </form>
        )}

        <div className="moduleToolbar">
          <div className="moduleSearch">
            <input
              placeholder="Search item, category or unit"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="all">All rates</option>
            <option value="material">Materials</option>
            <option value="labour">Labour</option>
          </select>

          <button
            type="button"
            className="moduleSecondary"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>

        <section className="modulePanel">
          <div className="modulePanelHead">
            <div>
              <h2>Lahore rate history</h2>
              <p>
                {visible.length} rate record(s) · Newest effective
                date first
              </p>
            </div>

            <span>
              <History size={14} />
              History
            </span>
          </div>

          {loading ? (
            <p className="moduleEmpty">Loading rates…</p>
          ) : visible.length === 0 ? (
            <p className="moduleEmpty">
              No rate records found. Add the first material or
              labour rate.
            </p>
          ) : (
            <div className="moduleTableWrap">
              <table className="moduleTable">
                <thead>
                  <tr>
                    <th>Item / work</th>
                    <th>Type</th>
                    <th>Category</th>
                    <th>Unit</th>
                    <th>Rate</th>
                    <th>Effective from</th>
                    <th>Effective to</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {visible.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <b>{r.item_name}</b>
                        {r.notes && <small>{r.notes}</small>}
                      </td>

                      <td>{r.rate_type}</td>
                      <td>{r.category || "—"}</td>
                      <td>{r.unit}</td>
                      <td>
                        <b>{money(r.rate)}</b>
                      </td>
                      <td>{r.effective_from}</td>
                      <td>{r.effective_to || "Current / open"}</td>
                      <td><button className="moduleSecondary" onClick={() => void editRate(r)}>Edit all fields</button> <button className="moduleSecondary" onClick={() => void deleteRate(r)}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="moduleHint">
          All authenticated users can add, edit, and delete Lahore rate records. Changes do not rewrite saved quotation snapshots.
        </p>
      </section>
    </main>
  );
}
