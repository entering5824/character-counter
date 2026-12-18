import { GI_INLAY_STOPS } from "./giInlay.js";

export default function GiStatPaint({ id }) {
  return <defs>
    <linearGradient id={`${id}-stat-gold`} x2="0" y2="1">
      <stop stopColor="#fff8d8"/>
      <stop offset=".54" stopColor="#ffe6a1"/>
      <stop offset="1" stopColor="#c49350"/>
    </linearGradient>
    <linearGradient id={`${id}-stat-rose`} x2="0" y2="1">
      <stop stopColor="#ffe3dc"/>
      <stop offset=".52" stopColor="#ffaca8"/>
      <stop offset="1" stopColor="#d16f69"/>
    </linearGradient>
    <linearGradient id={`${id}-stat-bevel`} x2="0" y2="1">
      <stop stopColor="#fff0ce"/>
      <stop offset=".17" stopColor="#e2bd85"/>
      <stop offset=".51" stopColor="#58402e"/>
      <stop offset=".8" stopColor="#bd9866"/>
      <stop offset="1" stopColor="#f4d7a4"/>
    </linearGradient>
    <linearGradient id={`${id}-stat-inlay`} x2="0" y2="1">
      {GI_INLAY_STOPS.map(([offset,color])=><stop key={offset} offset={offset} stopColor={color}/>)}
    </linearGradient>
  </defs>;
}

