import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Clipboard, MessageCircle, ShieldCheck } from 'lucide-react';
import { command, unchanged, type Reply, type Snapshot, type Change } from './assistant-model';
import type { State } from './model';
import type { InventoryState } from './stock-model';
import { isRestaurantState } from './order-model';
import './assistant.css';
import { readCompanionDraft } from './assistant-handoff';

async function json(path:string,body?:Record<string,unknown>) {
  const response=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(15000),...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'A operação não foi confirmada.');
  return data;
}
async function snapshot():Promise<Snapshot> {
  const [restaurant,inventory]=await Promise.all([json('/api/restaurant'),json('/api/inventory')]);
  if(!isRestaurantState(restaurant)||!Array.isArray(inventory.items)||!Array.isArray(inventory.categories))throw new Error('Os dados não foram confirmados pelo servidor.');
  return {restaurant:restaurant as State,inventory:inventory as InventoryState};
}
export function AssistantPanel({disabled,onChanged}:{disabled:boolean;onChanged:()=>void}) {
  const [input,setInput]=useState(''),[reply,setReply]=useState<Reply>({text:'Olá! O que vamos organizar hoje? Escolha uma opção ou escreva seu pedido.'});
  const [history,setHistory]=useState(''),[pending,setPending]=useState(false),[copied,setCopied]=useState(false);
  const running=useRef(false);
  useEffect(()=>{
    const accept=()=>{
      if(window.location.pathname.replace(/\/$/,'')!=='/assistente'||!window.location.hash.startsWith('#mesa-draft=')||running.current)return;
      const draft=readCompanionDraft(window.location.hash);
      window.history.replaceState(null,'',window.location.pathname+window.location.search);
      if(draft){
        setInput(draft);setHistory('');setCopied(false);
        setReply({text:'Recebi um rascunho do aplicativo de voz. Confira o texto e toque em consultar. Nenhuma alteração foi enviada.'});
      }
    };
    accept();window.addEventListener('hashchange',accept);return()=>window.removeEventListener('hashchange',accept);
  },[]);

  async function ask(text:string) {
    if(!text.trim()||disabled||running.current)return;
    running.current=true;setPending(true);setHistory(text);setInput('');setCopied(false);setReply({text:'Consultando o Mesa…'});
    try{setReply(command(text,await snapshot(),crypto.randomUUID()));}
    catch(e){setReply({text:'Não consegui consultar o Mesa. '+(e instanceof Error?e.message:'Confira a conexão.')});}
    finally{running.current=false;setPending(false);}
  }
  async function confirm(change:Change) {
    if(disabled||running.current)return;
    running.current=true;setPending(true);
    let sent=false;
    try {
      if(!unchanged(change,await snapshot())){setReply({text:'A situação mudou desde a consulta. Nenhuma alteração enviada. Peça novamente para conferir.'});return;}
      sent=true;
      const result=await json(change.endpoint,change.body);
      if(change.endpoint==='/api/restaurant'){
        if(!isRestaurantState(result)||!result.products.some((p:any)=>p.id===change.entity.id&&Boolean(p.available)===change.body.available&&p.version>change.entity.version))throw new Error('Confirmação do cardápio ausente.');
      }else if(!Array.isArray(result.items)||!result.items.some((i:any)=>i.id===change.entity.id&&i.version>change.entity.version)||!result.result)throw new Error('Confirmação do estoque ausente.');
      setReply({text:'Confirmado pelo Mesa: '+change.title+'.'});
      onChanged();
    } catch(e) {setReply({text:sent?'Não consegui confirmar o resultado. Confira o estoque ou cardápio antes de pedir novamente. '+(e instanceof Error?e.message:''):'Nenhuma alteração enviada. Confira a conexão e tente novamente.'});}
    finally{running.current=false;setPending(false);}
  }
  return <section className="mesa-assistant">
    <header className="assistant-banner"><Bot size={32}/><div><h2>Assistente do Mesa</h2><p>Controle a operação com comandos simples. Alterações só após sua confirmação.</p></div></header>
    {window.location.pathname.replace(/\/$/,'')!=='/assistente'&&<a className="btn secondary assistant-device-link" href="/assistente">Abrir versão para celular</a>}
    <div className="assistant-quick" aria-label="Ações rápidas">{['Organizar estoque','O que falta','Cardápio','Itens pausados'].map(label=><button key={label} className="btn secondary" disabled={disabled||pending} onClick={()=>void ask(label)}>{label}</button>)}</div>
    {history&&<p className="assistant-user">{history}</p>}
    <article className="assistant-reply" aria-live="polite"><strong><Bot size={17}/> Assistente</strong><p>{reply.text}</p>
    {reply.change&&<div className="assistant-confirm"><strong>{reply.change.title}</strong><p>{reply.change.details}</p><div className="assistant-actions"><button className="btn secondary" disabled={pending} onClick={()=>setReply({text:'Cancelado. Nada foi alterado.'})}>Cancelar</button><button className="btn primary" disabled={disabled||pending} onClick={()=>void confirm(reply.change!)}>{pending?'Verificando…':'Confirmar alteração'}</button></div></div>}
    {reply.share&&<div className="assistant-actions"><button className="btn secondary" onClick={async()=>{try{await navigator.clipboard.writeText(reply.share!);setCopied(true);}catch{setCopied(false);}}}><Clipboard size={17}/>{copied?'Copiado':'Copiar alerta'}</button><a className="btn secondary" href={'https://wa.me/?text='+encodeURIComponent(reply.share)} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/>Abrir WhatsApp</a><small>O alerta é um rascunho. Escolha o contato e envie você mesma.</small></div>}</article>
    <form className="assistant-input" onSubmit={e=>{e.preventDefault();void ask(input);}}><label htmlFor="assistant-command">O que você precisa?</label><div><input id="assistant-command" value={input} onChange={e=>setInput(e.target.value)} maxLength={300} placeholder="Ex.: pausar Filé de frango" disabled={disabled||pending}/><button className="btn primary" type="submit" aria-label="Consultar assistente" disabled={disabled||pending||!input.trim()}><Send size={20}/></button></div></form>
    <p className="assistant-note"><ShieldCheck size={17}/> Acesso administrativo. Sem alterar preços, pagamentos ou pedidos. Use o microfone do teclado do celular para ditar.</p>
  </section>;
}
