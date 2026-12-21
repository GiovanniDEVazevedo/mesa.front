import {useState} from 'react';
import {printThermalReceipt} from './thermal-receipt';
import {SignatureImage} from './signature';
import {Dialog,newId} from './ui';
import {accountTotal,money,type Account,type State} from './model';
import {equalShares,normalizeCnpj,quote,tenderMethods,twoShares} from './checkout-model';

type Save=(body:Record<string,unknown>,message:string)=>Promise<unknown>;
const cents=(value:string)=>/^\d{1,8}([.,]\d{1,2})?$/.test(value)?Math.round(Number(value.replace(',','.'))*100):NaN;

export function Checkout({state,account,admin,disabled,close,save}:{state:State;account:Account;admin:boolean;disabled:boolean;close:()=>void;save:Save}){
  const [ids,setIds]=useState([account.id]),[mode,setMode]=useState('single'),[count,setCount]=useState('2'),[first,setFirst]=useState('');
  const [methods,setMethods]=useState<string[]>([]),[code,setCode]=useState(''),[requestId]=useState(newId);
  const [reference,setReference]=useState(''),[printed,setPrinted]=useState(''),[signed,setSigned]=useState(false),[printError,setPrintError]=useState('');
  const [width,setWidth]=useState<'58'|'80'>('80');
  const [debtor,setDebtor]=useState(''),[kind,setKind]=useState('thermal'),[proof,setProof]=useState('');
  const options=state.accounts.filter(a=>a.status==='open'&&a.table_id===account.table_id);
  const open=ids.every(id=>options.some(a=>a.id===id));
  const pending=state.orders.some(o=>ids.includes(o.account_id)&&!['delivered','canceled'].includes(o.status));
  const gross=ids.map(id=>accountTotal(state,id)),sum=gross.reduce((a,b)=>a+b,0);
  const coupon=state.coupons?.find(c=>c.code===code);
  const net=quote(sum,coupon),deferred=mode==='credit';
  const shares=!net?[]:mode==='equal'?equalShares(net,Number(count)):mode==='two'?twoShares(net,cents(first)):[net];
  const receipt={debtor:debtor.trim(),table:state.tables.find(t=>t.id===account.table_id)?.label||account.table_id,seat:account.seat,amount:sum,
    items:state.orders.filter(o=>o.account_id===account.id&&o.status!=='canceled').flatMap(o=>o.items.map(({name,price,quantity})=>({name,price,quantity})))};
  const version=JSON.stringify(receipt);
  function printVia(){
    setSigned(false);setPrinted('');setPrintError('');
    try{
      const ref=printed===version?reference:'MESA-'+newId();
      printThermalReceipt({...receipt,reference:ref},width);
      setReference(ref);setPrinted(version);
    }
    catch(error){setPrintError(error instanceof Error?error.message:'Falha ao abrir impressão.');}
  }
  const valid=deferred?ids.length===1&&sum>0&&!code&&debtor.trim().length>=2&&(kind==='cnpj'?!!normalizeCnpj(proof):signed&&printed===version):(!code||!!coupon)&&(!net||shares.length>0);
  async function submit(){
    if(disabled||pending||!open||!valid)return;
    const body=deferred?{action:'defer-credit',accountId:account.id,amount:sum,debtor,proofKind:kind,proof:kind==='thermal'?reference:proof,signed:kind==='thermal'&&signed}:
      {action:'checkout',id:requestId,accounts:ids,gross,code,tenders:shares.map((cents,i)=>({method:methods[i]||'Pix',cents}))};
    if(await save(body,deferred?'Venda a prazo registrada. Assento liberado.':'Recebimento registrado. Comandas selecionadas encerradas.'))close();
  }
  return <Dialog title="Cobrar mesa" eyebrow={'MESA '+(state.tables.find(t=>t.id===account.table_id)?.label||'')} onClose={close}>
    <fieldset disabled={disabled}><legend>Comandas incluídas</legend>{options.map(a=><label className="checkout-option" key={a.id}><input type="checkbox" checked={ids.includes(a.id)} disabled={a.id===account.id||deferred} onChange={e=>setIds(e.target.checked?[...ids,a.id]:ids.filter(id=>id!==a.id))}/>{a.name} · assento {a.seat} · {money(accountTotal(state,a.id))}</label>)}</fieldset>
    <label className="field">Como cobrar?<select value={mode} onChange={e=>{setMode(e.target.value);if(e.target.value==='credit'){setCode('');setIds([account.id]);}}}>
      <option value="single">Uma pessoa paga tudo</option><option value="equal">Dividir igualmente</option><option value="two">Uma pessoa paga um valor e outra o restante</option>{admin&&<option value="credit">Deixar a prazo</option>}</select></label>
    {deferred?<><label className="field">Cliente ou empresa responsável<input value={debtor} maxLength={100} onChange={e=>setDebtor(e.target.value)}/></label>
      <label className="field">Comprovante<select value={kind} onChange={e=>{setKind(e.target.value);setProof('');setSigned(false);setPrinted('');}}><option value="cnpj">CNPJ da empresa</option><option value="thermal">Via térmica assinada</option></select></label>
      <p>Valor a prazo: <strong>{money(sum)}</strong></p>{kind==='cnpj'?<label className="field">CNPJ<input value={proof} maxLength={80} onChange={e=>setProof(e.target.value)}/></label>:<>
        <label className="field">Bobina da impressora<select value={width} onChange={e=>setWidth(e.target.value==='58'?'58':'80')}><option value="58">58 mm</option><option value="80">80 mm</option></select></label>
        <button className="btn" disabled={disabled||!open||pending||!sum||debtor.trim().length<2} onClick={printVia}>{printed===version?'Reimprimir via':'Imprimir via para assinatura'}</button>
        {printError&&<p role="alert">{printError}</p>}
        <label className="checkout-option"><input type="checkbox" disabled={printed!==version} checked={signed&&printed===version} onChange={e=>setSigned(e.target.checked)}/>Conferi a assinatura do cliente na via impressa.</label>
      </>}
      <p>A comanda de {money(sum)} ficará em Contas a receber. O assento será liberado.</p></>:
      <><label className="field">Cupom de desconto<input placeholder="Opcional" value={code} maxLength={32} onChange={e=>setCode(e.target.value.trim().toUpperCase())}/></label>
      {code&&!coupon&&<p role="alert">Cupom inválido ou inativo.</p>}
      {coupon&&<p>Consumo {money(sum)} · Desconto {money(sum-net)}</p>}
      <div className="payment-total"><span>Total a cobrar</span><strong>{money(net)}</strong></div>
      {mode==='equal'&&<label className="field">Quantidade de pessoas<input type="number" min={1} max={50} value={count} onChange={e=>setCount(e.target.value)}/></label>}
      {mode==='two'&&<label className="field">Primeira pessoa paga (R$)<input inputMode="decimal" value={first} onChange={e=>setFirst(e.target.value)}/></label>}
      {shares.map((amount,i)=><label className="field" key={i}>Pessoa {i+1} · {money(amount)}<select value={methods[i]||'Pix'} onChange={e=>{const next=[...methods];next[i]=e.target.value;setMethods(next);}}>{tenderMethods.map(m=><option key={m}>{m}</option>)}</select></label>)}
      {!!net&&!shares.length&&<p role="alert">Confira a divisão para que cada pessoa pague pelo menos um centavo.</p>}
      {net>0&&<p>Confirme o recebimento de cada parte no caixa, no Pix ou na maquininha.</p>}</>}
    {pending&&<p role="alert">Confira os pedidos pendentes antes de liberar os assentos.</p>}
    {!open&&<p role="alert">Uma comanda já foi encerrada. Reabra a mesa para conferir.</p>}
    <button className="btn primary full" disabled={disabled||pending||!open||!valid} onClick={()=>void submit()}>{deferred?'Registrar conta a receber':net?'Confirmar recebimento':'Encerrar com saldo zero'}</button>
  </Dialog>;
}

export function BillingAdmin({state,disabled,save}:{state:State;disabled:boolean;save:Save}){
  const [code,setCode]=useState(''),[kind,setKind]=useState('percent'),[value,setValue]=useState('');
  const [collect,setCollect]=useState(''),[method,setMethod]=useState('Pix');
  const [evidence,setEvidence]=useState<{kind:string;proof:string}|null>(null);
  async function showProof(accountId:string){
    const result=await save({action:'read-credit-proof',accountId},'') as {proof_kind:string;proof:string}|null;
    if(result)setEvidence({kind:result.proof_kind,proof:result.proof});
  }
  const pending=state.credits||[],selected=pending.find(r=>r.account_id===collect);
  return <section className="billing-admin"><details><summary>Cupons de desconto</summary><form onSubmit={async e=>{e.preventDefault();if(await save({action:'manage-coupon',code,kind,value:kind==='fixed'?cents(value):Number(value)},'Cupom criado.')){setCode('');setValue('');}}}>
    <label className="field">Código<input required pattern="[A-Z0-9_-]{2,32}" maxLength={32} value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/></label>
    <label className="field">Desconto<select value={kind} onChange={e=>setKind(e.target.value)}><option value="percent">Percentual (%)</option><option value="fixed">Valor fixo (R$)</option></select></label>
    <label className="field">Valor<input inputMode="decimal" required value={value} onChange={e=>setValue(e.target.value)}/></label><button className="btn" disabled={disabled}>Criar cupom</button></form>
    {state.coupons?.map(c=><p key={c.code}>{c.code} · {c.kind==='fixed'?money(c.value):c.value+'%'} <button className="btn" disabled={disabled} onClick={()=>void save({action:'manage-coupon',code:c.code,disable:true},'Cupom desativado.')}>Desativar</button></p>)}</details>
    <details><summary>Contas a receber · {money(pending.reduce((s,r)=>s+r.amount,0))}</summary>
    {!pending.length&&<p>Nenhuma cobrança pendente.</p>}
    {pending.map(r=><p key={r.account_id}>{r.debtor} · {money(r.amount)} · <button className="btn" onClick={()=>void showProof(r.account_id)}>Ver comprovante</button> <button className="btn" disabled={disabled} onClick={()=>{setMethod('Pix');setCollect(r.account_id);}}>Receber</button></p>)}</details>
    {evidence&&<Dialog title="Comprovante da conta" eyebrow="ADMINISTRAÇÃO" onClose={()=>setEvidence(null)}>{evidence.kind==='signature'?<svg viewBox="0 0 400 160" aria-label="Assinatura registrada"><SignatureImage strokes={JSON.parse(evidence.proof)}/></svg>:<p>{evidence.kind==='cnpj'?'CNPJ':'Via assinada'} · {evidence.proof}</p>}</Dialog>}
    {selected&&<Dialog title="Receber conta a prazo" eyebrow={selected.debtor} onClose={()=>setCollect('')}><div className="payment-total"><strong>{money(selected.amount)}</strong></div><label className="field">Forma recebida<select value={method} onChange={e=>setMethod(e.target.value)}>{tenderMethods.map(m=><option key={m}>{m}</option>)}</select></label><button className="btn primary full" disabled={disabled} onClick={async()=>{if(await save({action:'collect-credit',accountId:collect,method},'Recebimento registrado no caixa.'))setCollect('');}}>Confirmar recebimento</button></Dialog>}
  </section>;
}
