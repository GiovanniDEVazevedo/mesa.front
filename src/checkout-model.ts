export type Coupon = { code: string; kind: 'fixed'|'percent'; value: number };
export type Tender = { method: string; cents: number };
export const tenderMethods = ['Pix','Cartão','Dinheiro'] as const;
export function quote(gross:number,coupon?:Coupon) {
  if (!Number.isSafeInteger(gross) || gross<0) throw Error('Consumo inválido.');
  if (!coupon) return gross;
  if (!Number.isSafeInteger(coupon.value) || coupon.value<=0) throw Error('Cupom inválido.');
  if (coupon.kind==='fixed') return Math.max(0,gross-coupon.value);
  if (coupon.kind!=='percent' || coupon.value>100) throw Error('Percentual inválido.');
  return gross-Number((BigInt(gross)*BigInt(coupon.value)+50n)/100n);
}
export function equalShares(net:number,count:number) {
  if (!Number.isSafeInteger(net)||net<0||!Number.isInteger(count)||count<1||count>50||count>Math.max(net,1)) return [];
  return Array.from({length:count},(_,i)=>Math.floor(net/count)+Number(i<net%count));
}
export function twoShares(net:number,first:number) {
  return Number.isSafeInteger(first)&&first>0&&first<net ? [first,net-first] : [];
}
// Allocate the discounted total proportionally, then assign each tender exactly once.
export function allocate(gross:number[],net:number,tenders:Tender[]) {
  const sum=gross.reduce((a,b)=>a+b,0);
  if (!gross.length || gross.some(n=>!Number.isSafeInteger(n)||n<0) || !Number.isSafeInteger(sum) ||
      !Number.isSafeInteger(net)||net<0||net>sum||tenders.length>50||
      tenders.some(t=>!t||!tenderMethods.some(m=>m===t.method)||!Number.isSafeInteger(t.cents)||t.cents<=0)||
      tenders.reduce((a,t)=>a+BigInt(t.cents),0n)!==BigInt(net)) throw Error('Confira os valores e as formas de pagamento.');
  const divisor=BigInt(sum||1);
  const rows=gross.map((n,index)=>{const weighted=BigInt(n)*BigInt(net);return {index,cents:Number(weighted/divisor),fraction:weighted%divisor,parts:[] as Tender[]};});
  const remainder=net-rows.reduce((a,r)=>a+r.cents,0);
  const ranked=[...rows].sort((a,b)=>Number(b.fraction-a.fraction));
  for(let i=0;i<remainder;i++) ranked[i].cents++;
  let pos=0,available=tenders[0]?.cents||0;
  for(const row of rows){
    let needed=row.cents;
    while(needed>0){
      const cents=Math.min(available,needed);
      row.parts.push({method:tenders[pos].method,cents});
      needed-=cents; available-=cents;
      if(!available) available=tenders[++pos]?.cents||0;
    }
  }
  return rows.map(({cents,parts})=>({cents,parts}));
}
export function normalizeCnpj(value:string){
  const id=value.toUpperCase().replace(/[./\s-]/g,'');
  if(!/^[0-9A-Z]{12}\d{2}$/.test(id)||/^(.)\1+$/.test(id))return '';
  for(let length=12;length<=13;length++){
    let sum=0;
    for(let i=0;i<length;i++)sum+=(id.charCodeAt(i)-48)*(2+(length-1-i)%8);
    const remainder=sum%11;
    if(Number(id[length])!==(remainder<2?0:11-remainder))return '';
  }
  return id;
}
