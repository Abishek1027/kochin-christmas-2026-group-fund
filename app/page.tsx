"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
  Activity, ArrowDownRight, ArrowLeftRight, ArrowUpRight, Beer, Car, Check,
  ChevronDown, Coffee, House, LogOut, Plus, Receipt, Sandwich, Settings2,
  Snowflake, Utensils, Wallet, Users, X, CalendarDays, ShieldCheck,
  LayoutDashboard, MapPinned, ChartNoAxesColumn, ReceiptText, UsersRound, SmartphoneNfc, Copy, Pencil, Trash2, ClipboardList
} from "lucide-react";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase: SupabaseClient | null = url && anon ? createClient(url, anon) : null;

type Category = { id: string; name: string; allocation: number; spent: number; icon: string };
type Member = { id: string; name: string; contributed: number; role: string; email?: string };
type Tx = { id: string; type: "contribution" | "expense" | "refund"; amount: number; category_id: string | null; member_id: string | null; description: string; created_at: string; recorded_by?: string };
const tripName = "Christmas 2026 – Kochi";
const upiId = "abiabishek251-2@okicici";
const hotelMapUrl = "https://maps.app.goo.gl/87ktgqGqkYUNVYtW8";
const tripDates = "25–27 December 2026";
const initialNames = ["Kishor","Varun","Abishek","Bhai","Abilash","Deepak","Pradeep","Vicky","Godwin","Vijay","Ashwin","Yogesh","Sudharsan","Kishoth"];
const initialCategories: Category[] = [
  {id:"petrol",name:"Petrol",allocation:0,spent:0,icon:"car"},
  {id:"stay",name:"Stay",allocation:0,spent:0,icon:"house"},
  {id:"alcohol",name:"Alcohol",allocation:0,spent:0,icon:"beer"},
  {id:"food",name:"Food",allocation:0,spent:0,icon:"food"},
  {id:"snacks",name:"Starters and Snacks",allocation:0,spent:0,icon:"snacks"},
  {id:"cigarettes",name:"Cigarettes",allocation:0,spent:0,icon:"other"},
  {id:"tea",name:"Tea stops",allocation:0,spent:0,icon:"coffee"},
  {id:"contingency",name:"Extra",allocation:0,spent:0,icon:"other"}
];
const money = (n:number) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
const icons: Record<string, any> = {car:Car,house:House,beer:Beer,food:Utensils,snacks:Sandwich,coffee:Coffee,other:Wallet};

export default function Home() {
  const [session,setSession] = useState<any>(null);
  const [authReady,setAuthReady] = useState(false);
  const [accessCode,setAccessCode] = useState("");
  const [roster,setRoster] = useState<{id:string;name:string;available:boolean}[]>([]);
  const [loginMemberId,setLoginMemberId] = useState("");
  const [authMessage,setAuthMessage] = useState("");
  const [authBusy,setAuthBusy] = useState(false);
  const [groupId,setGroupId] = useState("");
  const [memberId,setMemberId] = useState("");
  const [memberRole,setMemberRole] = useState("member");
  const [tab,setTab] = useState("Overview");
  const [categories,setCategories] = useState<Category[]>(initialCategories);
  const [members,setMembers] = useState<Member[]>(initialNames.map((name,i)=>({id:`local-${i}`,name,contributed:0,role:"member"})));
  const [transactions,setTransactions] = useState<Tx[]>([]);
  const [showExpense,setShowExpense] = useState(false);
  const [showContribution,setShowContribution] = useState(false);
  const [showTransfer,setShowTransfer] = useState(false);
  const [showBudget,setShowBudget] = useState(false);
  const [showManageLedger,setShowManageLedger] = useState(false);
  const [editingTx,setEditingTx] = useState<Tx|null>(null);
  const [editAmount,setEditAmount] = useState("");
  const [editDescription,setEditDescription] = useState("");
  const [editCategory,setEditCategory] = useState("");
  const [editMember,setEditMember] = useState("");
  const [ledgerBusy,setLedgerBusy] = useState(false);
  const [amount,setAmount] = useState("");
  const [description,setDescription] = useState("");
  const [selectedCategory,setSelectedCategory] = useState("");
  const [selectedMember,setSelectedMember] = useState("");
  const [fromCategory,setFromCategory] = useState("contingency");
  const [toCategory,setToCategory] = useState("petrol");
  const [transferAmount,setTransferAmount] = useState("");
  const [budgetDraft,setBudgetDraft] = useState<Record<string,string>>({});
  const [notice,setNotice] = useState("Sign in to access the shared trip workspace.");
  const [loading,setLoading] = useState(false);
  const [upiAmount,setUpiAmount] = useState("5500");
  const [upiSubmissions,setUpiSubmissions] = useState<any[]>([]);
  const [upiBusy,setUpiBusy] = useState(false);
  const [reviewNotes,setReviewNotes] = useState<Record<string,string>>({});

  const totalCollected = transactions.filter(t=>t.type==="contribution").reduce((s,t)=>s+Number(t.amount),0);
  const totalSpent = transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount),0);
  const totalRefunds = transactions.filter(t=>t.type==="refund").reduce((s,t)=>s+Number(t.amount),0);
  const available = totalCollected+totalRefunds-totalSpent;
  const totalAllocated = categories.reduce((s,c)=>s+Number(c.allocation),0);
  const unallocated = totalCollected-totalAllocated;
  const percent = totalCollected ? Math.min(100,totalSpent/totalCollected*100) : 0;

  useEffect(()=>{
    if(!supabase){setAuthReady(true);return;}
    supabase.auth.getSession().then(({data})=>{setSession(data.session);setAuthReady(true);});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>{setSession(s);});
    return ()=>subscription.unsubscribe();
  },[]);

  useEffect(()=>{
    if(session?.user) resolveMembership(session.user.id);
    else {setGroupId("");setMemberId("");}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[session?.user?.id]);

  async function resolveMembership(userId:string) {
    if(!supabase)return;
    const {data:link,error:linkError}=await supabase.from("member_sessions").select("member_id,group_id").eq("user_id",userId).limit(1).maybeSingle();
    if(linkError){setNotice(linkError.message);return;}
    if(!link){setNotice("This browser is not linked to a trip member. Enter the shared group code and select your name.");return;}
    const {data:member,error:memberError}=await supabase.from("members").select("id,group_id,display_name,role").eq("id",link.member_id).eq("group_id",link.group_id).maybeSingle();
    if(memberError){setNotice(memberError.message);return;}
    if(!member){setNotice("Your member access could not be found. Enter the shared group code and select your name again.");return;}
    setGroupId(member.group_id);setMemberId(member.id);setMemberRole(member.role);
    await loadGroup(member.group_id);
  }

  async function loadGroup(id:string) {
    if(!supabase)return;
    const [catRes,memRes,txRes,upiRes]=await Promise.all([
      supabase.from("budget_categories").select("*").eq("group_id",id).order("sort_order"),
      supabase.from("members").select("id,display_name,role,user_id").eq("group_id",id).order("created_at"),
      supabase.from("transactions").select("*").eq("group_id",id).order("created_at",{ascending:false}),
      supabase.from("upi_contribution_submissions").select("*").eq("group_id",id).order("created_at",{ascending:false})
    ]);
    if(catRes.error||memRes.error||txRes.error){setNotice(catRes.error?.message||memRes.error?.message||txRes.error?.message||"Could not load trip data.");return;}
    setUpiSubmissions(upiRes.error ? [] : (upiRes.data||[]));
    const tx=(txRes.data||[]) as Tx[];
    const loadedCategories=(catRes.data||[]).map((c:any)=>({
      id:c.id,
      name:c.name==="Side dishes & snacks" ? "Starters and Snacks" : c.name==="Contingency" ? "Extra" : c.name,
      allocation:Number(c.allocation),
      spent:tx.filter(t=>t.type==="expense"&&t.category_id===c.id).reduce((s,t)=>s+Number(t.amount),0),
      icon:c.icon||"other"
    }));
    setCategories(loadedCategories);
    setSelectedCategory(current=>
      loadedCategories.some((c:any)=>c.id===current)
        ? current
        : loadedCategories[0]?.id||""
    );
    const loadedMembers=(memRes.data||[]).map((m:any)=>({id:m.id,name:m.display_name,contributed:tx.filter(t=>t.type==="contribution"&&t.member_id===m.id).reduce((s,t)=>s+Number(t.amount),0),role:m.role}));
    setMembers(loadedMembers);
    setSelectedMember((current)=>current||loadedMembers[0]?.id||"");
    setTransactions(tx);
    setNotice("Shared trip workspace connected. Everyone sees the same fund ledger.");
  }

  useEffect(()=>{
    if(tab!=="UPI")return;
    const timer=window.setTimeout(()=>document.getElementById("upi-payment-focus")?.scrollIntoView({behavior:"smooth",block:"start"}),80);
    return ()=>window.clearTimeout(timer);
  },[tab]);

  useEffect(()=>{
    if(!supabase||!groupId)return;
    const channel=supabase.channel(`trip-${groupId}`)
      .on("postgres_changes",{event:"*",schema:"public",table:"transactions",filter:`group_id=eq.${groupId}`},()=>loadGroup(groupId))
      .on("postgres_changes",{event:"*",schema:"public",table:"budget_categories",filter:`group_id=eq.${groupId}`},()=>loadGroup(groupId))
      .on("postgres_changes",{event:"*",schema:"public",table:"members",filter:`group_id=eq.${groupId}`},()=>loadGroup(groupId))
      .on("postgres_changes",{event:"*",schema:"public",table:"upi_contribution_submissions",filter:`group_id=eq.${groupId}`},()=>loadGroup(groupId))
      .subscribe();
    return ()=>{supabase.removeChannel(channel);};
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[groupId]);

  async function signIn() {
    if(!supabase){setAuthMessage("Configure Supabase URL and anon key in .env.local first.");return;}
    if(!accessCode.trim()){setAuthMessage("Enter the group access code.");return;}
    setAuthBusy(true);setAuthMessage("");
    try {
      const rosterResponse=await fetch("/api/group-access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"roster",code:accessCode.trim()})});
      const rosterResult=await rosterResponse.json();
      if(!rosterResponse.ok) throw new Error(rosterResult.error||"Could not verify group access code.");
      const allMembers=rosterResult.members||[];
      setRoster(allMembers);
      setLoginMemberId((current)=>allMembers.some((m:any)=>m.id===current)?current:(allMembers[0]?.id||""));
      setAuthMessage("Code verified. All 14 members can sign in on multiple devices.");
    } catch(e:any) { setAuthMessage(e.message||"Could not verify access."); }
    setAuthBusy(false);
  }

  async function joinAsMember() {
    if(!supabase||!loginMemberId){setAuthMessage("Verify the group code and select your name first.");return;}
    setAuthBusy(true);setAuthMessage("");
    try {
      let activeSession=session;
      if(!activeSession?.user){
        const {data,error}=await supabase.auth.signInAnonymously();
        if(error||!data.session) throw new Error(error?.message||"Could not create a secure browser session. Enable Anonymous Sign-Ins in Supabase Auth.");
        activeSession=data.session;
      }
      const response=await fetch("/api/group-access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"claim",code:accessCode.trim(),memberId:loginMemberId,accessToken:activeSession.access_token})});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||"Could not link this browser to your member name.");
      setSession(activeSession);
      setMemberId(result.member.id);setGroupId(result.member.group_id);setMemberRole(result.member.role);
      await loadGroup(result.member.group_id);
    } catch(e:any) { setAuthMessage(e.message||"Could not join the trip workspace."); }
    setAuthBusy(false);
  }
  async function signOut(){if(supabase)await supabase.auth.signOut();setSession(null);setNotice("Signed out.");}

  async function saveTransaction(type:"expense"|"contribution") {
    const value=Number(amount);
    if(!Number.isFinite(value)||value<=0){
      setNotice("Enter an amount greater than zero.");
      return;
    }
    if(!supabase||!groupId||!session?.user?.id){
      setNotice("Shared saving is unavailable. Please sign in again and retry.");
      return;
    }
    if(type==="expense"&&!categories.some(c=>c.id===selectedCategory)){
      setNotice("Please select a valid budget category and try again.");
      return;
    }
    if(type==="contribution"&&!members.some(m=>m.id===selectedMember)){
      setNotice("Please select a valid member for this contribution.");
      return;
    }

    const payload={
      group_id:groupId,
      type,
      amount:value,
      description:description.trim()||(type==="contribution"?"Member contribution":"Expense"),
      category_id:type==="expense"?selectedCategory:null,
      member_id:type==="contribution"?selectedMember:memberId,
      recorded_by:session.user.id
    };

    setLoading(true);
    try {
      const {error}=await supabase.from("transactions").insert(payload);
      if(error){
        setNotice(`Could not save ${type}: ${error.message}`);
        return;
      }
      await loadGroup(groupId);
      setNotice(type==="expense"?"Expense saved to the shared ledger.":"Contribution saved to the shared ledger.");
      setAmount("");
      setDescription("");
      setShowExpense(false);
      setShowContribution(false);
    } catch(error:any) {
      setNotice(`Could not save ${type}: ${error?.message||"Unexpected error. Please try again."}`);
    } finally {
      setLoading(false);
    }
  }

  function beginEditTransaction(tx:Tx) {
    setEditingTx(tx);setEditAmount(String(tx.amount));setEditDescription(tx.description||"");
    setEditCategory(tx.category_id||categories[0]?.id||"");setEditMember(tx.member_id||members[0]?.id||"");
  }

  async function saveEditedTransaction() {
    if(!supabase||!groupId||!editingTx)return;
    const value=Number(editAmount);
    if(!Number.isFinite(value)||value<=0){setNotice("Enter a valid amount greater than zero.");return;}
    setLedgerBusy(true);
    const changes:any={amount:value,description:editDescription.trim()|| (editingTx.type==="contribution"?"Member contribution":"Expense")};
    if(editingTx.type==="expense")changes.category_id=editCategory;
    if(editingTx.type==="contribution")changes.member_id=editMember;
    const {error}=await supabase.from("transactions").update(changes).eq("id",editingTx.id).eq("group_id",groupId);
    if(error)setNotice(`Could not update entry: ${error.message}`);
    else {setNotice("Ledger entry corrected and shared wallet recalculated.");setEditingTx(null);await loadGroup(groupId);}
    setLedgerBusy(false);
  }

  async function removeLedgerEntry(tx:Tx) {
    if(!supabase||!groupId)return;
    const label=tx.type==="contribution"?"contribution":"expense";
    if(!window.confirm(`Remove this ${label} of ${money(Number(tx.amount))}? The shared balance and category totals will be recalculated.`))return;
    setLedgerBusy(true);
    const {error}=await supabase.from("transactions").delete().eq("id",tx.id).eq("group_id",groupId);
    if(error)setNotice(`Could not remove entry: ${error.message}`);
    else {setNotice(`${label[0].toUpperCase()+label.slice(1)} entry removed. Shared totals have been recalculated.`);await loadGroup(groupId);}
    setLedgerBusy(false);
  }

  async function saveTransfer() {
    const value=Number(transferAmount),from=categories.find(c=>c.id===fromCategory),to=categories.find(c=>c.id===toCategory);
    if(!value||value<=0||!from||!to||from.id===to.id||value>from.allocation-from.spent){setNotice("Check the transfer amount and category balances.");return;}
    if(!supabase||!groupId){setNotice("Connect the shared database before transferring budgets.");return;}
    const {error}=await supabase.rpc("transfer_budget",{p_group_id:groupId,p_from_category:fromCategory,p_to_category:toCategory,p_amount:value});
    if(error)setNotice(error.message);else{setNotice(`${money(value)} reallocated. Wallet balance unchanged.`);await loadGroup(groupId);}
    setTransferAmount("");setShowTransfer(false);
  }

  async function saveBudgets(){
    if(!supabase||!groupId)return;
    setLoading(true);
    for(const c of categories){
      const val=Number(budgetDraft[c.id]??c.allocation);
      if(!Number.isFinite(val)||val<0){setNotice("Budget values must be zero or more.");setLoading(false);return;}
      const {error}=await supabase.from("budget_categories").update({allocation:val}).eq("id",c.id).eq("group_id",groupId);
      if(error){setNotice(error.message);setLoading(false);return;}
    }
    await loadGroup(groupId);setLoading(false);setShowBudget(false);setNotice("Category budgets updated.");
  }


  async function submitUpiContribution() {
    const value=Number(upiAmount);
    if(!supabase||!groupId||!memberId){setNotice("Sign in before confirming a UPI payment.");return;}
    if(!Number.isFinite(value)||value<=0){setNotice("Enter a valid contribution amount.");return;}
    setUpiBusy(true);
    const {error}=await supabase.from("upi_contribution_submissions").insert({group_id:groupId,member_id:memberId,amount:value,status:"pending"});
    if(error)setNotice(error.message);
    else {setNotice("Payment confirmation submitted. The admin will verify the incoming payment before adding it to the wallet.");await loadGroup(groupId);}
    setUpiBusy(false);
  }

  async function reviewUpiSubmission(id:string,approve:boolean) {
    if(!supabase)return;
    setUpiBusy(true);
    const {error}=await supabase.rpc("review_upi_contribution",{p_submission_id:id,p_approve:approve,p_review_note:reviewNotes[id]||null});
    if(error)setNotice(error.message);
    else {setNotice(approve?"UPI contribution approved and added to the shared wallet.":"UPI contribution rejected; wallet unchanged.");await loadGroup(groupId);}
    setUpiBusy(false);
  }

  if(!authReady)return <main className="auth-shell login-background"><div className="auth-card"><Snowflake/><h1>Loading your trip fund…</h1></div></main>;
  if(!session?.user||!memberId)return <main className="auth-shell login-background"><div className="auth-card">
    <div className="auth-brand"><span><Snowflake/></span><small>TRIP MATE</small></div>
    <div className="eyebrow dark">DECEMBER 25–27, 2026</div><h1>Christmas 2026<br/><em>– Kochi</em></h1>
    <p className="auth-copy">Trip Mate · One shared fund for all 14 members.</p>
    {!supabase&&<div className="warning-box">Supabase is not configured yet. Add your project URL and anon key to <code>.env.local</code>.</div>}
    <label className="form-label">Group access code<input value={accessCode} onChange={e=>{setAccessCode(e.target.value);setRoster([]);setLoginMemberId("");}} type="password" placeholder="Enter the shared trip code" autoComplete="current-password"/></label>
    <button className="primary full" disabled={authBusy||!supabase} onClick={signIn}><ShieldCheck size={16}/>{authBusy?"Checking…":"Verify group code"}</button>
    {roster.length>0&&<><label className="form-label">Select your name<select value={loginMemberId} onChange={e=>setLoginMemberId(e.target.value)}>{roster.map(m=><option key={m.id} value={m.id} disabled={!m.available}>{m.name}{m.available?"":" (already joined)"}</option>)}</select></label><button className="primary full" disabled={authBusy||!loginMemberId} onClick={joinAsMember}>{authBusy?"Joining…":"Enter trip workspace"}</button></>}
    {authMessage&&<p className="auth-message">{authMessage}</p>}
    <div className="auth-foot"><ShieldCheck size={14}/> One shared code · Choose your member name · Stay signed in on this browser</div>
  </div></main>;

  return <main className="shell">
    <header className="topbar">
      <div className="brand"><span className="brandmark"><Snowflake size={21}/></span><div><b>TRIP MATE</b><small>CHRISTMAS 2026 · KOCHI</small></div></div>
      <div className="top-actions"><div className="live"><span/> LIVE SHARED FUND</div><button className="icon-button" title="Sign out" onClick={signOut}><LogOut size={16}/></button></div>
    </header>
    <section className="trip-cover" aria-label="Kochi Christmas 2026 trip cover">
      <img src="/images/kochi-christmas-roadtrip.jpg" alt="The group's road trip vehicles beneath a tree" />
      <div className="trip-cover-shade" />
      <div className="trip-cover-copy"><span>THE CHRISTMAS GETAWAY</span><h1>KOCHI 2026 <em>Christmas</em></h1><p>25–27 December · One trip, one crew, one shared fund</p></div>
    </section>
    <div className="notice"><Activity size={15}/>{notice}</div>
    <nav className="nav-tiles" aria-label="Trip Mate sections">
      {([
        {name:"Overview", key:"Overview", Icon:LayoutDashboard, hint:"Trip dashboard"},
        {name:"Pay for Trip", key:"UPI", Icon:SmartphoneNfc, hint:"Contributions & UPI payment"},
        {name:"Canoly Heritage", key:"Maps", Icon:MapPinned, hint:"Hotel & location"},
        {name:"Budget", key:"Budget", Icon:ChartNoAxesColumn, hint:"Plan allocations"},
        {name:"Transactions", key:"Transactions", Icon:ReceiptText, hint:"Money activity"},
        {name:"Members", key:"Members", Icon:UsersRound, hint:"Trip members"}
      ] as const).map(({name,key,Icon,hint})=><button type="button" className={`nav-tile ${tab===key?"active":""}`} onClick={()=>{setTab(key);document.getElementById("tab-content")?.scrollIntoView({behavior:"smooth",block:"start"});}} key={key} aria-current={tab===key?"page":undefined}>
        <span className="nav-tile-icon"><Icon size={26} strokeWidth={2.1}/></span>
        <span className="nav-tile-text"><strong>{name}</strong><small>{hint}</small></span>
        <span className="nav-tile-arrow" aria-hidden="true">›</span>
      </button>)}
    </nav>
    <div id="tab-content" className="tab-content" tabIndex={-1}>
    {tab==="Overview"&&<>
      <section className="wallet-grid"><article className="wallet-card"><div className="card-label"><Wallet size={16}/> AVAILABLE BALANCE</div><div className="big-money">{money(available)}</div><div className="muted-light">Actual money remaining in the group fund</div><div className="progress"><span style={{width:`${percent}%`}}/></div><div className="progress-caption"><span>{percent.toFixed(0)}% of collected funds spent</span><span>{money(totalCollected)}</span></div></article><div className="stat-stack"><article className="stat-card"><span>Total collected</span><b>{money(totalCollected)}</b><small>Confirmed member contributions</small></article><article className="stat-card"><span>Total spent</span><b>{money(totalSpent)}</b><small>Recorded trip expenses</small></article></div></section>
      <section className="panel" style={{marginTop:24}}><div className="panel-title"><div><h3>Hotel · Canoly Heritage</h3><p>Stay location for Christmas 2026 – Kochi</p></div><House size={18}/></div><a className="action" href={hotelMapUrl} target="_blank" rel="noreferrer"><span className="action-icon"><House/></span><span><b>Open Canoly Heritage in Google Maps</b><small>View hotel location and directions</small></span><ArrowUpRight/></a></section>
      <section className="panel" style={{marginTop:16}}><div className="panel-title"><div><h3>Contribute via UPI</h3><p>Pay to the group fund using your preferred UPI app.</p></div><Wallet size={18}/></div><div className="allocation-row"><span>UPI ID</span><b>{upiId}</b></div><div className="button-row"><button className="secondary small" onClick={()=>{navigator.clipboard?.writeText(upiId);setNotice("UPI ID copied.")}}>Copy UPI ID</button><button className="primary small" onClick={()=>setTab("UPI")}>Pay now</button></div><p className="footnote">Payments are not automatically verified. Pending payments do not increase the available balance.</p></section>
      <section className="section-head"><div><div className="eyebrow dark">YOUR MONEY, AT A GLANCE</div><h2>Budget breakdown</h2></div><button className="text-button" onClick={()=>setTab("Budget")}>Manage budget <ArrowUpRight size={15}/></button></section>
      <section className="budget-grid">{categories.map(c=><CategoryCard key={c.id} c={c} onClick={()=>{setSelectedCategory(c.id);setTab("Transactions")}}/>)}</section>
      <section className="bottom-grid"><article className="panel"><div className="panel-title"><div><h3>Fund allocation</h3><p>Planned budget versus collected money</p></div><Settings2 size={18}/></div><div className="allocation-row"><span>Total allocated</span><b>{money(totalAllocated)}</b></div><div className="allocation-row"><span>Unallocated funds</span><b className={unallocated<0?"negative":""}>{money(unallocated)}</b></div><div className="allocation-row"><span>Actual wallet balance</span><b>{money(available)}</b></div><p className="footnote">Transfers adjust allocations only; actual money changes only through contributions, expenses and refunds.</p></article><article className="panel"><div className="panel-title"><div><h3>Quick actions</h3><p>Everyone can record money movement</p></div></div><button className="action" onClick={()=>setShowExpense(true)}><span className="action-icon"><Plus/></span><span><b>Record an expense</b><small>Add a purchase to a budget category</small></span><ArrowUpRight/></button><button className="action" onClick={()=>setShowContribution(true)}><span className="action-icon green"><Wallet/></span><span><b>Record contribution</b><small>Log an upfront member payment</small></span><ArrowUpRight/></button><button className="action" onClick={()=>setShowTransfer(true)}><span className="action-icon gold"><ArrowLeftRight/></span><span><b>Move budget</b><small>Reallocate unspent category budget</small></span><ArrowUpRight/></button>{memberRole==="admin"&&<button className="action" onClick={()=>setShowManageLedger(true)}><span className="action-icon gold"><ClipboardList/></span><span><b>Correct or undo an entry</b><small>Edit or remove a contribution or expense</small></span><ArrowUpRight/></button>}</article></section>
    </>}
    {tab==="Maps"&&<>
      <section className="section-head"><div><div className="eyebrow dark">YOUR STAY & DESTINATION</div><h2>Canoly Heritage</h2><p className="subhead">Our base for Christmas 2026 – Kochi</p></div></section>
      <section className="hotel-map-visual" style={{backgroundImage:"url(/images/canoly-heritage.jpg)",backgroundSize:"cover",backgroundPosition:"center"}}><img src="/images/canoly-heritage.jpg" alt="Canoly Heritage hotel exterior"/><div className="hotel-map-shade"/><div className="hotel-map-copy"><span>OUR STAY</span><h2>Canoly Heritage</h2><p>Christmas 2026 · Kochi</p><a href={hotelMapUrl} target="_blank" rel="noreferrer" className="primary">Open in Google Maps <ArrowUpRight size={15}/></a></div></section>
      <section className="panel map-details"><div className="panel-title"><div><h3>Hotel location</h3><p>Tap below to open the saved Google Maps location and directions.</p></div><House size={18}/></div><a className="action" href={hotelMapUrl} target="_blank" rel="noreferrer"><span className="action-icon"><House/></span><span><b>Canoly Heritage on Google Maps</b><small>Open hotel location and directions</small></span><ArrowUpRight/></a></section>
    </>}
    {tab==="Budget"&&<><section className="section-head"><div><div className="eyebrow dark">PLAN & CONTROL</div><h2>Category budgets</h2><p className="subhead">Edit planned allocations and move unused budget.</p></div><div className="button-row"><button className="secondary small" onClick={()=>{setBudgetDraft(Object.fromEntries(categories.map(c=>[c.id,String(c.allocation)])));setShowBudget(true)}}><Settings2 size={15}/> Edit</button><button className="primary small" onClick={()=>setShowTransfer(true)}><ArrowLeftRight size={15}/> Transfer</button></div></section><section className="budget-list">{categories.map(c=><CategoryCard key={c.id} c={c} detailed/>)}</section><div className="panel budget-summary"><div className="allocation-row"><span>Total allocated</span><b>{money(totalAllocated)}</b></div><div className="allocation-row"><span>Collected so far</span><b>{money(totalCollected)}</b></div><div className="allocation-row"><span>Unallocated</span><b>{money(unallocated)}</b></div></div></>}
    {tab==="Transactions"&&<><section className="section-head"><div><div className="eyebrow dark">MONEY MOVEMENT</div><h2>Transactions</h2><p className="subhead">Shared contributions and expense ledger.</p></div><button className="primary small" onClick={()=>setShowExpense(true)}><Plus size={15}/> Add expense</button></section><div className="transaction-list">{transactions.length===0?<div className="empty"><Receipt size={30}/><b>No transactions yet</b><span>Record the first contribution or expense.</span></div>:transactions.map(t=><div className="transaction" key={t.id}><span className={`tx-icon ${t.type}`}><ArrowUpRight/></span><div className="tx-main"><b>{t.description}</b><small>{t.type==="expense"?(categories.find(c=>c.id===t.category_id)?.name||"Expense"):"Member contribution"} · {new Date(t.created_at).toLocaleString()}</small></div><strong className={t.type==="expense"?"negative":"positive"}>{t.type==="expense"?"−":"+"}{money(Number(t.amount))}</strong></div>)}</div></>}
    {tab==="UPI"&&<><section className="section-head"><div><div className="eyebrow dark">MEMBER CONTRIBUTIONS</div><h2>Contributions</h2><p className="subhead">Your shared wallet balance and your contribution, side by side.</p></div></section><section className="contribution-split"><article className="wallet-card contribution-balance-card"><div className="card-label"><Wallet size={16}/> AVAILABLE BALANCE</div><div className="big-money">{money(available)}</div><div className="muted-light">Live balance in the shared group wallet</div><div className="progress"><span style={{width:`${percent}%`}}/></div><div className="progress-caption"><span>{percent.toFixed(0)}% spent</span><span>Collected {money(totalCollected)}</span></div></article><article className="panel contribution-personal-card"><div className="card-label contribution-dark-label"><UsersRound size={16}/> YOUR CONTRIBUTION</div><div className="contribution-amount">{money(members.find(m=>m.id===memberId)?.contributed||0)}</div><p className="contribution-caption">Confirmed contribution from {members.find(m=>m.id===memberId)?.name||"your account"}</p><div className="contribution-target"><span>Suggested contribution</span><b>₹5,500</b></div><button className="primary full" onClick={()=>document.getElementById("upi-payment-focus")?.scrollIntoView({behavior:"smooth",block:"start"})}>Pay now <ArrowUpRight size={15}/></button></article></section><section className="panel upi-payment-panel" id="upi-payment-focus" tabIndex={-1}><div className="upi-recipient-head"><div className="upi-recipient-mark"><SmartphoneNfc size={21}/></div><div className="upi-recipient-copy"><span className="upi-overline">TRIP CONTRIBUTION</span><h3>Pay to Trip Mate</h3><p>Use any UPI app to complete your payment.</p></div></div><div className="upi-id-card"><div className="upi-id-details"><span>UPI ID</span><strong>{upiId}</strong></div><button type="button" className="upi-copy-button" onClick={async()=>{try{await navigator.clipboard.writeText(upiId);setNotice("UPI ID copied to clipboard.");}catch{setNotice("Could not copy automatically. Please select and copy the UPI ID.");}}}><Copy size={15}/> Copy</button></div><div className="upi-amount-heading"><label htmlFor="upi-contribution-amount">Contribution amount</label><span>INR · ₹</span></div><input id="upi-contribution-amount" className="upi-amount-input" type="number" min="1" step="1" value={upiAmount} onChange={e=>setUpiAmount(e.target.value)} /><p className="upi-hint">Suggested contribution <b>₹5,500</b> <span>·</span> You can edit the amount before paying.</p><div className="button-row upi-app-buttons" style={{flexWrap:"wrap",marginTop:12}}>{(["Google Pay","PhonePe","Paytm","Other UPI app"] as const).map(app=>{const params=new URLSearchParams({pa:upiId,pn:"Trip Mate",am:String(Number(upiAmount)||0),cu:"INR",tn:"Christmas 2026 Kochi contribution"});const scheme=app==="Google Pay"?"tez://upi/pay":app==="PhonePe"?"phonepe://pay":app==="Paytm"?"paytmmp://pay":"upi://pay";return <a key={app} className="primary small" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",textDecoration:"none",opacity:Number(upiAmount)>0?1:0.5,pointerEvents:Number(upiAmount)>0?"auto":"none"}} href={Number(upiAmount)>0?`${scheme}?${params.toString()}`:undefined}>{app}</a>;})}</div><button className="primary full" style={{marginTop:14}} disabled={upiBusy} onClick={submitUpiContribution}>{upiBusy?"Submitting…":"I've completed payment"}</button><p className="footnote">After paying, tap “I've completed payment”. This records a pending confirmation only. The wallet balance changes only after the admin independently verifies the incoming payment. No UTR/reference number is required.</p></section><section className="panel" style={{marginTop:16}}><div className="panel-title"><div><h3>{memberRole==="admin"?"All UPI payment confirmations":"My UPI payment confirmations"}</h3><p>Pending entries are excluded from the fund balance.</p></div><ShieldCheck size={18}/></div>{upiSubmissions.length===0?<div className="empty">No UPI payment confirmations yet.</div>:upiSubmissions.filter(x=>memberRole==="admin"||x.member_id===memberId).map(x=><div className="transaction" key={x.id}><div className="tx-main"><b>{members.find(m=>m.id===x.member_id)?.name||"Member"} · {money(Number(x.amount))}</b><small>Payment confirmation · {new Date(x.created_at).toLocaleString()}</small><small>Status: <b>{x.status.toUpperCase()}</b>{x.review_note?` · ${x.review_note}`:""}</small>{memberRole==="admin"&&x.status==="pending"&&<><label>Admin note (optional)<input value={reviewNotes[x.id]||""} onChange={e=>setReviewNotes(p=>({...p,[x.id]:e.target.value}))} placeholder="Verification note"/></label><div className="button-row"><button className="primary small" disabled={upiBusy} onClick={()=>reviewUpiSubmission(x.id,true)}>Approve</button><button className="secondary small" disabled={upiBusy} onClick={()=>reviewUpiSubmission(x.id,false)}>Reject</button></div></>}</div></div>)}</section></>}
    {tab==="Members"&&<><section className="section-head"><div><div className="eyebrow dark">CONTRIBUTION REGISTER</div><h2>14 trip members</h2><p className="subhead">Individual upfront contributions; no expense splitting.</p></div></section><div className="member-grid">{members.map(m=><article className="member-card" key={m.id}><div className="avatar">{m.name.slice(0,1)}</div><div className="member-info"><b>{m.name}</b><small>{m.role==="admin"?"Trip admin":m.contributed>0?"Contribution recorded":"Awaiting contribution"}</small></div><strong>{money(m.contributed)}</strong></article>)}</div></>}
    </div>
    <footer><span>TRIP MATE · CHRISTMAS 2026 – KOCHI</span><span>Shared trip fund · 25–27 December 2026</span></footer>
    {(showExpense||showContribution)&&<Modal title={showExpense?"Record an expense":"Record a contribution"} close={()=>{setShowExpense(false);setShowContribution(false)}}><label>Amount (₹)<input type="number" min="1" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Enter amount"/></label>{showExpense&&<><label>Budget category<select value={selectedCategory} onChange={e=>setSelectedCategory(e.target.value)}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Description<input value={description} onChange={e=>setDescription(e.target.value)} placeholder="e.g. Highway fuel refill"/></label></>}<label>{showExpense?"Recorded by":"Contribution from"}<select value={showContribution?selectedMember:memberId} onChange={e=>setSelectedMember(e.target.value)}>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label><button className="primary full" disabled={loading} onClick={()=>saveTransaction(showExpense?"expense":"contribution")}>{loading?"Saving…":"Save transaction"}</button></Modal>}
    {showTransfer&&<Modal title="Reallocate budget" close={()=>setShowTransfer(false)}><p className="modal-help">Move unspent planned budget. This does not change the actual group wallet.</p><label>Move from<select value={fromCategory} onChange={e=>setFromCategory(e.target.value)}>{categories.map(c=><option key={c.id} value={c.id}>{c.name} · available {money(c.allocation-c.spent)}</option>)}</select></label><label>Move to<select value={toCategory} onChange={e=>setToCategory(e.target.value)}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Amount (₹)<input type="number" min="1" value={transferAmount} onChange={e=>setTransferAmount(e.target.value)} placeholder="Enter amount"/></label><button className="primary full" onClick={saveTransfer}>Confirm budget transfer</button></Modal>}
    {showBudget&&<Modal title="Edit category budgets" close={()=>setShowBudget(false)}>{categories.map(c=><label key={c.id}>{c.name}<input type="number" min="0" value={budgetDraft[c.id]??c.allocation} onChange={e=>setBudgetDraft(p=>({...p,[c.id]:e.target.value}))}/></label>)}<button className="primary full" disabled={loading} onClick={saveBudgets}>{loading?"Saving…":"Save budgets"}</button></Modal>}{showManageLedger&&<Modal title="Correct or undo an entry" close={()=>setShowManageLedger(false)}><p className="modal-help">Choose a contribution or expense to correct its details or remove the incorrect entry. Removing an entry recalculates the shared wallet and category totals.</p><div className="ledger-manage-list">{transactions.filter(t=>t.type==="contribution"||t.type==="expense").length===0?<div className="empty">No contribution or expense entries yet.</div>:transactions.filter(t=>t.type==="contribution"||t.type==="expense").map(tx=><div className="ledger-manage-row" key={tx.id}><div className="ledger-manage-info"><b>{tx.type==="contribution"?"Contribution":"Expense"} · {money(Number(tx.amount))}</b><small>{tx.type==="contribution"?(members.find(m=>m.id===tx.member_id)?.name||"Member"):categories.find(c=>c.id===tx.category_id)?.name||"Uncategorised"} · {tx.description||"No description"}</small><small>{new Date(tx.created_at).toLocaleString()}</small></div><button className="secondary small" disabled={ledgerBusy} onClick={()=>beginEditTransaction(tx)}><Pencil size={13}/> Edit</button><button className="danger small" disabled={ledgerBusy} onClick={()=>removeLedgerEntry(tx)}><Trash2 size={13}/> Undo</button></div>)}</div></Modal>}{editingTx&&<Modal title={`Edit ${editingTx.type}`} close={()=>setEditingTx(null)}><label>Amount (₹)<input type="number" min="1" value={editAmount} onChange={e=>setEditAmount(e.target.value)}/></label><label>Description<input value={editDescription} onChange={e=>setEditDescription(e.target.value)} placeholder="Add a clear description"/></label>{editingTx.type==="expense"&&<label>Budget category<select value={editCategory} onChange={e=>setEditCategory(e.target.value)}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}{editingTx.type==="contribution"&&<label>Contribution from<select value={editMember} onChange={e=>setEditMember(e.target.value)}>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}<button className="primary full" disabled={ledgerBusy} onClick={saveEditedTransaction}>{ledgerBusy?"Saving…":"Save correction"}</button></Modal>}
  </main>;
}
function CategoryCard({c,onClick,detailed=false}:{c:Category;onClick?:()=>void;detailed?:boolean}) {
  const Icon=icons[c.icon]||Wallet;const remaining=c.allocation-c.spent;const pct=c.allocation?c.spent/c.allocation*100:0;const status=pct>=100?"over":pct>=75?"warning":"good";
  return <button className={`category-card ${detailed?"detailed":""}`} onClick={onClick}><div className="cat-top"><span className="cat-icon"><Icon size={18}/></span><span className={`status ${status}`}>{pct>=100?"Over budget":pct>=75?"Watch":"On track"}</span></div><b className="cat-name">{c.name}</b><div className="cat-remaining">{money(remaining)} <small>remaining</small></div><div className="cat-progress"><span className={status} style={{width:`${Math.min(100,pct)}%`}}/></div><div className="cat-meta"><span>Spent {money(c.spent)}</span><span>Budget {money(c.allocation)}</span></div></button>;
}
function Modal({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}) {
  return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><div className="modal"><div className="modal-head"><h3>{title}</h3><button onClick={close} className="close"><X/></button></div>{children}</div></div>;
}
