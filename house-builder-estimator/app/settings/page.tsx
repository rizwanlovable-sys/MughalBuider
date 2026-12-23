
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { ArrowLeft, Building2, Save } from "lucide-react";

type Settings = {
  id?: string | number;
  company_name: string;
  logo_url: string;
  address: string;
  phone: string;
  email: string;
  ntn: string;
  quotation_header: string;
  quotation_footer: string;
  payment_terms: string;
  bank_details: string;
};

const blank: Settings = {
  company_name: "",
  logo_url: "",
  address: "",
  phone: "",
  email: "",
  ntn: "",
  quotation_header: "",
  quotation_footer: "",
  payment_terms: "",
  bank_details: "",
};

const fields: {
  key: keyof Settings;
  label: string;
  placeholder: string;
  wide?: boolean;
}[] = [
  {
    key: "company_name",
    label: "Company name",
    placeholder: "Your construction company",
  },
  {
    key: "logo_url",
    label: "Company logo URL",
    placeholder: "https://...",
  },
  {
    key: "address",
    label: "Office address",
    placeholder: "Office address, Lahore",
    wide: true,
  },
  {
    key: "phone",
    label: "Phone number",
    placeholder: "+92 ...",
  },
  {
    key: "email",
    label: "Email address",
    placeholder: "info@example.com",
  },
  {
    key: "ntn",
    label: "NTN / Tax number",
    placeholder: "Optional",
  },
  {
    key: "quotation_header",
    label: "Quotation header text",
    placeholder: "Optional text displayed on quotations",
    wide: true,
  },
  {
    key: "payment_terms",
    label: "Payment terms",
    placeholder: "Enter agreed payment schedule and conditions",
    wide: true,
  },
  {
    key: "bank_details",
    label: "Bank details",
    placeholder: "Bank name, account title, IBAN",
    wide: true,
  },
  {
    key: "quotation_footer",
    label: "Quotation footer text",
    placeholder: "Thank you for your business",
    wide: true,
  },
];

export default function CompanySettingsPage() {
  const router = useRouter();
  const supabase = getSupabaseBrowserClient();

  const [form, setForm] = useState<Settings>(blank);
  const [rowId, setRowId] = useState<string | number | undefined>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let live = true;

    async function load() {
      try {
        if (!supabase) {
          router.replace("/login");
          return;
        }

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session) {
          router.replace("/login");
          return;
        }

        // Load existing company settings.
        // Do not use abortSignal(): it is not supported
        // by some Supabase client versions.
        const { data, error: queryError } = await supabase
          .from("company_settings")
          .select("*")
          .limit(1)
          .maybeSingle();

        if (queryError) throw queryError;

        if (!live) return;

        if (data) {
          setRowId(data.id);
          setForm({ ...blank, ...data });
        }
      } catch (e) {
        if (live) {
          setError(
            e instanceof Error
              ? e.message
              : "Unable to load company settings. Please try again."
          );
        }
      } finally {
        if (live) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      live = false;
    };
  }, [supabase, router]);

  async function save() {
    if (!supabase || saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session) {
        throw new Error(
          "Your login session has expired. Please sign in again."
        );
      }

      const payload = {
        company_name: form.company_name.trim(),
        logo_url: form.logo_url.trim() || null,
        address: form.address.trim() || null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        ntn: form.ntn.trim() || null,
        quotation_header: form.quotation_header.trim() || null,
        quotation_footer: form.quotation_footer.trim() || null,
        payment_terms: form.payment_terms.trim() || null,
        bank_details: form.bank_details.trim() || null,
      };

      if (!payload.company_name) {
        throw new Error("Please enter the company name.");
      }

      let data;
      let saveError;

      if (rowId) {
        // Update existing company settings.
        const result = await supabase
          .from("company_settings")
          .update(payload)
          .eq("id", rowId)
          .select("id")
          .maybeSingle();

        data = result.data;
        saveError = result.error;
      } else {
        // Create company settings if no record exists.
        const result = await supabase
          .from("company_settings")
          .insert(payload)
          .select("id")
          .single();

        data = result.data;
        saveError = result.error;
      }

      if (saveError) throw saveError;

      if (!data?.id) {
        throw new Error(
          "No settings record was returned. Check Supabase permissions and whether the existing record can be updated."
        );
      }

      setRowId(data.id);
      setMessage("Company settings saved successfully.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to save company settings. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="moduleShell">
      <header className="moduleTop">
        <Link href="/dashboard" className="moduleBrand">
          <Building2 size={22} />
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
            <small>COMPANY WORKSPACE · CONFIGURATION</small>
            <h1>Company Settings</h1>
            <p>Manage company information printed on quotations.</p>
          </div>
        </div>

        {error && (
          <div className="moduleError" role="alert">
            {error}
          </div>
        )}

        {message && (
          <div className="moduleSuccess" role="status">
            {message}
          </div>
        )}

        {loading ? (
          <p className="moduleEmpty">
            Loading company settings…
          </p>
        ) : (
          <section className="modulePanel">
            <div className="modulePanelHead">
              <div>
                <h2>Company profile and quotation details</h2>
                <p>
                  These details are intended for your quotation documents.
                </p>
              </div>

              <span className="moduleStatus">
                All signed-in users can edit
              </span>
            </div>

            <div className="moduleGrid settingsGrid">
              {fields.map((f) => (
                <label
                  className={f.wide ? "settingsWide" : ""}
                  key={f.key}
                >
                  {f.label}

                  {f.key.includes("header") ||
                  f.key.includes("footer") ||
                  f.key.includes("terms") ||
                  f.key.includes("bank") ||
                  f.key === "address" ? (
                    <textarea
                      rows={f.key === "address" ? 2 : 3}
                      value={String(form[f.key] ?? "")}
                      placeholder={f.placeholder}
                      onChange={(e) =>
                        setForm((v) => ({
                          ...v,
                          [f.key]: e.target.value,
                        }))
                      }
                    />
                  ) : (
                    <input
                      value={String(form[f.key] ?? "")}
                      placeholder={f.placeholder}
                      onChange={(e) =>
                        setForm((v) => ({
                          ...v,
                          [f.key]: e.target.value,
                        }))
                      }
                    />
                  )}
                </label>
              ))}
            </div>

            {form.logo_url && (
              <div className="settingsLogo">
                <img
                  src={form.logo_url}
                  alt="Company logo preview"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
                <span>Logo preview</span>
              </div>
            )}

            <div className="moduleFormActions">
              <button
                className="modulePrimary"
                disabled={saving || !form.company_name.trim()}
                onClick={() => void save()}
              >
                <Save size={15} />
                {saving
                  ? "Saving…"
                  : "Save company settings"}
              </button>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}
