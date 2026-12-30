"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { Building2, Calculator, ClipboardList, Coins, FileText, LogOut, PlusCircle, RefreshCw, Wallet, Settings, Ruler } from "lucide-react";

type ProjectRow = { id:string; project_number:string; project_name:string; client_name:string; house_size:string; status:string; contract_amount:number };
type QuoteRow = { id:string; quotation_number:string; status:string; total_amount:number; created_at:string };
const money=(value:number)=>"Rs "+Number(value||0).toLocaleString("en-PK",{maximumFractionDigits:0});

export default function DashboardPage(){
  const router=useRouter();
  const supabase=getSupabaseBrowserClient();
  const [ready,setReady]=useState(false);
  const [email,setEmail]=useState("");
  const [projects,setProjects]=useState<ProjectRow[]>([]);
  const [quotes,setQuotes]=useState<QuoteRow[]>([]);
  const [projectCount,setProjectCount]=useState(0);
  const [quoteCount,setQuoteCount]=useState(0);
  const [expenseTotal,setExpenseTotal]=useState(0);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);

  async function loadWorkspace(){
    if(!supabase){router.replace("/login");return;}
    setLoading(true);setError("");
    const {data:{session}}=await supabase.auth.getSession();
    if(!session){router.replace("/login");return;}
    setEmail(session.user.email??"");
    const {data:profile,error:profileError}=await supabase.from("profiles").select("is_active").eq("user_id",session.user.id).maybeSingle();
    if(profileError||!profile||!profile.is_active){await supabase.auth.signOut();router.replace("/login");return;}
    const [projectResult,quoteResult,expenseResult,recentProjects,recentQuotes]=await Promise.all([
      supabase.from("projects").select("id",{count:"exact",head:true}),
      supabase.from("quotations").select("id",{count:"exact",head:true}),
      supabase.from("project_expenses").select("amount"),
      supabase.from("projects").select("id,project_number,project_name,client_name,house_size,status,contract_amount").order("created_at",{ascending:false}).limit(5),
      supabase.from("quotations").select("id,quotation_number,status,total_amount,created_at").order("created_at",{ascending:false}).limit(5),
    ]);
    if(projectResult.error||quoteResult.error||expenseResult.error||recentProjects.error||recentQuotes.error){
      setError([projectResult.error,quoteResult.error,expenseResult.error,recentProjects.error,recentQuotes.error].find(Boolean)?.message??"Unable to load dashboard data.");
    }
    setProjectCount(projectResult.count??0);setQuoteCount(quoteResult.count??0);
    setExpenseTotal((expenseResult.data??[]).reduce((sum,row)=>sum+Number(row.amount||0),0));
    setProjects((recentProjects.data??[]) as ProjectRow[]);setQuotes((recentQuotes.data??[]) as QuoteRow[]);
    setReady(true);setLoading(false);
  }
  useEffect(()=>{void loadWorkspace();},[]);
  async function signOut(){if(supabase)await supabase.auth.signOut();router.replace("/login");router.refresh();}
  if(!ready)return <main className="authLoading"><div className="authSpinner"/><p>Preparing your company dashboard…</p></main>;
  return <main className="dashShell">
    <header className="dashTop"><Link href="/dashboard" className="dashBrand"><span><Building2 size={22}/></span><b>BuildCost Pakistan</b></Link><div className="dashUser"><div><b>{email}</b><small>Signed-in user</small></div><button onClick={signOut}><LogOut size={15}/> Sign out</button></div></header>
    <section className="dashContent">
      <div className="dashWelcome"><div><p className="dashEyebrow">COMPANY WORKSPACE · LAHORE</p><h1>Dashboard</h1><p>Overview of your construction projects, quotations and recorded expenses.</p></div><Link className="dashPrimary" href="/"> <FileText size={17}/> Manage Quotations</Link></div>
      {error&&<div className="dashError">Some dashboard information could not be loaded: {error}</div>}
      <div className="dashStats">
        <article><span className="dashIcon"><Building2 size={19}/></span><small>Total projects</small><strong>{projectCount}</strong><em>Projects visible to your account</em></article>
        <article><span className="dashIcon"><FileText size={19}/></span><small>Total quotations</small><strong>{quoteCount}</strong><em>All accessible quotations</em></article>
        <article><span className="dashIcon"><Wallet size={19}/></span><small>Recorded expenses</small><strong>{money(expenseTotal)}</strong><em>Actual expenses entered so far</em></article>
        
      </div>
      <div className="dashQuick"><Link href="/projects" className="quickCard"><Building2 size={21}/><span><b>Project Management</b><small>Create and manage construction projects</small></span></Link><Link href="/boq-catalogue" className="quickCard"><ClipboardList size={21}/><span><b>BOQ Item Catalogue</b><small>Manage the master list of construction items</small></span></Link><Link href="/boq-templates" className="quickCard"><ClipboardList size={21}/><span><b>BOQ Templates</b><small>Manage reusable house BOQ templates</small></span></Link><Link href="/covered-area" className="quickCard"><Ruler size={21}/><span><b>Covered Area Settings</b><small>Configure default covered area per house size</small></span></Link><Link href="/quotations" className="quickCard"><FileText size={21}/><span><b>Quotation Management</b><small>Search quotations and update their status</small></span></Link><Link href="/rates" className="quickCard"><Coins size={21}/><span><b>Material & Labour Rates</b><small>Manage Lahore rate cards and history</small></span></Link><Link href="/settings" className="quickCard"><Settings size={21}/><span><b>Company Settings</b><small>Company profile and quotation branding</small></span></Link><Link href="/expenses" className="quickCard"><Wallet size={21}/><span><b>Project Expenses</b><small>Record material, labour and other costs</small></span></Link><Link href="/reports" className="quickCard"><Calculator size={21}/><span><b>Profit & Loss Reports</b><small>Compare contract amounts with actual expenses</small></span></Link><Link href="/" className="quickCard"><PlusCircle size={21}/><span><b>New BOQ / Estimate</b><small>Prepare a house construction estimate</small></span></Link><Link href="/" className="quickCard"><FileText size={21}/><span><b>Quotation workspace</b><small>Continue to quotation preparation</small></span></Link><button className="quickCard" onClick={()=>void loadWorkspace()}><RefreshCw size={21}/><span><b>Refresh dashboard</b><small>Reload latest database figures</small></span></button></div>
      <div className="dashColumns">
        <section className="dashPanel"><div className="dashPanelHead"><div><h2>Recent projects</h2><p>Latest construction projects</p></div><span>{projectCount} total</span></div>
          {loading?<p className="dashEmpty">Loading projects…</p>:projects.length===0?<p className="dashEmpty">No projects yet. Create your first project from the project workspace.</p>:<div className="dashTable"><div className="dashTableRow dashTableHeader"><span>Project</span><span>House size</span><span>Status</span><span>Contract</span></div>{projects.map(p=><div className="dashTableRow" key={p.id}><span><b>{p.project_name}</b><small>{p.project_number} · {p.client_name}</small></span><span>{p.house_size}</span><span><i className={`statusDot ${p.status}`}/>{p.status.replaceAll("_"," ")}</span><span>{money(p.contract_amount)}</span></div>)}</div>}
        </section>
        <section className="dashPanel"><div className="dashPanelHead"><div><h2>Recent quotations</h2><p>Latest quotation activity</p></div><span>{quoteCount} total</span></div>
          {loading?<p className="dashEmpty">Loading quotations…</p>:quotes.length===0?<p className="dashEmpty">No quotations have been saved yet.</p>:<div className="dashQuoteList">{quotes.map(q=><div className="dashQuote" key={q.id}><span className="quoteIcon"><FileText size={17}/></span><span><b>{q.quotation_number}</b><small>{new Date(q.created_at).toLocaleDateString("en-PK")} · {q.status}</small></span><strong>{money(q.total_amount)}</strong></div>)}</div>}
        </section>
      </div>
      <p className="dashFootnote"><Coins size={14}/> Profit/loss figures are indicative and depend on complete, accurate expense records.</p>
    </section>
  </main>;
}
