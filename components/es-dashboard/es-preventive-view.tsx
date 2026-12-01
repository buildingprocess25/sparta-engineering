"use client"

import { useState } from "react"
import Link from "next/link"
import { ChevronRight, CalendarDays, ClipboardList, AlertTriangle, Wrench, Building2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { SpartaFilterSelect } from "@/components/ui/sparta-filter-select"
import { EsNavigationShell } from "./es-navigation-shell"
import { summarizePreventive, monthOffset, monthLabel, wibDate, recordedTaskStatus, calendarTaskHighlight, type RecordedTask } from "@/lib/tasks/preventive-metrics"
import { ChecklistStatusBadge } from "./checklist-status-badge"
import {
  SpartaStatusBadge,
  type SpartaStatusTone,
} from "@/components/shared/sparta-status-badge"

type Task = Omit<RecordedTask,"targetDate"|"completedAt"> & {targetDate:string;completedAt:string|null;objectName:string;formCode:string;reportCode?:string|null;periodKey:string}
const state = { COMPLETED:{label:"Selesai checklist",soft:"bg-emerald-100 text-emerald-800 hover:bg-emerald-100",text:"text-emerald-800"}, PENDING:{label:"Terjadwal",soft:"bg-brand-soft text-brand-strong hover:bg-brand-soft",text:"text-brand-strong"}, OVERDUE:{label:"Terlewat",soft:"bg-red-100 text-red-800 hover:bg-red-100",text:"text-red-800"} } as const
const preventiveTones: Record<keyof typeof state, SpartaStatusTone> = {
  COMPLETED: "success",
  PENDING: "warning",
  OVERDUE: "danger",
}

function taskState(t:Task,now:string) { const s=recordedTaskStatus(t,now); return s==="COMPLETED"||s==="OVERDUE"?s:"PENDING" }
export function EsPreventiveView({email,tasks,now}:{email:string;tasks:Task[];now:string}) {
  const current=wibDate(now).slice(0,7)
  const [month,setMonth]=useState(current)
  const [day,setDay]=useState<string|null>(null)
  const [trendEnd,setTrendEnd]=useState(current)
  const [hoverMonth,setHoverMonth]=useState<string|null>(null)
  const months=[...new Set([current,month,...Array.from({length:6},(_,i)=>monthOffset(trendEnd,-i)),...Array.from({length:6},(_,i)=>monthOffset(current,-i)),...tasks.map(t=>wibDate(t.targetDate).slice(0,7))])].sort().reverse()
  const summary=summarizePreventive(tasks,month,now)
  const selected=tasks.filter(t=>t.status!=="CANCELLED"&&wibDate(t.targetDate).startsWith(month))
  const [year,m]=month.split("-").map(Number)
  const first=(new Date(Date.UTC(year,m-1,1)).getUTCDay()+6)%7
  const days=new Date(Date.UTC(year,m,0)).getUTCDate()
  const trend=Array.from({length:6},(_,i)=>{const key=monthOffset(trendEnd,i-5);return {key,...summarizePreventive(tasks,key,now)}})
  const activeTrend=trend.find(t=>t.key===(hoverMonth??month))??trend[trend.length-1]
  const byDay=day?selected.filter(t=>wibDate(t.targetDate)===day):[]
  const ratio=summary.percentage??0
  return <EsNavigationShell email={email} title="Preventif" description="Monitoring pencapaian pekerjaan rutin berdasarkan target PIC yang tercatat.">
    <div className="flex items-center gap-2"><CalendarDays className="size-5 shrink-0 text-muted-foreground"/><SpartaFilterSelect ariaLabel="Bulan target preventif" value={month} onValueChange={v=>{setMonth(v);setTrendEnd(v);setHoverMonth(null);setDay(null)}} options={months.map(v=>({value:v,label:monthLabel(v)}))}/></div>
    <section aria-labelledby="preventive-hero-title" className="bg-hero flex flex-col gap-4 rounded-card p-5"><h2 id="preventive-hero-title" className="text-base font-semibold">Pencapaian Preventif</h2><div className="flex items-center gap-4 sm:gap-8"><svg viewBox="0 0 130 130" role="img" aria-label={summary.percentage===null?"Belum ada target":`${ratio}% pencapaian`} className="size-28 shrink-0 sm:size-36"><circle cx="65" cy="65" r="52" fill="none" stroke="#ffffff" strokeOpacity=".45" strokeWidth="11"/>{ratio>0&&<circle cx="65" cy="65" r="52" fill="none" stroke="var(--color-ink)" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${ratio*3.2673} 326.73`} transform="rotate(-90 65 65)"/>}<text x="65" y="65" textAnchor="middle" fontSize="25" fontWeight="600" fill="currentColor">{summary.percentage===null?"—":`${ratio}%`}</text><text x="65" y="80" textAnchor="middle" fontSize="9" fill="currentColor" opacity=".8">Pencapaian</text></svg><dl className="flex-1 space-y-2.5 text-sm">{[{label:"Target",v:summary.total,c:"bg-ink"},{label:"Sudah Preventif",v:summary.completed,c:"bg-emerald-600"},{label:"Belum Preventif",v:summary.pending,c:"bg-white"},{label:"Terlewat",v:summary.overdue,c:"bg-red-700"}].map(s=><div key={s.label} className="flex items-center justify-between gap-2 rounded-lg bg-white/30 px-3 py-1.5"><dt className="flex items-center gap-2"><span aria-hidden="true" className={`size-2.5 rounded-full ring-1 ring-ink/20 ${s.c}`}/>{s.label}</dt><dd className="text-base font-semibold tabular-nums">{s.v}</dd></div>)}</dl></div>{summary.total===0?<p className="text-sm">Belum ada target tercatat untuk bulan ini.</p>:<div className="rounded-xl bg-white/45 p-3 text-xs leading-relaxed"><p><strong>{summary.approvalPending}</strong> dari tugas sudah preventif masih menunggu ACC.</p><p><strong>{summary.notFinal}</strong> tugas sudah preventif belum memiliki laporan final (termasuk yang menunggu ACC, revisi, dan tindak lanjut).</p><p className="mt-1">Sudah Preventif mengikuti status tugas existing saat checklist dikirim; bukan status akhir perbaikan.</p></div>}<p className="text-xs">Target dihitung dari jadwal yang tersimpan dengan tanggal batas di bulan ini. Jadwal belum terbentuk tidak diperkirakan; triwulan/semester dihitung pada bulan batasnya.</p></section>
    <Card><CardHeader><CardTitle>Kalender Preventif</CardTitle><CardDescription>Pilih tanggal untuk melihat rincian tugas berdasarkan batas waktu.</CardDescription></CardHeader><CardContent className="space-y-3"><div className="grid grid-cols-7 gap-1 text-center">{["Sen","Sel","Rab","Kam","Jum","Sab","Min"].map(d=><span key={d} className="py-1 text-xs text-muted-foreground">{d}</span>)}{Array.from({length:first},(_,i)=><span key={`blank-${i}`}/>)}{Array.from({length:days},(_,i)=>{const date=`${month}-${String(i+1).padStart(2,"0")}`;const rows=selected.filter(t=>wibDate(t.targetDate)===date);const types=[...new Set(rows.map(t=>taskState(t,now)))];const highlight=calendarTaskHighlight(rows,now);const color=highlight?state[highlight].soft:"bg-transparent hover:bg-transparent";return <Button key={date} variant="ghost" aria-pressed={day===date} aria-label={`${date}: ${rows.length} tugas${types.length?", "+types.map(t=>state[t].label).join(", "):""}`} onClick={()=>setDay(date)} className={`h-11 min-w-0 flex-col gap-0 px-0 ${color} ${day===date&&highlight?"ring-2 ring-ink":""} ${date===wibDate(now)?"font-bold underline":""}`}><span>{i+1}</span></Button>})}</div><div className="flex flex-wrap gap-3 text-xs text-muted-foreground">{Object.values(state).map(s=><span key={s.label} className="flex items-center gap-1"><span className={`size-3 rounded-sm ${s.soft}`}/>{s.label}</span>)}</div>{day&&<div className="space-y-2 border-t pt-3"><h3 className="text-sm font-medium">Target {day.split("-").reverse().join("/")} · {byDay.length} tugas</h3>{!byDay.length&&<p className="text-xs text-muted-foreground">Tidak ada target tercatat.</p>}{byDay.map(t=><div key={t.id} className="flex items-center justify-between gap-2 rounded-md border p-2"><div className="min-w-0"><p className="break-words text-sm font-medium">{t.objectName}</p><p className="text-xs text-muted-foreground">{t.formCode} · {t.periodKey}</p><div className="mt-1.5 flex flex-wrap items-center gap-1.5">
  <SpartaStatusBadge
    label={state[taskState(t, now)].label}
    tone={preventiveTones[taskState(t, now)]}
    showCheck={taskState(t, now) === "COMPLETED"}
  />
  {t.reportStatus && (
    <div className="flex flex-wrap items-center gap-1">
      <span className="text-xs text-muted-foreground">
        Laporan:
      </span>
      <ChecklistStatusBadge status={t.reportStatus} />
    </div>
  )}
</div></div>{t.reportCode&&<Link className="shrink-0 text-xs font-medium text-brand-strong hover:underline" href={`/dashboard/reports/${encodeURIComponent(t.reportCode)}`}>Laporan</Link>}</div>)}</div>}</CardContent></Card>
    <Card><CardHeader><CardTitle>Pencapaian Berdasarkan Objek</CardTitle></CardHeader><CardContent className="space-y-4">{([{key:"EQUIPMENT",label:"Equipment",Icon:Wrench},{key:"ROOM",label:"Ruangan",Icon:Building2}] as const).map(({key,label,Icon})=>{const s=summarizePreventive(selected.filter(t=>t.objectType===key),month,now);return <div key={key} className="space-y-2"><div className="flex items-center gap-2 text-sm"><span className="grid size-7 place-items-center rounded-md bg-brand-soft text-brand-strong"><Icon aria-hidden="true" className="size-4"/></span>{label}<span className="ml-auto font-semibold">{s.completed}/{s.total}</span></div><div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.percentage??undefined} aria-valuetext={s.percentage===null?"Belum ada target":`${s.percentage}%`} className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{width:`${s.percentage??0}%`}}/></div><p className="text-xs text-muted-foreground">{s.percentage===null?"Belum ada target":`${s.percentage}% selesai checklist`}</p></div>})}</CardContent></Card>
    <Card>
      <CardHeader><CardTitle>Tren Pencapaian</CardTitle><CardDescription>Enam bulan hingga {monthLabel(trendEnd)}. Arahkan kursor atau fokuskan bulan untuk melihat detail; klik untuk memilih periode.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2" aria-label="Grafik tren preventif">
          <div className="flex h-40 shrink-0 flex-col justify-between pb-0 text-xs tabular-nums text-muted-foreground" aria-hidden="true">{[100,75,50,25,0].map(n=><span key={n}>{n}%</span>)}</div>
          <div className="relative min-w-0 flex-1">
            <div className="pointer-events-none absolute inset-x-0 top-0 flex h-40 flex-col justify-between" aria-hidden="true">{[100,75,50,25,0].map(n=><div key={n} className="border-t border-dashed border-border"/>)}</div>
            {hoverMonth&&<div role="tooltip" className="pointer-events-none absolute right-0 top-0 z-10 max-w-[220px] rounded-lg border bg-card p-2 text-xs text-card-foreground"><p className="font-semibold">{monthLabel(activeTrend.key)} · {activeTrend.percentage===null?"—":`${activeTrend.percentage}%`}</p><p className="mt-1 text-muted-foreground">{activeTrend.total?`${activeTrend.completed}/${activeTrend.total} selesai · ${activeTrend.pending} belum · ${activeTrend.overdue} terlewat`:"Belum ada target tercatat"}</p></div>}
            <div className="relative grid grid-cols-6 gap-1 sm:gap-3" onMouseLeave={()=>setHoverMonth(null)}>
              {trend.map(t=><Button variant="ghost" key={t.key} type="button" aria-pressed={month===t.key} aria-label={`${monthLabel(t.key)}, ${t.percentage===null?"belum ada target":`${t.percentage}%`}, ${t.completed} dari ${t.total} tugas selesai checklist`} onMouseEnter={()=>setHoverMonth(t.key)} onFocus={()=>setHoverMonth(t.key)} onBlur={()=>setHoverMonth(null)} onClick={()=>{setMonth(t.key);setDay(null);setHoverMonth(null)}} className={`group h-auto min-w-0 flex-col gap-0 rounded-lg p-0 text-center whitespace-normal focus-visible:outline-2 focus-visible:outline-ring ${activeTrend.key===t.key?"bg-brand-soft":"hover:bg-muted/50"}`}>
                <div className="relative flex h-40 w-full items-end justify-center">
                  {t.percentage===null?<span className="absolute bottom-1 text-xs text-muted-foreground">—</span>:<div className={`relative w-1/2 max-w-10 rounded-t-md transition-[height,background-color] duration-300 motion-reduce:transition-none ${activeTrend.key===t.key||month===t.key?"bg-brand":"bg-brand-tint"}`} style={{height:`${t.percentage}%`,minHeight:t.percentage===0?2:undefined}}><span className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-semibold tabular-nums ${t.percentage>=90?"top-1 text-ink":"-top-5 text-foreground"}`}>{t.percentage}%</span></div>}
                </div><p className="mt-2 truncate px-0.5 text-xs text-muted-foreground">{monthLabel(t.key).slice(0,3)} {t.key.slice(2,4)}</p><p className="pb-1 text-xs text-muted-foreground">{t.total?`${t.completed}/${t.total}`:"—"}</p>
              </Button>)}
            </div>
          </div>
        </div>
        <div aria-live="polite" className="rounded-xl border border-brand-tint bg-brand-soft p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{monthLabel(activeTrend.key)} <span className="font-normal text-muted-foreground">· {activeTrend.key===month?"Periode terpilih":"Pratinjau"}</span></p><span className="text-lg font-semibold tabular-nums text-brand-strong">{activeTrend.percentage===null?"—":`${activeTrend.percentage}%`}</span></div>
          {activeTrend.total===0?<p className="mt-2 text-sm text-muted-foreground">Belum ada target tercatat.</p>:<dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">{[{label:"Target",count:activeTrend.total},{label:"Sudah Preventif",count:activeTrend.completed},{label:"Belum Preventif",count:activeTrend.pending},{label:"Terlewat",count:activeTrend.overdue}].map(item=><div key={item.label}><dt className="text-muted-foreground">{item.label}</dt><dd className="mt-1 text-base font-semibold tabular-nums">{item.count}</dd></div>)}</dl>}
          {activeTrend.key!==month&&<p className="mt-2 text-xs text-muted-foreground">Klik bulan untuk memperbarui ringkasan, kalender, dan evaluasi.</p>}
        </div>
        <p className="text-xs text-muted-foreground">Bulan tanpa target tercatat ditampilkan sebagai —, bukan 0%.</p>
      </CardContent>
    </Card>
    <Card><CardHeader><CardTitle>Evaluasi Pekerjaan</CardTitle><CardDescription>{summary.onTime} tugas tercatat selesai tepat waktu dari {summary.completed} tugas selesai checklist.</CardDescription></CardHeader><CardContent className="space-y-2">{[{status:"PENDING",count:summary.pending,label:"Belum Preventif",Icon:ClipboardList},{status:"OVERDUE",count:summary.overdue,label:"Terlewat",Icon:AlertTriangle}].map(({status,count,label,Icon})=><Link key={status} href={`/dashboard/checklists?month=${encodeURIComponent(month)}&status=${status}`} className="flex items-center gap-3 rounded-lg border p-3 hover:border-brand-tint hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-ring"><span className={`grid size-9 shrink-0 place-items-center rounded-lg ${status==="OVERDUE"?"bg-red-50 text-red-700":"bg-brand-soft text-brand-strong"}`}><Icon aria-hidden="true" className="size-5"/></span><div className="flex-1"><p className="text-sm font-medium">{count} tugas {label.toLowerCase()}</p><p className="text-xs text-muted-foreground">Lihat Checklist Rutin sesuai filter</p></div><ChevronRight className="size-4"/></Link>)}</CardContent></Card>
  </EsNavigationShell>
}
