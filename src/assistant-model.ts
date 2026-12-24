import type { Product, State } from './model';
import type { InventoryState, StockItem } from './stock-model';

export type Snapshot = { restaurant: State; inventory: InventoryState };
export type Change = { endpoint: '/api/restaurant' | '/api/inventory'; body: Record<string, unknown>; title: string; details: string; entity: {id:string; version:number; type:'product'|'stock'} };
export type Reply = { text:string; change?:Change; share?:string };
const normal = (s:string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
const qty = (n:number) => new Intl.NumberFormat('pt-BR',{maximumFractionDigits:3}).format(n);
const active = (p:Product) => !p.archived;
const low = (i:StockItem) => i.quantity_milli===0 || (i.minimum_milli>0 && i.quantity_milli<=i.minimum_milli);
const describe = (i:StockItem) => i.name + ': ' + qty(i.quantity_milli/1000) + ' ' + i.unit + ' (mínimo: ' + qty(i.minimum_milli/1000) + ' ' + i.unit + ')';
const lookup = <T extends {name:string}>(items:T[], name:string): T | Reply => {
  const key=normal(name).replace(/[.!?]$/,'');
  const exact=items.filter(i=>normal(i.name)===key);
  const found=exact.length?exact:key.length>=2?items.filter(i=>normal(i.name).includes(key)):[];
  if(found.length===1)return found[0];
  return {text:found.length?'Encontrei mais de um item. Digite o nome completo: '+found.map(i=>i.name).join(', ')+'.':'Não encontrei esse nome. Confira a lista e tente novamente.'};
};
export function stockAlert(snapshot:Snapshot) {
  if(!snapshot.inventory.items.length)return 'Mesa | Nenhum insumo cadastrado. Cadastre e confira o estoque antes de calcular alertas.';
  const items=snapshot.inventory.items.filter(low).sort((a,b)=>a.quantity_milli-b.quantity_milli||a.name.localeCompare(b.name,'pt-BR'));
  return items.length ? 'Mesa | Atenção ao estoque\n'+items.map(describe).join('\n') : 'Mesa | Nenhum insumo cadastrado abaixo do mínimo ou zerado.';
}
export function command(raw:string,s:Snapshot,id:string):Reply {
  const cmd=normal(raw).replace(/[.!?]$/,'');
  const {restaurant,inventory}=s;
  const products=restaurant.products.filter(active);
  if (/^(alertas?|estoque baixo|o que (esta )?faltando|lista de compras|o que comprar|o que falta)$/.test(cmd)) {
    const share=stockAlert(s);
    return {text:share,share:inventory.items.some(low)?share:undefined};
  }
  if(/^(organizar estoque|organize (o )?estoque|estoque|ver estoque|como esta o estoque)$/.test(cmd)) {
    const sections=inventory.categories.map(c=>({name:c.name,items:inventory.items.filter(i=>i.category_id===c.id).sort((a,b)=>Number(low(b))-Number(low(a))||a.name.localeCompare(b.name,'pt-BR'))})).filter(c=>c.items.length);
    return {text:inventory.items.length?sections.map(c=>c.name+'\n'+c.items.map(i=>(low(i)?'⚠ ':'')+describe(i)).join('\n')).join('\n\n'):'Nenhum insumo cadastrado.'};
  }
  if(/^(cardapio|ver cardapio|itens pausados|produtos indisponiveis)$/.test(cmd)) {
    const list=cmd.includes('pausados')||cmd.includes('indisponiveis')?products.filter(p=>!p.available):products;
    return {text:list.length?list.map(p=>p.name+' — '+(p.available?'Disponível':'Pausado')).join('\n'):'Nenhum item encontrado.'};
  }
  const menu=cmd.match(/^(ativar|ligar|liberar|reativar|desativar|desligar|pausar)\s+(.+)$/);
  if(menu){
    const p=lookup(products,menu[2].replace(/^(o |a )/,''));if('text' in p)return p;
    const available=/^(ativar|ligar|liberar|reativar)$/.test(menu[1]);
    if(Boolean(p.available)===available)return {text:p.name+' já está '+(available?'disponível.':'pausado.')};
    if(restaurant.operationStatus==='closed')return {text:'Expediente fechado. Abra um novo expediente antes de alterar o cardápio.'};
    const title=(available?'Disponibilizar ':'Pausar ')+p.name;
    return {text:'Confira antes de confirmar.',change:{endpoint:'/api/restaurant',title,details:'Apenas novos pedidos serão afetados. Histórico e preço preservados.',entity:{id:p.id,version:p.version,type:'product'},body:{action:'save-product',id:p.id,version:p.version,name:p.name,description:p.description,category:p.category,price:p.price,available}}};
  }
  const move=cmd.match(/^mover (.+) para (.+)$/);
  const min=cmd.match(/^(?:minimo|estoque minimo)(?: de)? (.+?) (?:para|em) (\d+(?:[,.]\d{1,3})?)\s*(kg|l|un|pct|cx)$/);
  const movement=cmd.match(/^(adicionar|entrada|baixar|retirar|saida)\s+(\d+(?:[,.]\d{1,3})?)\s*(kg|l|un|pct|cx)\s+(?:de )?(.+?)(?:\s+custo(?: total)?\s+(?:r\$\s*)?(\d+(?:[,.]\d{1,2})?))?$/);
  if(!move&&!min&&!movement)return {text:'Posso consultar estoque e cardápio, gerar alertas e preparar alterações. Exemplos: “Pausar Filé”, “Adicionar 5 kg de arroz custo 30”, “Baixar 2 kg de arroz”, “Mínimo de arroz para 3 kg”, “Mover arroz para Mercearia”. Use o nome cadastrado.'};
  if(restaurant.operationStatus==='closed')return {text:'Expediente fechado. Abra um novo expediente antes de alterar o estoque.'};
  const item=lookup(inventory.items,move?move[1]:min?min[1]:movement![4]);if('text' in item)return item;
  const entity={id:item.id,version:item.version,type:'stock' as const};
  const settings=(categoryId:string,minimum:number,title:string,details:string):Reply=>({text:'Confira antes de confirmar.',change:{endpoint:'/api/inventory',title,details,entity,body:{action:'save-stock-settings',id:item.id,version:item.version,name:item.name,categoryId,minimum}}});
  if(move){
    const category=lookup(inventory.categories,move[2]);if('text' in category)return category;
    if(item.category_id===category.id)return {text:item.name+' já está em '+category.name+'.'};
    return settings(category.id,item.minimum_milli/1000,'Mover '+item.name,'Nova categoria: '+category.name+'. Quantidade inalterada.');
  }
  const input=min?min[2]:movement![2],unit=min?min[3]:movement![3],amount=Number(input.replace(',','.'));
  if(normal(item.unit)!==unit)return {text:'O item está cadastrado em '+item.unit+'. Digite a quantidade nessa unidade.'};
  if(!Number.isFinite(amount)||amount<0||amount>1000000||(!['kg','l'].includes(unit)&&!Number.isInteger(amount))||(!min&&amount===0))return {text:'Quantidade inválida para essa unidade.'};
  if(min)return settings(item.category_id,amount,'Alterar mínimo de '+item.name,qty(item.minimum_milli/1000)+' → '+qty(amount)+' '+item.unit);
  const adding=/^(adicionar|entrada)$/.test(movement![1]);
  const details=qty(item.quantity_milli/1000)+' → '+qty(item.quantity_milli/1000+(adding?amount:-amount))+' '+item.unit;
  if(!adding){
    if(movement![5])return {text:'Para saída, informe apenas a quantidade e o insumo.'};
    if(amount*1000>item.quantity_milli)return {text:'Saldo insuficiente: '+describe(item)+'.'};
    return {text:'Confira antes de confirmar.',change:{endpoint:'/api/inventory',title:'Baixar '+qty(amount)+' '+item.unit+' de '+item.name,details,entity,body:{action:'out-stock',id,itemId:item.id,version:item.version,quantity:amount,reason:'Baixa manual pelo assistente, confirmada pelo administrador'}}};
  }
  if(!movement![5])return {text:'Informe o custo total da entrada, por exemplo: adicionar 5 kg de arroz custo 30. Não vou inventar um valor.'};
  const cents=Math.round(Number(movement![5].replace(',','.'))*100);
  if(!Number.isSafeInteger(cents)||cents<0||cents>999999999)return {text:'Custo inválido.'};
  return {text:'Confira antes de confirmar.',change:{endpoint:'/api/inventory',title:'Adicionar '+qty(amount)+' '+item.unit+' de '+item.name,details:details+' · custo total R$ '+(cents/100).toFixed(2).replace('.',','),entity,body:{action:'receive-stock',id,source:'manual',reviewed:true,accessKey:'',supplier:'',issuedAt:'',reason:'Entrada manual pelo assistente, confirmada pelo administrador',lines:[{itemId:item.id,name:item.name,categoryId:item.category_id,unit:item.unit,quantity:amount,totalCents:cents,minimum:item.minimum_milli/1000}]}}};
}
export function unchanged(change:Change,s:Snapshot) {
  if(s.restaurant.operationStatus==='closed')return false;
  const {id,version,type}=change.entity;
  return type==='product'?s.restaurant.products.some(p=>p.id===id&&p.version===version&&!p.archived):s.inventory.items.some(i=>i.id===id&&i.version===version);
}
