import { money } from './model';

export type ThermalReceipt = {
  reference:string; debtor:string; table:string; seat:number; amount:number;
  items:{name:string; quantity:number; price:number}[];
};

export function printThermalReceipt(receipt:ThermalReceipt,width:'58'|'80'){
  const popup=window.open('','_blank','popup,width=480,height=680');
  if(!popup)throw new Error('Permita abrir a janela de impressão e tente novamente.');
  popup.opener=null;
  const doc=popup.document;
  doc.title='Via para assinatura';
  const style=doc.createElement('style');
  style.textContent='@page{margin:0}*{box-sizing:border-box}body{margin:0;padding:3mm;width:'+width+'mm;max-width:100%;font:12px monospace;color:#000;background:#fff;overflow-wrap:anywhere}h1{font-size:16px}p{margin:2mm 0}.sign{margin-top:18mm;border-top:1px solid;text-align:center}';
  doc.head.append(style);
  function line(tag:string,value:string){const el=doc.createElement(tag);el.textContent=value;doc.body.append(el);return el;}
  line('h1','Mesa · Venda a prazo');
  line('p','Via do restaurante · Documento não fiscal');
  line('p','Referência: '+receipt.reference);
  line('p',new Date().toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}));
  line('p','Mesa '+receipt.table+' · Assento '+receipt.seat);
  line('p','Responsável: '+receipt.debtor);
  for(const item of receipt.items)line('p',item.quantity+' × '+item.name+' · '+money(item.quantity*item.price));
  line('h2','A pagar: '+money(receipt.amount));
  line('p','Conferi o consumo e o valor a pagar acima.');
  line('p','Assinatura do cliente').className='sign';
  popup.focus();
  popup.print();
}
