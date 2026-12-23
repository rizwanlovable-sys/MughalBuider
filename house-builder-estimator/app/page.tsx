"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { Home, LayoutDashboard, FileText, Calculator, Settings, Search, Bell, Menu, Plus, Save, Download, Printer, ChevronDown, CheckCircle2, Layers, Hammer, Wallet, Ruler, X } from "lucide-react";

type Stage = "grey" | "finishing";
type Category = "Standard" | "VIP" | "Premium";
type Item = { id:string; section:string; name:string; unit:string; qty:number; rate:number; labourRate:number; stage:Stage };
const sizes = ["3 Marla","5 Marla","7 Marla","10 Marla","1 Kanal"];
const factors:Record<string,number> = {"3 Marla":0.62,"5 Marla":1,"7 Marla":1.32,"10 Marla":1.75,"1 Kanal":2.65};
const quality:Record<Category,number> = {Standard:1,VIP:1.18,Premium:1.38};
const initial:Item[] = [
 {id:"g1",section:"A-1",name:"Bricks (First Class)",unit:"Nos",qty:62500,rate:22,labourRate:3.5,stage:"grey"},
 {id:"g2",section:"A-1",name:"Sand (Fine Aggregate)",unit:"Cft",qty:5000,rate:85,labourRate:12,stage:"grey"},
 {id:"g3",section:"A-1",name:"Crush (Coarse Aggregate)",unit:"Cft",qty:2750,rate:145,labourRate:18,stage:"grey"},
 {id:"g4",section:"A-1",name:"Cement (OPC 50 kg Bag)",unit:"Bags",qty:740,rate:1450,labourRate:180,stage:"grey"},
 {id:"g5",section:"A-1",name:"Steel Grade-60",unit:"Ton",qty:5.1,rate:248000,labourRate:18000,stage:"grey"},
 {id:"g6",section:"A-2",name:"Plumbing conduiting — UPVC pipes & fittings",unit:"Sft",qty:2560,rate:50,labourRate:18,stage:"grey"},
 {id:"g7",section:"A-2",name:"Electrical conduiting & boxes",unit:"Sft",qty:2560,rate:60,labourRate:20,stage:"grey"},
 {id:"g8",section:"A-3",name:"Grey structure labour contractor",unit:"Sft",qty:2560,rate:550,labourRate:550,stage:"grey"},
 {id:"f1",section:"B-1",name:"Electrical wiring, switches & accessories",unit:"Sft",qty:2560,rate:320,labourRate:95,stage:"finishing"},
 {id:"f2",section:"B-2",name:"False ceiling works",unit:"Sft",qty:1800,rate:220,labourRate:90,stage:"finishing"},
 {id:"f3",section:"B-3",name:"Tiles & marble works",unit:"Sft",qty:2200,rate:650,labourRate:180,stage:"finishing"},
 {id:"f4",section:"B-4",name:"Aluminium windows",unit:"Sft",qty:280,rate:1800,labourRate:400,stage:"finishing"},
 {id:"f5",section:"B-5",name:"Wood work & doors",unit:"Job",qty:1,rate:1250000,labourRate:350000,stage:"finishing"},
 {id:"f6",section:"B-6",name:"Paint, polish & rock wall",unit:"Sft",qty:6500,rate:95,labourRate:28,stage:"finishing"},
 {id:"f7",section:"B-7",name:"Washroom fittings",unit:"Set",qty:4,rate:180000,labourRate:35000,stage:"finishing"},
 {id:"f8",section:"B-8",name:"Kitchen cabinets & counter",unit:"Job",qty:1,rate:650000,labourRate:150000,stage:"finishing"}
];
const money=(n:number)=>"Rs "+Math.round(n).toLocaleString("en-PK");
const compact=(n:number)=> n>=10000000 ? (n/10000000).toFixed(2)+" Crore" : n>=100000 ? (n/100000).toFixed(2)+" Lacs" : Math.round(n).toLocaleString("en-PK");
export default function HomePage(){
 const router = useRouter();
 const supabase = getSupabaseBrowserClient();
 const [authReady,setAuthReady] = useState(false);
 const [userEmail,setUserEmail] = useState("");
 const [userRole,setUserRole] = useState("staff");
 const [size,setSize]=useState("5 Marla"),[category,setCategory]=useState<Category>("Standard"),[stage,setStage]=useState<Stage>("grey");
 const [material,setMaterial]=useState(true),[items,setItems]=useState<Item[]>(initial),[tab,setTab]=useState("BOQ Workspace");
 const [client,setClient]=useState(""),[location,setLocation]=useState(""),[plot,setPlot]=useState("5 Marla"),[notice,setNotice]=useState("");
 const [rateCards,setRateCards]=useState<{item_name:string;rate_type:string;rate:number;effective_from:string}[]>([]); const [rateNotice,setRateNotice]=useState(""); const [ratesLoading,setRatesLoading]=useState(false);
 useEffect(()=>{
   if(!supabase){ router.replace("/login"); return; }
   let alive = true;
   const checkSession = async () => {
     const { data: { session } } = await supabase.auth.getSession();
     if(!alive) return;
     if(!session){ router.replace("/login"); return; }
     setUserEmail(session.user.email ?? "");
     const { data: profile, error } = await supabase
       .from("profiles")
       .select("role,is_active")
       .eq("user_id", session.user.id)
       .maybeSingle();
     if(!alive) return;
     if(error || !profile || !profile.is_active){
       await supabase.auth.signOut();
       router.replace("/login?error=profile");
       return;
     }
     setUserRole(profile.role);
     setAuthReady(true);
   };
   void checkSession();
   const { data: listener } = supabase.auth.onAuthStateChange((_event, session)=>{
     if(!session) router.replace("/login");
   });
   return ()=>{ alive=false; listener.subscription.unsubscribe(); };
 },[router,supabase]);
 const loadCurrentRates=async()=>{if(!supabase)return;setRatesLoading(true);setRateNotice("");const today=new Date().toISOString().slice(0,10);const {data,error}=await supabase.from("rate_cards").select("item_name,rate_type,rate,effective_from,effective_to").eq("city","Lahore").lte("effective_from",today).or(`effective_to.is.null,effective_to.gte.${today}`).order("effective_from",{ascending:false});if(error){setRateNotice(`Could not load Lahore rates: ${error.message}`);setRatesLoading(false);return;}const seen=new Set<string>();const active=(data??[]).filter((r:any)=>{const key=`${String(r.item_name).trim().toLowerCase()}|${r.rate_type}`;if(seen.has(key))return false;seen.add(key);return true;});setRateCards(active as any);setRateNotice(`${active.length} current Lahore rate record(s) loaded.`);setRatesLoading(false);};
 const applyCurrentRates=()=>{if(!rateCards.length){setRateNotice("No current Lahore rates found. Ask Admin to add rates first.");return;}let changed=0;setItems(prev=>prev.map(item=>{const key=item.name.trim().toLowerCase();const materialRate=rateCards.find(r=>r.item_name.trim().toLowerCase()===key&&r.rate_type==="material");const labourRate=rateCards.find(r=>r.item_name.trim().toLowerCase()===key&&r.rate_type==="labour");if(!materialRate&&!labourRate)return item;changed++;return {...item,rate:materialRate?Number(materialRate.rate):item.rate,labourRate:labourRate?Number(labourRate.rate):item.labourRate};}));setRateNotice(`${changed} BOQ line(s) matched and updated. Unmatched lines retain their existing rates.`);};
 const factor=factors[size];
 const adjusted=useMemo(()=>items.map(i=>({...i,qty:Math.round(i.qty*factor/factors["5 Marla"]*100)/100})),[items,factor]);
 const calc=(item:Item,includeMaterial=true)=> item.qty*(includeMaterial?item.rate:item.labourRate)*quality[category];
 const grey=adjusted.filter(i=>i.stage==="grey"), finish=adjusted.filter(i=>i.stage==="finishing");
 const greyTotal=grey.reduce((s,i)=>s+calc(i),0), finishTotal=finish.reduce((s,i)=>s+calc(i),0);
 const current=stage==="grey"?grey:finish, total=stage==="grey"?greyTotal:finishTotal;
 const materials= current.filter(i=>i.section!=="A-3").reduce((s,i)=>s+calc(i),0);
 const labour= current.filter(i=>i.section==="A-3" || (stage==="finishing" && i.id==="f1")).reduce((s,i)=>s+calc(i),0);
 const shownTotal=material?total:current.reduce((sum,item)=>sum+calc(item,false),0);
 const update=(id:string,key:"qty"|"rate",value:number)=>setItems(prev=>prev.map(i=>i.id===id?{...i,[key]:value}:i));
 async function save(){
   if(!supabase){setNotice("Add Supabase URL and anon key in .env.local, then restart the app.");return;}
   const {data:{user},error:userError}=await supabase.auth.getUser();
   if(userError||!user){setNotice("Your session has expired. Please sign in again.");router.replace("/login");return;}
   const reference=Date.now().toString();
   const projectNumber=`BCP-${reference}`;
   const quotationNumber=`BCQ-${reference}`;
   const {data:project,error:projectError}=await supabase.from("projects").insert({
     project_number:projectNumber,
     project_name:`${size} ${stage==="grey"?"Grey Structure":"Finishing"} - ${client||"Walk-in Client"}`,
     client_name:client||"Walk-in Client",
     site_address:location||null,
     city:"Lahore",
     house_size:size,
     category,
     status:"planning",
     contract_amount:shownTotal,
     created_by:user.id
   }).select("id").single();
   if(projectError||!project){setNotice(`Project save failed: ${projectError?.message??"No project record returned."}`);return;}
   const {data:quotation,error:quotationError}=await supabase.from("quotations").insert({
     project_id:project.id,
     quotation_number:quotationNumber,
     revision_number:1,
     construction_stage:stage==="grey"?"grey_structure":"finishing",
     category,
     include_material:material,
     status:"draft",
     subtotal:shownTotal,
     total_amount:shownTotal,
     created_by:user.id,
     notes:"Created from BuildCost Pakistan BOQ workspace."
   }).select("id").single();
   if(quotationError||!quotation){
     await supabase.from("projects").delete().eq("id",project.id);
     setNotice(`Quotation save failed: ${quotationError?.message??"No quotation record returned."}`);return;
   }
   const lines=current.map((item,index)=>({
     quotation_id:quotation.id,
     item_code:item.section,
     description:item.name,
     section_name:item.section,
     item_type:material?"material":"labour",
     unit:item.unit,
     quantity:item.qty,
     unit_rate_snapshot:material?item.rate:item.labourRate,
     rate_description_snapshot:material?"BOQ material rate":"BOQ labour rate",
     line_total:Math.round(item.qty*(material?item.rate:item.labourRate)*quality[category]*100)/100,
     sort_order:index
   }));
   const {error:itemError}=await supabase.from("quotation_items").insert(lines);
   if(itemError){setNotice(`Quotation ${quotationNumber} was created, but its BOQ lines could not be saved: ${itemError.message}`);return;}
   setNotice(`Quotation ${quotationNumber} saved successfully.`);
 }
 function exportCsv(){
   const rows=[["Section","Description","Unit","Quantity","Rate","Amount"],...current.map(i=>[i.section,i.name,i.unit,i.qty,i.rate,calc(i)])];
   const csv=rows.map(r=>r.join(",")).join("\n"); const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download=`${size}-${category}-${stage}-boq.csv`;a.click();URL.revokeObjectURL(a.href);
 }
 if(!authReady) return <main className="authLoading"><div className="authSpinner"/><p>Loading your BuildCost workspace…</p></main>;
 async function signOut(){ if(supabase) await supabase.auth.signOut(); router.replace("/login"); router.refresh(); }
 return <main>
  <header className="topbar"><div className="brand"><div className="logo">BC</div><div><b>BuildCost Pakistan</b><small>House Estimation & Quotations</small></div></div><div className="search"><Search size={16}/><span>Search projects, quotations, BOQs...</span><kbd>Ctrl K</kbd></div><button className="menuBtn"><Menu size={18}/> Menu</button><button className="bell"><Bell size={18}/></button><div className="owner"><div className="avatar">{userEmail.slice(0,1).toUpperCase()}</div><div><b>{userEmail || "Team member"}</b><small>{userRole.charAt(0).toUpperCase()+userRole.slice(1)}</small></div><button className="signOutBtn" onClick={signOut}>Sign out</button></div></header>
  <section className="hero"><div><div className="crumb">Dashboard　/　Estimation　/　{size}</div><h1>{size} House BOQ</h1><p>Construction estimate · {category} specification · Pakistan</p><div className="heroActions"><button className="primary" onClick={()=>setTab("Quotation Builder")}><Plus size={16}/> Make a Quotation</button><button className="light" onClick={()=>setNotice("BOQ template is ready to save once Supabase is connected.")}><Save size={15}/> Save as My BOQ</button></div></div><div className="stats"><div className="stat"><small><FileText size={13}/> TOTAL COST</small><strong>{compact(greyTotal+finishTotal)}</strong><span>Grey Structure + Finishing</span></div><div className="stat"><small><Ruler size={13}/> PER SQ FT</small><strong>{money((greyTotal+finishTotal)/Math.max(1,2560*factor))}</strong><span>Covered area estimate</span></div><div className="stat"><small><Layers size={13}/> GREY STRUCTURE</small><strong>{compact(greyTotal)}</strong><span>Structure estimate</span></div><div className="stat"><small><Hammer size={13}/> FINISHING</small><strong>{compact(finishTotal)}</strong><span>Finishing estimate</span></div></div></section>
  <nav className="tabs">{["BOQ Workspace","Ready Quotations","Cost Estimator","Rates & Cost Index"].map(t=><button key={t} className={tab===t?"active":""} onClick={()=>setTab(t)}>{t==="BOQ Workspace"?<Calculator size={14}/>:t==="Ready Quotations"?<FileText size={14}/>:<Wallet size={14}/>} {t}</button>)}</nav>
  <div className="workspace">
   <aside className="panel left"><h3>PROJECT SETUP</h3><label>HOUSE SIZE</label><select value={size} onChange={e=>setSize(e.target.value)}>{sizes.map(s=><option key={s}>{s}</option>)}</select><label>QUALITY CATEGORY</label><div className="quality">{(["Standard","VIP","Premium"] as Category[]).map(c=><button key={c} onClick={()=>setCategory(c)} className={category===c?"chosen":""}>{c}</button>)}</div><label>BOQ SECTIONS</label><div className="sectionLink" onClick={()=>setStage("grey")}><b>A · GREY STRUCTURE</b><strong>{compact(greyTotal)}</strong></div><div className="subLink">A-1　Main Materials <b>{compact(grey.filter(i=>i.section==="A-1").reduce((s,i)=>s+calc(i),0))}</b></div><div className="subLink">A-2　Other Materials & Services</div><div className="subLink">A-3　Labour Cost</div><div className="sectionLink" onClick={()=>setStage("finishing")}><b>B · FINISHING</b><strong>{compact(finishTotal)}</strong></div>{["Electrical Works","False Ceiling Works","Tiles & Marble Works","Aluminium Windows","Wood Works","Paint & Polish","Washroom Fittings"].map((x,i)=><div className="subLink" key={x}>B-{i+1}　{x}</div>)}<div className="saved"><CheckCircle2 size={14}/> All entries saved locally</div></aside>
   <section className="panel center">
    <div className="docHead"><div className="docBrand"><div className="docLogo">BC</div><div><b>BuildCost Pakistan</b><small>Engineers · Builders · Estimators</small></div></div><div className="docTitle"><h2>{tab==="Quotation Builder"?"QUOTATION BUILDER":"BILL OF QUANTITIES"}</h2><small>{size} · {category} Grade · Indicative rates</small></div></div>
    <div className="clientFields"><div><label>CLIENT</label><input value={client} onChange={e=>setClient(e.target.value)} placeholder="Client name"/></div><div><label>LOCATION</label><input value={location} onChange={e=>setLocation(e.target.value)} placeholder="Site location / city"/></div><div><label>PLOT</label><b>{size}</b></div><div><label>QUALITY</label><b>{category}</b></div></div>
    <div className="stageSwitch"><button className={stage==="grey"?"selected":""} onClick={()=>setStage("grey")}>PART A · GREY STRUCTURE</button><button className={stage==="finishing"?"selected":""} onClick={()=>setStage("finishing")}>PART B · FINISHING</button></div>
    <div className="tableTop"><div><h3>{stage==="grey"?"Grey Structure BOQ":"Finishing BOQ"}</h3><small>Adjust quantities and unit rates to match your project.</small><div className="rateTools"><button className="light" onClick={()=>void loadCurrentRates()} disabled={ratesLoading}>{ratesLoading?"Loading rates…":"Load current Lahore rates"}</button><button className="light" onClick={applyCurrentRates} disabled={!rateCards.length}>Apply matched rates</button></div>{rateNotice&&<small className="rateNotice">{rateNotice}</small>}</div><div className="materialToggle"><span>Include material</span><button className={material?"toggle on":"toggle"} onClick={()=>setMaterial(!material)}><i/></button></div></div>
    <div className="tableWrap"><table><thead><tr><th>NO.</th><th>DESCRIPTION OF ITEM</th><th>UNIT</th><th>QTY</th><th>RATE (Rs)</th><th>AMOUNT (Rs)</th></tr></thead><tbody>{current.map((i,idx)=><tr key={i.id}><td>{idx+1}</td><td><b>{i.name}</b><small>{i.section}</small></td><td>{i.unit}</td><td><input className="num" type="number" value={i.qty} onChange={e=>update(i.id,"qty",Number(e.target.value))}/></td><td><input className="num" type="number" value={i.rate} onChange={e=>update(i.id,"rate",Number(e.target.value))}/></td><td className="amount">{money(calc(i,material))}</td></tr>)}</tbody></table></div>
    <div className="totalLine"><span>Subtotal — {stage==="grey"?"Grey Structure":"Finishing"}</span><b>{money(total)}</b></div><div className="grand"><div><small>{material?"WITH MATERIAL":"WITHOUT MATERIAL · LABOUR / SERVICE ESTIMATE"}</small><b>ESTIMATED QUOTATION TOTAL</b></div><strong>{money(shownTotal)}</strong></div>
    <div className="docActions"><button className="primary" onClick={save}><Save size={15}/> Save Quotation</button><button className="light" onClick={exportCsv}><Download size={15}/> Export BOQ CSV</button><button className="light" onClick={()=>window.print()}><Printer size={15}/> Print / PDF</button></div>{notice&&<p className="notice" onClick={()=>setNotice("")}>{notice}　<X size={13}/></p>}
   </section>
   <aside className="panel right"><h3>QUOTATION SUMMARY</h3><div className="split"><div style={{width:`${greyTotal/(greyTotal+finishTotal)*100}%`}}/><div/></div><div className="summaryRow"><span>Grey Structure</span><b>{compact(greyTotal)}</b></div><div className="summaryRow"><span>Finishing</span><b>{compact(finishTotal)}</b></div><hr/><label>SELECTED SPECIFICATION</label><h2>{category}</h2><p className="muted">{category==="Standard"?"Cost-conscious standard grade finishes.":category==="VIP"?"Upgraded fixtures, materials and finishes.":"Premium specification and higher-end finishes."}</p><label>QUOTATION OPTIONS</label>{(["Standard","VIP","Premium"] as Category[]).map(c=><div className="option" key={c}><b>{c}</b><span>{compact((stage==="grey"?greyTotal:finishTotal)*quality[c]/quality[category])}</span></div>)}<label>QUICK ACTIONS</label><button className="wide" onClick={()=>setTab("Quotation Builder")}>+ Create quotation</button><button className="wide outline" onClick={exportCsv}>Export current BOQ</button><div className="disclaimer">Rates are editable sample estimates only. Confirm current material, labour, transport, wastage and tax rates with your local supplier / contractor before issuing a client quotation.</div></aside>
  </div>
  <footer>BuildCost Pakistan · Construction estimation workspace <span>Responsive · Next.js + Supabase</span></footer>
 </main>;
}
