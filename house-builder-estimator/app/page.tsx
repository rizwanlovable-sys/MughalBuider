"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { Home, LayoutDashboard, FileText, Calculator, Settings, Search, Bell, Menu, Plus, Save, Download, Printer, ChevronDown, CheckCircle2, Layers, Hammer, Wallet, Ruler, X } from "lucide-react";

type Stage = "grey" | "finishing";
type Category = "Standard" | "VIP" | "Premium";
type Item = { id:string; templateItemId:string; section:string; name:string; unit:string; qty:number; rate:number; labourRate:number; stage:Stage };
type Template = { id:string; template_name:string; house_size:string; category:string; construction_stage:string; include_material:boolean };
type TemplateItem = { id:string; description:string; section_name:string|null; unit:string; quantity:number; material_rate:number; labour_rate:number; sort_order:number|null };
type RateCard = { item_name:string; rate_type:string; category:string|null; unit:string; rate:number; effective_from:string; effective_to:string|null };
const sizes = ["3 Marla","5 Marla","7 Marla","10 Marla","1 Kanal"];

const money=(n:number)=>"Rs "+Math.round(n).toLocaleString("en-PK");
const compact=(n:number)=> n>=10000000 ? (n/10000000).toFixed(2)+" Crore" : n>=100000 ? (n/100000).toFixed(2)+" Lacs" : Math.round(n).toLocaleString("en-PK");
export default function HomePage(){
 const router = useRouter();
 const supabase = getSupabaseBrowserClient();
 const [authReady,setAuthReady] = useState(false);
 const [userEmail,setUserEmail] = useState("");
 const [size,setSize]=useState("5 Marla"),[category,setCategory]=useState<Category>("Standard"),[stage,setStage]=useState<Stage>("grey");
 const [material,setMaterial]=useState(true),[items,setItems]=useState<Item[]>([]),[tab,setTab]=useState("BOQ Workspace");
 const [client,setClient]=useState(""),[location,setLocation]=useState(""),[plot,setPlot]=useState("5 Marla"),[notice,setNotice]=useState("");
 const [rateCards,setRateCards]=useState<RateCard[]>([]); const [rateNotice,setRateNotice]=useState(""); const [ratesLoading,setRatesLoading]=useState(false);
 const [matchingTemplate,setMatchingTemplate]=useState<Template|null>(null);
 const [pendingTemplateItems,setPendingTemplateItems]=useState<TemplateItem[]>([]);
 const [appliedTemplate,setAppliedTemplate]=useState<Template|null>(null);
 const [manualRateEdits,setManualRateEdits]=useState<Record<string,{material?:boolean;labour?:boolean}>>({});
 const [coveredArea,setCoveredArea]=useState("");
 const [coveredAreaLoading,setCoveredAreaLoading]=useState(false);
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
       .select("is_active")
       .eq("user_id", session.user.id)
       .maybeSingle();
     if(!alive) return;
     if(error || !profile || !profile.is_active){
       await supabase.auth.signOut();
       router.replace("/login?error=profile");
       return;
     }
     setAuthReady(true);
   };
   void checkSession();
   const { data: listener } = supabase.auth.onAuthStateChange((_event, session)=>{
     if(!session) router.replace("/login");
   });
   return ()=>{ alive=false; listener.subscription.unsubscribe(); };
 },[router,supabase]);
 useEffect(()=>{
   let active=true;
   async function loadCoveredArea(){
     if(!supabase)return;
     setCoveredAreaLoading(true);
     const {data,error}=await supabase.from("house_size_settings").select("covered_area_sqft").eq("house_size",size).maybeSingle();
     if(!active)return;
     if(error){setCoveredArea("");}
     else setCoveredArea(data?.covered_area_sqft==null?"":String(data.covered_area_sqft));
     setCoveredAreaLoading(false);
   }
   void loadCoveredArea();
   return ()=>{active=false;};
 },[size,supabase]);
 const resetEstimate=()=>{setItems([]);setAppliedTemplate(null);setMatchingTemplate(null);setPendingTemplateItems([]);setRateCards([]);setManualRateEdits({});setRateNotice("");};
 const loadCurrentRates=async()=>{
   if(!supabase)return;
   setRatesLoading(true);setRateNotice("");setMatchingTemplate(null);setPendingTemplateItems([]);setRateCards([]);
   try {
     const stageValue=stage==="grey"?"grey_structure":"finishing";
     const {data:templates,error:templateError}=await supabase.from("boq_templates").select("id,template_name,house_size,category,construction_stage,include_material").eq("house_size",size).eq("category",category).eq("construction_stage",stageValue).eq("include_material",material).order("created_at",{ascending:false});
     if(templateError)throw templateError;
     if(!templates?.length){setMatchingTemplate(null);setPendingTemplateItems([]);setRateCards([]);setRateNotice(`No exact BOQ template found for ${size} · ${category} · ${stageValue.replaceAll("_"," ")} · ${material?"With Material":"Without Material"}. Create this template first.`);return;}
     if(templates.length>1){setRateNotice(`More than one matching template exists. The newest template, “${templates[0].template_name}”, will be used.`);}
     const selected=templates[0] as Template;setMatchingTemplate(selected);
     const {data:templateItems,error:itemError}=await supabase.from("boq_template_items").select("id,description,section_name,unit,quantity,material_rate,labour_rate,sort_order").eq("template_id",selected.id).order("sort_order",{ascending:true});
     if(itemError)throw itemError;
     if(!templateItems?.length){setPendingTemplateItems([]);setRateCards([]);setRateNotice(`The matching template “${selected.template_name}” has no BOQ items. Add items to the template first.`);return;}
     const today=new Date().toISOString().slice(0,10);
     const {data:rates,error:rateError}=await supabase.from("rate_cards").select("item_name,rate_type,category,unit,rate,effective_from,effective_to").eq("city","Lahore").lte("effective_from",today).or(`effective_to.is.null,effective_to.gte.${today}`).order("effective_from",{ascending:false});
     if(rateError)throw rateError;
     const seen=new Set<string>();
     const ratePriority=(r:any)=>String(r.category||"").toLowerCase()===category.toLowerCase()?3:!r.category?2:String(r.category).toLowerCase()==="standard"?1:0;
     const orderedRates=[...(rates??[])].sort((a:any,b:any)=>ratePriority(b)-ratePriority(a));
     const active=orderedRates.filter((r:any)=>{
       const categoryMatches=ratePriority(r)>0;
       const key=`${String(r.item_name).trim().toLowerCase()}|${String(r.unit).trim().toLowerCase()}|${r.rate_type}`;
       if(!categoryMatches||seen.has(key))return false;seen.add(key);return true;
     }) as RateCard[];
     setPendingTemplateItems(templateItems as TemplateItem[]);setRateCards(active);
     setRateNotice(`${selected.template_name} found. ${templateItems.length} BOQ item(s) ready; ${active.length} current Lahore rate record(s) loaded. Press Apply to populate the estimate.`);
   } catch(e){setRateNotice(`Unable to load template or Lahore rates: ${e instanceof Error?e.message:"Unknown error"}`);}
   finally{setRatesLoading(false);}
 };
 const applyCurrentRates=()=>{
   if(!matchingTemplate||!pendingTemplateItems.length){setRateNotice("First press Load Rate and make sure an exact matching template is available.");return;}
   let materialMatched=0,labourMatched=0,unmatched=0;
   const next:Item[]=pendingTemplateItems.map((x,index)=>{
     const name=x.description.trim().toLowerCase(),unit=x.unit.trim().toLowerCase();
     const findRate=(kind:"material"|"labour")=>rateCards.find(r=>r.item_name.trim().toLowerCase()===name&&r.unit.trim().toLowerCase()===unit&&r.rate_type===kind);
     const mr=findRate("material"),lr=findRate("labour");
     if(mr)materialMatched++;if(lr)labourMatched++;if(!mr&&!lr)unmatched++;
     const previous=items.find(i=>i.templateItemId===x.id);
     const edits=manualRateEdits[x.id]||{};
     return {id:x.id,templateItemId:x.id,section:x.section_name||"General",name:x.description,unit:x.unit,qty:Number(x.quantity||0),rate:edits.material&&previous?previous.rate:Number(mr?.rate??x.material_rate??0),labourRate:edits.labour&&previous?previous.labourRate:Number(lr?.rate??x.labour_rate??0),stage};
   });
   setItems(next);setAppliedTemplate(matchingTemplate);
   setRateNotice(`Applied ${next.length} item(s) from ${matchingTemplate.template_name}. Material rates matched: ${materialMatched}; labour rates matched: ${labourMatched}; items without a matching rate: ${unmatched}. Template rates were retained where no Lahore rate matched.`);
 };
 const coveredAreaValue=Number(coveredArea)||0;
 const adjusted=useMemo(()=>items,[items]);
 const calc=(item:Item,includeMaterial=true)=> item.qty*(includeMaterial?item.rate+item.labourRate:item.labourRate);
 const grey=adjusted.filter(i=>i.stage==="grey"), finish=adjusted.filter(i=>i.stage==="finishing");
 const greyMaterialTotal=grey.reduce((s,i)=>s+i.qty*i.rate,0), finishMaterialTotal=finish.reduce((s,i)=>s+i.qty*i.rate,0);
 const greyLabourTotal=grey.reduce((s,i)=>s+i.qty*i.labourRate,0), finishLabourTotal=finish.reduce((s,i)=>s+i.qty*i.labourRate,0);
 const greyTotal=greyMaterialTotal+greyLabourTotal, finishTotal=finishMaterialTotal+finishLabourTotal;
 const current=stage==="grey"?grey:finish;
 const currentMaterialTotal=stage==="grey"?greyMaterialTotal:finishMaterialTotal;
 const currentLabourTotal=stage==="grey"?greyLabourTotal:finishLabourTotal;
 const total=material?currentMaterialTotal+currentLabourTotal:currentLabourTotal;
 const shownTotal=total;
 const update=(id:string,key:"qty"|"rate"|"labourRate",value:number)=>{setItems(prev=>prev.map(i=>i.id===id?{...i,[key]:value}:i));if(key==="rate"||key==="labourRate")setManualRateEdits(prev=>({...prev,[id]:{...prev[id],[key==="rate"?"material":"labour"]:true}}));};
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
     covered_area_sqft:coveredAreaValue>0?coveredAreaValue:null,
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
     covered_area_sqft_snapshot:coveredAreaValue>0?coveredAreaValue:null,
     cost_per_sqft_snapshot:coveredAreaValue>0?shownTotal/coveredAreaValue:null,
     created_by:user.id,
     notes:"Created from BuildCost Pakistan BOQ workspace.",
     boq_template_id:appliedTemplate?.id??null,
     boq_template_name_snapshot:appliedTemplate?.template_name??null,
     boq_template_snapshot:appliedTemplate?{...appliedTemplate,covered_area_sqft:coveredAreaValue,items:items.map(item=>({...item}))}:null,
     rate_snapshot:{city:"Lahore",loaded_at:new Date().toISOString(),rates:rateCards}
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
     unit_rate_snapshot:material?item.rate+item.labourRate:item.labourRate,
     rate_description_snapshot:material?"Material + labour rates / Lahore rate and template snapshot":"Labour rate / Lahore rate and template snapshot",
     line_total:Math.round(item.qty*(material?item.rate+item.labourRate:item.labourRate)*100)/100,
     sort_order:index
   }));
   const {error:itemError}=await supabase.from("quotation_items").insert(lines);
   if(itemError){setNotice(`Quotation ${quotationNumber} was created, but its BOQ lines could not be saved: ${itemError.message}`);return;}
   setNotice(`Quotation ${quotationNumber} saved successfully.`);
 }
 function exportCsv(){
   const rows=[["Section","Description","Unit","Quantity","Material Rate","Labour Rate","Material Amount","Labour Amount","Included Line Total"],...current.map(i=>[i.section,i.name,i.unit,i.qty,i.rate,i.labourRate,i.qty*i.rate,i.qty*i.labourRate,calc(i,material)])];
   const csv=rows.map(r=>r.join(",")).join("\n"); const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download=`${size}-${category}-${stage}-boq.csv`;a.click();URL.revokeObjectURL(a.href);
 }
 if(!authReady) return <main className="authLoading"><div className="authSpinner"/><p>Loading your BuildCost workspace…</p></main>;
 async function signOut(){ if(supabase) await supabase.auth.signOut(); router.replace("/login"); router.refresh(); }
 return <main>
  <section className="hero"><div><button type="button" className="dashboardBack" onClick={()=>router.push("/dashboard")}><LayoutDashboard size={14}/> Back to Dashboard</button><h1>{size} House BOQ</h1><p>Construction estimate · {category} specification · Pakistan</p><div className="heroActions"><button className="primary" onClick={()=>setTab("Quotation Builder")}><Plus size={16}/> Make a Quotation</button></div></div><div className="stats"><div className="stat"><small><FileText size={13}/> TOTAL COST</small><strong>{compact(greyTotal+finishTotal)}</strong><span>Material + Labour · Grey Structure + Finishing</span></div><div className="stat"><small><Ruler size={13}/> PER SQ FT</small><strong>{(coveredAreaValue>0?money((greyTotal+finishTotal)/coveredAreaValue):"—")}</strong><span>{coveredAreaValue>0?`${coveredAreaValue.toLocaleString("en-PK")} sq ft covered area`:"Configure it on Dashboard → Covered Area Per SQ FT"}</span></div><div className="stat"><small><Layers size={13}/> GREY STRUCTURE</small><strong>{compact(greyTotal)}</strong><span>Structure estimate</span></div><div className="stat"><small><Hammer size={13}/> FINISHING</small><strong>{compact(finishTotal)}</strong><span>Finishing estimate</span></div></div></section>
  <div className="workspace">
   <aside className="panel left"><h3>PROJECT SETUP</h3><label>HOUSE SIZE</label><select value={size} onChange={e=>{setSize(e.target.value);resetEstimate();}}>{sizes.map(s=><option key={s}>{s}</option>)}</select><label>QUALITY CATEGORY</label><div className="quality">{(["Standard","VIP","Premium"] as Category[]).map(c=><button key={c} onClick={()=>{setCategory(c);resetEstimate();}} className={category===c?"chosen":""}>{c}</button>)}</div><label>COVERED AREA (SQ FT)</label><input type="number" min="1" step="0.01" value={coveredArea} onChange={e=>setCoveredArea(e.target.value)} placeholder={coveredAreaLoading?"Loading house-size area…":"Enter covered area in sq ft"} disabled={coveredAreaLoading}/><small className="muted">Loaded from house-size configuration. You can override it for this estimate.</small><label>BOQ SECTIONS</label><div className="sectionLink" onClick={()=>{setStage("grey");resetEstimate();}}><b>A · GREY STRUCTURE</b><strong>{compact(greyTotal)}</strong></div><div className="subLink">A-1　Main Materials <b>{compact(grey.filter(i=>i.section==="A-1").reduce((s,i)=>s+i.qty*i.rate,0))}</b></div><div className="subLink">A-2　Other Materials & Services</div><div className="subLink">A-3　Labour Cost <b>{compact(greyLabourTotal)}</b></div><div className="sectionLink" onClick={()=>{setStage("finishing");resetEstimate();}}><b>B · FINISHING</b><strong>{compact(finishTotal)}</strong></div>{["Electrical Works","False Ceiling Works","Tiles & Marble Works","Aluminium Windows","Wood Works","Paint & Polish","Washroom Fittings"].map((x,i)=><div className="subLink" key={x}>B-{i+1}　{x}</div>)}<div className="labourSummary"><b>TOTAL LABOUR COST</b><strong>{compact(greyLabourTotal+finishLabourTotal)}</strong><small>Grey: {compact(greyLabourTotal)} · Finishing: {compact(finishLabourTotal)}</small></div><div className="saved"><CheckCircle2 size={14}/> Template-based estimate</div></aside>
   <section className="panel center">
    <div className="docHead"><div className="docBrand"><div className="docLogo">BC</div><div><b>BuildCost Pakistan</b><small>Engineers · Builders · Estimators</small></div></div><div className="docTitle"><h2>{tab==="Quotation Builder"?"QUOTATION BUILDER":"BILL OF QUANTITIES"}</h2><small>{size} · {category} Grade · {material?"With Material":"Without Material"} · {appliedTemplate?.template_name||"Template not applied"}</small></div></div>
    <div className="clientFields"><div><label>CLIENT</label><input value={client} onChange={e=>setClient(e.target.value)} placeholder="Client name"/></div><div><label>LOCATION</label><input value={location} onChange={e=>setLocation(e.target.value)} placeholder="Site location / city"/></div><div><label>PLOT</label><b>{size}</b></div><div><label>QUALITY</label><b>{category}</b></div></div>
    <div className="stageSwitch"><button className={stage==="grey"?"selected":""} onClick={()=>{setStage("grey");resetEstimate();}}>PART A · GREY STRUCTURE</button><button className={stage==="finishing"?"selected":""} onClick={()=>{setStage("finishing");resetEstimate();}}>PART B · FINISHING</button></div>
    <div className="tableTop"><div><h3>{stage==="grey"?"Grey Structure BOQ":"Finishing BOQ"}</h3><small>Load the exact matching template and current Lahore rates before entering quantities or rates.</small><div className="rateTools"><button className="light" onClick={()=>void loadCurrentRates()} disabled={ratesLoading}>{ratesLoading?"Loading…":"Load Rate"}</button><button className="light" onClick={applyCurrentRates} disabled={!matchingTemplate||!pendingTemplateItems.length||ratesLoading}>Apply</button></div>{matchingTemplate&&<small className="rateNotice">Selected template: {matchingTemplate.template_name}</small>}{rateNotice&&<small className="rateNotice">{rateNotice}</small>}</div><div className="materialToggle"><span>Include material</span><button className={material?"toggle on":"toggle"} onClick={()=>{setMaterial(!material);resetEstimate();}}><i/></button></div></div>
    <div className="tableWrap">{current.length===0?<div className="emptyEstimate">No BOQ items loaded. Select house size, category, construction stage and material type, then press Load Rate → Apply.</div>:<table><thead><tr><th>NO.</th><th>DESCRIPTION OF ITEM</th><th>UNIT</th><th>QTY</th><th>MATERIAL RATE (Rs)</th><th>LABOUR RATE (Rs)</th><th>MATERIAL AMOUNT</th><th>LABOUR AMOUNT</th><th>LINE TOTAL</th></tr></thead><tbody>{current.map((i,idx)=><tr key={i.id}><td>{idx+1}</td><td><b>{i.name}</b><small>{i.section}</small></td><td>{i.unit}</td><td><input className="num" type="number" min="0" step="0.001" value={i.qty} onChange={e=>update(i.id,"qty",Number(e.target.value))}/></td><td><input className="num" type="number" min="0" step="0.01" value={i.rate} onChange={e=>update(i.id,"rate",Number(e.target.value))}/></td><td><input className="num" type="number" min="0" step="0.01" value={i.labourRate} onChange={e=>update(i.id,"labourRate",Number(e.target.value))}/></td><td>{money(i.qty*i.rate)}</td><td>{money(i.qty*i.labourRate)}</td><td className="amount">{money(calc(i,material))}</td></tr>)}</tbody></table>}</div>
    <div className="totalLine"><span>Material subtotal — {stage==="grey"?"Grey Structure":"Finishing"}</span><b>{money(currentMaterialTotal)}</b></div><div className="totalLine"><span>Labour subtotal — {stage==="grey"?"Grey Structure":"Finishing"}</span><b>{money(currentLabourTotal)}</b></div><div className="grand"><div><small>{material?"WITH MATERIAL + LABOUR":"WITHOUT MATERIAL · LABOUR ONLY"}</small><b>ESTIMATED QUOTATION TOTAL</b></div><strong>{money(shownTotal)}</strong></div>
    <div className="docActions"><button className="primary" onClick={save} disabled={!items.length||!appliedTemplate}><Save size={15}/> Save Quotation</button><button className="light" onClick={exportCsv} disabled={!items.length}><Download size={15}/> Export BOQ CSV</button><button className="light" onClick={()=>window.print()} disabled={!items.length}><Printer size={15}/> Print / PDF</button></div>{notice&&<p className="notice" onClick={()=>setNotice("")}>{notice}　<X size={13}/></p>}
   </section>
   <aside className="panel right"><h3>QUOTATION SUMMARY</h3><div className="split"><div style={{width:`${greyTotal+finishTotal>0?greyTotal/(greyTotal+finishTotal)*100:0}%`}}/><div/></div><div className="summaryRow"><span>Grey Structure (Material + Labour)</span><b>{compact(greyTotal)}</b></div><div className="summaryRow"><span>Finishing (Material + Labour)</span><b>{compact(finishTotal)}</b></div><div className="summaryRow"><span>Total Labour Cost</span><b>{compact(greyLabourTotal+finishLabourTotal)}</b></div><hr/><label>SELECTED SPECIFICATION</label><h2>{category}</h2><p className="muted">{category==="Standard"?"Cost-conscious standard grade finishes.":category==="VIP"?"Upgraded fixtures, materials and finishes.":"Premium specification and higher-end finishes."}</p><label>QUOTATION OPTIONS</label>{(["Standard","VIP","Premium"] as Category[]).map(c=><div className="option" key={c}><b>{c}</b><span>{c===category?compact(shownTotal):"Load matching template"}</span></div>)}<label>QUICK ACTIONS</label><button className="wide" onClick={()=>setTab("Quotation Builder")}>+ Create quotation</button><button className="wide outline" onClick={exportCsv}>Export current BOQ</button><div className="disclaimer">Rates are loaded from saved Lahore rate cards where an exact item and unit match exists. Unmatched lines retain the template rate; review all rates before issuing a quotation.</div></aside>
  </div>
  <footer>BuildCost Pakistan · Construction estimation workspace <span>Responsive · Next.js + Supabase</span></footer>
 </main>;
}
