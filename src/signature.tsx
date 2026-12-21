import {useRef,useState,type PointerEvent} from 'react';
export type Strokes=number[][][];
export function SignatureImage({strokes}:{strokes:Strokes}){
  return <g fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">{strokes.map((line,i)=><polyline key={i} points={line.map(([x,y])=>x+','+y).join(' ')}/>)}</g>;
}
export function SignaturePad({onChange}:{onChange:(s:Strokes)=>void}){
  const [strokes,setStrokes]=useState<Strokes>([]);
  const lines=useRef<Strokes>([]),pointer=useRef<number|null>(null);
  function point(e:PointerEvent<SVGSVGElement>){
    const rect=e.currentTarget.getBoundingClientRect();
    return [Math.round(Math.max(0,Math.min(400,(e.clientX-rect.left)*400/rect.width))),Math.round(Math.max(0,Math.min(160,(e.clientY-rect.top)*160/rect.height)))];
  }
  function update(next:Strokes){lines.current=next;setStrokes(next);onChange(next);}
  return <><p>Assine abaixo para registrar o valor a prazo indicado nesta tela.</p><svg className="mesa-signature" viewBox="0 0 400 160" preserveAspectRatio="none" aria-label="Área para desenhar assinatura"
    onPointerDown={e=>{if(pointer.current!==null||lines.current.length>=24)return;pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);update([...lines.current,[point(e)]]);}}
    onPointerMove={e=>{if(pointer.current!==e.pointerId)return;const last=lines.current.at(-1);if(!last||last.length>=200||lines.current.reduce((s,l)=>s+l.length,0)>=1500)return;const p=point(e),prev=last.at(-1)!;if(Math.abs(p[0]-prev[0])+Math.abs(p[1]-prev[1])<2)return;update([...lines.current.slice(0,-1),[...last,p]]);}}
    onLostPointerCapture={()=>{pointer.current=null;}}><SignatureImage strokes={strokes}/></svg><button type="button" className="btn" onClick={()=>update([])}>Limpar assinatura</button></>;
}
