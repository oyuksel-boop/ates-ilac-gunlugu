import { useEffect, useState, type ReactNode } from 'react'
import type { Child } from '../domain/types'

// One line style for everything: 24 grid, 1.75 stroke, round joins, a 15% tint for the accent area.
const T = { fill: 'currentColor', fillOpacity: 0.15, stroke: 'none' }
const P: Record<string, ReactNode> = {
  home: <><path {...T} d="M5 11l7-6 7 6v9H5z" /><path d="M3.5 12 12 4.5l8.500 7.500M6 10.500V20h12v-9.500M10 20v-5h4v5" /></>,
  timeline: <><path d="M6 4v16" /><circle cx="6" cy="7" r="2" {...T} fillOpacity={0.3} /><circle cx="6" cy="7" r="2" /><circle cx="6" cy="16" r="2" /><path d="M11 7h9M11 16h6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  report: <><path {...T} d="M6 3.500h8l4 4V20.500H6z" /><path d="M14 3.500H7A1.500 1.500 0 0 0 5.500 5v14A1.500 1.500 0 0 0 7 20.500h10a1.500 1.500 0 0 0 1.500-1.500V8zM14 3.500V8h4.500M9 16v-2M12 16v-4M15 16v-1" /></>,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" {...T} /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" {...T} /><circle cx="9" cy="17" r="2" /></>,
  thermo: <><circle cx="12" cy="17" r="3.500" {...T} /><path d="M14.500 14V5.500a2.500 2.500 0 0 0-5 0V14a4 4 0 1 0 5 0zM12 9v8" /><circle cx="12" cy="17" r="1.250" fill="currentColor" /></>,
  syrup: <><path {...T} d="M7 13h10v7H7z" /><path d="M9.500 3.500h5V7h-5zM9.500 7C9.500 9 7 9 7 11.500V19a1.500 1.500 0 0 0 1.500 1.500h7A1.500 1.500 0 0 0 17 19v-7.500C17 9 14.500 9 14.500 7M7 13h10M7 17.500h10" /></>,
  syringe: <><path {...T} d="m9 11 4 4 4.500-4.500-4-4z" /><path d="m4 20 3.500-3.500M7 13l4 4 6.500-6.500-4-4zM15.500 8.500l3-3M16.500 3.500l4 4M10 10l1.500 1.500M12 8l1.500 1.500" /></>,
  tablet: <><path {...T} d="M4.700 12A5 5 0 0 1 12 4.700l3.600 3.700-7.200 7.200z" /><rect x="2.800" y="8" width="18.400" height="8" rx="4" transform="rotate(-45 12 12)" /><path d="m9.200 9.200 5.600 5.600" /></>,
  suppository: <><path {...T} d="M8 12h8v7H8z" /><path d="M12 3.500c-2.500 2.500-4 5-4 8V18a2.500 2.500 0 0 0 2.500 2.500h3A2.500 2.500 0 0 0 16 18v-6.500c0-3-1.500-5.500-4-8zM8 13h8" /></>,
  eyedrop: <><path {...T} d="M12 13.500c-1.500 2-2.500 3-2.500 4.500a2.500 2.500 0 0 0 5 0c0-1.500-1-2.500-2.500-4.500z" /><path d="M3 8.500C5.500 5 8.500 3.500 12 3.500S18.500 5 21 8.500c-1 1.300-2 2.300-3.200 3.100M3 8.500c1 1.300 2 2.300 3.200 3.100" /><circle cx="12" cy="8" r="2" /><path d="M12 13.500c-1.500 2-2.500 3-2.500 4.500a2.500 2.500 0 0 0 5 0c0-1.500-1-2.500-2.500-4.500z" /></>,
  supplement: <><path {...T} d="M6 10h12v9H6z" /><path d="M7 4h10v3.500H7zM8 7.500c-1 .5-2 1.500-2 3V19a1.500 1.500 0 0 0 1.500 1.500h9A1.500 1.500 0 0 0 18 19v-8.500c0-1.500-1-2.500-2-3M12 11.500v5M9.500 14h5" /></>,
  other: <><circle cx="12" cy="12" r="8" {...T} /><circle cx="12" cy="12" r="8" /><path d="M12 8.500v7M8.500 12h7" /></>,
  bottle: <><path {...T} d="M8 14h8v6H8z" /><path d="M10.500 5.500C10.500 4 11 3 12 3s1.500 1 1.500 2.500M9 5.500h6V8H9zM9 8c-1 1-1.500 2-1.500 3.500V19A1.500 1.500 0 0 0 9 20.500h6a1.500 1.500 0 0 0 1.500-1.500v-7.500C16.500 10 16 9 15 8M7.500 14H11M7.500 17H10" /></>,
  cup: <><path {...T} d="M6.700 11h10.600l-.8 9h-9z" /><path d="M6 5h12l-1.300 14a1.500 1.500 0 0 1-1.500 1.500H8.800A1.500 1.500 0 0 1 7.300 19zM6.600 11h10.800" /></>,
  bowl: <><path {...T} d="M4 12h16c0 4-3 7-8 7s-8-3-8-7z" /><path d="M3.500 12h17c0 4.500-3.500 7.500-8.500 7.500S3.500 16.500 3.500 12zM9 8.500c-1-1 1-2 0-3.500M13 8.500c-1-1 1-2 0-3.500M9 19.500h6" /></>,
  diaper: <><path {...T} d="M4 9c3 0 5 4 5.500 8.500h5C15 13 17 9 20 9V7H4z" /><path d="M3.500 6.500h17v3c-3 .5-5 3.500-5.500 8.500H9C8.500 13 6.500 10 3.500 9.500zM6 6.500V9M18 6.500V9M9.500 18.500h5" /></>,
  symptom: <><circle cx="12" cy="12" r="8.500" {...T} /><circle cx="12" cy="12" r="8.500" /><path d="M8.500 16c1-1.300 2.200-2 3.500-2s2.500.7 3.500 2M9 9.500v.5M15 9.500v.5" /></>,
  note: <><path {...T} d="M5 4h14v11l-5 5H5z" /><path d="M19 14.500V5.500A1.500 1.500 0 0 0 17.500 4h-11A1.500 1.500 0 0 0 5 5.500v13A1.500 1.500 0 0 0 6.500 20H14zM19 14.500h-3.500A1.500 1.500 0 0 0 14 16v4M8.500 8.500h7M8.500 12h4" /></>,
  mic: <><rect x="9" y="3.500" width="6" height="11" rx="3" {...T} /><rect x="9" y="3.500" width="6" height="11" rx="3" /><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v2.500" /></>,
  stop: <rect x="6.500" y="6.500" width="11" height="11" rx="2" fill="currentColor" />,
  calendar: <><path {...T} d="M4 9h16V5.500H4z" /><rect x="4" y="5" width="16" height="15.500" rx="2" /><path d="M4 9.500h16M8 3v4M16 3v4M12 12.500v2.500l2 1" /></>,
  moon: <><path {...T} d="M19.500 14A8 8 0 1 1 10 4.500a6.500 6.500 0 0 0 9.500 9.500z" /><path d="M19.500 14A8 8 0 1 1 10 4.500a6.500 6.500 0 0 0 9.500 9.500zM17 4v3M15.500 5.500h3" /></>,
  sun: <><circle cx="12" cy="12" r="4" {...T} /><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400" /></>,
  undo: <path d="M9 5 4.500 9.500 9 14M4.500 9.500H14a5 5 0 0 1 0 10h-3" />,
  trash: <path d="M4.500 7h15M9 7V4.500h6V7M6.500 7l1 13h9l1-13M10 11v5.500M14 11v5.500" />,
  back: <path d="m14.500 5-7 7 7 7" />,
  next: <path d="m9.500 5 7 7-7 7" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12.500 4.500 4.500L19 7.500" />,
  phone: <path d="M8.500 4H6a2 2 0 0 0-2 2c0 7.700 6.300 14 14 14a2 2 0 0 0 2-2v-2.500L16 14l-2 2c-2.500-1-5-3.500-6-6l2-2z" />,
  clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7v5l3.500 2" /></>,
  user: <><circle cx="12" cy="8" r="3.500" {...T} /><circle cx="12" cy="8" r="3.500" /><path d="M5 20c.5-4 3.500-6 7-6s6.500 2 7 6" /></>,
  lock: <><rect x="5" y="10.500" width="14" height="10" rx="2" {...T} /><rect x="5" y="10.500" width="14" height="10" rx="2" /><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500M12 14.500v2" /></>,
  share: <path d="M12 3.500V15M8 7.500l4-4 4 4M7 11H5.500v9h13v-9H17" />,
  bell: <><path {...T} d="M6 16.500V11a6 6 0 0 1 12 0v5.500z" /><path d="M4.500 17h15L18 15v-4a6 6 0 0 0-12 0v4zM10 20h4" /></>,
  refresh: <path d="M19.500 12a7.500 7.500 0 1 1-2.500-5.600M19.500 4v4.500H15" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.500M12 7.500v.5" /></>,
  caution: <path d="M12 3.500 21.500 20h-19zM12 10v4.500M12 17v.3" />,
  critical: <path d="M8 3h8l5 5v8l-5 5H8l-5-5V8zM12 7.500v5.500M12 16v.3" />,
  emergency: <><path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z" /><path transform="translate(5.400 5.400) scale(.55)" d="M8.500 4H6a2 2 0 0 0-2 2c0 7.700 6.300 14 14 14a2 2 0 0 0 2-2v-2.500L16 14l-2 2c-2.500-1-5-3.500-6-6l2-2z" /></>,
}
P.block = P.caution
export function Icon({ name, size = 24, color, className }: { name: string; size?: number; color?: string; className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} className={className} style={{ color, flexShrink: 0 }} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">{P[name]}</svg>
}

const face = { fill: 'none', stroke: '#FFFFFF', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
const eyes = <path {...face} strokeWidth={3} d="M15.500 21v.1M24.500 21v.1" />
const ANIMALS: Record<string, ReactNode> = {
  bear: <><circle cx="12.500" cy="12.500" r="3.500" {...face} /><circle cx="27.500" cy="12.500" r="3.500" {...face} /><circle cx="20" cy="22" r="10" fill="var(--av)" stroke="#fff" strokeWidth="2" />{eyes}<path {...face} d="M17.500 26c1.500 1.500 3.500 1.500 5 0M20 24.500v1.500" /></>,
  bunny: <><path {...face} d="M15.500 14c-3-7-1-10 1-9s2 5 2 8M24.500 14c3-7 1-10-1-9s-2 5-2 8" /><circle cx="20" cy="23" r="9.500" fill="var(--av)" stroke="#fff" strokeWidth="2" />{eyes}<path {...face} d="m18.500 25 1.500 1.500 1.500-1.500M20 26.500V28" /></>,
  fox: <><path d="M9 10l7 4h8l7-4v11c0 6-6 11-11 11S9 27 9 21z" fill="var(--av)" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />{eyes}<path {...face} d="M18.500 27h3L20 29z" /></>,
  owl: <><path d="M10 9c3 2 5 2.500 10 2.500S27 11 30 9v13c0 6-4 10-10 10s-10-4-10-10z" fill="var(--av)" stroke="#fff" strokeWidth="2" strokeLinejoin="round" /><circle cx="15.500" cy="19" r="3.500" {...face} /><circle cx="24.500" cy="19" r="3.500" {...face} /><path {...face} d="m18.500 24 1.500 2.500 1.500-2.500" /></>,
  whale: <><path d="M7 22c0-5 5-8 11-8 7 0 10 5 14 2-1 8-6 13-14 13-7 0-11-3-11-7z" fill="var(--av)" stroke="#fff" strokeWidth="2" strokeLinejoin="round" /><path {...face} strokeWidth={3} d="M14 21v.1" /><path {...face} d="M18 10c0-2-1.500-3-3-3M18 10c0-2 1.500-3 3-3M18 10v2" /></>,
  star: <path d="m20 8 3.700 7.800 8.300 1.200-6 6 1.400 8.500L20 27.500l-7.400 4 1.400-8.500-6-6 8.300-1.200z" {...face} />,
}
export const AVATARS = Object.keys(ANIMALS)
export const COLORS = ['teal', 'blue', 'orange', 'green', 'purple', 'amber']
export function useBlobUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) { setUrl(undefined); return }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}
// Avatars keep one darker tone in both themes so the white drawing stays readable.
const AV: Record<string, string> = { teal: '#1F6F6B', blue: '#0B639A', orange: '#B04A06', green: '#0C6B4F', purple: '#7F4269', amber: '#7A6104' }
export function Avatar({ child, size = 40 }: { child: Pick<Child, 'avatar' | 'color' | 'photo'>; size?: number }) {
  const url = useBlobUrl(child.photo)
  const ring = { width: size, height: size, borderRadius: '50%', flexShrink: 0 }
  if (url) return <img src={url} alt="" style={{ ...ring, objectFit: 'cover', border: `3px solid var(--c-${child.color})` }} />
  return <svg aria-hidden="true" viewBox="0 0 40 40" style={{ ...ring, background: AV[child.color], ['--av' as string]: AV[child.color] }}>{ANIMALS[child.avatar]}</svg>
}

/** Small empty-state scenes in the same line style. */
export function Scene({ name }: { name: 'night' | 'table' | 'diary' }) {
  const a = { fill: 'var(--primary)', fillOpacity: 0.14, stroke: 'none' }
  const body = {
    night: <><rect x="62" y="14" width="76" height="84" rx="10" {...a} /><rect x="62" y="14" width="76" height="84" rx="10" /><path d="M100 14v84M62 56h76" /><path d="M122 26a11 11 0 1 0 6 17 9 9 0 0 1-6-17z" fill="var(--c-amber)" fillOpacity=".25" stroke="var(--c-amber)" /><path d="M76 30v4M74 32h4M84 44v4M82 46h4" stroke="var(--c-amber)" /><path d="M30 128h180" /><circle cx="170" cy="104" r="15" {...a} /><circle cx="170" cy="104" r="15" /><circle cx="158" cy="91" r="5" /><circle cx="182" cy="91" r="5" /><path d="M162 103c2 2 4 2 6 0M173 103c2 2 4 2 6 0M168 110h4M152 128c0-8 6-11 18-11s18 3 18 11" /></>,
    table: <><path d="M28 122h184M48 122v14M192 122v14" /><path d="M70 78h34l-4 40a4 4 0 0 1-4 4H78a4 4 0 0 1-4-4z" /><path {...a} d="M72 94h30l-3 28H75z" /><path d="M72 94h30" /><path {...a} d="M124 92h60c0 18-12 30-30 30s-30-12-30-30z" /><path d="M122 92h64c0 18-13 30-32 30s-32-12-32-30z" /><path d="M146 80c-4-5 4-8 0-14M162 80c-4-5 4-8 0-14" stroke="var(--c-amber)" /></>,
    diary: <><path d="M28 130h184" /><rect x="62" y="34" width="82" height="96" rx="9" {...a} /><rect x="62" y="34" width="82" height="96" rx="9" /><path d="M78 34v96M92 58h36M92 74h36M92 90h22" /><path d="M172 104V48a9 9 0 0 0-18 0v56a15 15 0 1 0 18 0z" fill="var(--bg)" /><path d="M163 66v44" stroke="var(--c-orange)" strokeWidth="4" /><circle cx="163" cy="115" r="7" fill="var(--c-orange)" stroke="none" /></>,
  }[name]
  return <svg aria-hidden="true" viewBox="0 0 240 144" className="mx-auto w-44 text-muted" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">{body}</svg>
}
