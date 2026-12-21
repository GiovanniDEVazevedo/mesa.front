export type Strokes=number[][][];
export function SignatureImage({strokes}:{strokes:Strokes}){
  return <g fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">{strokes.map((line,i)=><polyline key={i} points={line.map(([x,y])=>x+','+y).join(' ')}/>)}</g>;
}
