const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }

export const Icon = ({ d, size = 18, children, ...rest }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} {...rest} aria-hidden="true">
    {d ? <path d={d} /> : children}
  </svg>
)

export const SearchIcon = p => <Icon {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.2-3.2" /></Icon>
export const PinIcon = p => <Icon {...p}><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" /><circle cx="12" cy="10" r="2.6" /></Icon>
export const CameraIcon = p => <Icon {...p}><path d="M3 8.5A2 2 0 0 1 5 6.5h2l1.4-2h7.2L17 6.5h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" /><circle cx="12" cy="13" r="3.6" /></Icon>
export const UploadIcon = p => <Icon {...p}><path d="M12 16V4m0 0 4 4m-4-4L8 8" /><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></Icon>
export const CheckIcon = p => <Icon {...p}><path d="m5 13 4.5 4.5L19 7" /></Icon>
export const AlertIcon = p => <Icon {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5m0 3.2v.1" /></Icon>
export const ClipboardIcon = p => <Icon {...p}><path d="M9 4h6v3H9z" /><path d="M9 5.5H6.5A1.5 1.5 0 0 0 5 7v12a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V7a1.5 1.5 0 0 0-1.5-1.5H15" /><path d="M8.5 12h7M8.5 16h4.5" /></Icon>
export const ListIcon = p => <Icon {...p}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1.3" /><circle cx="4.5" cy="12" r="1.3" /><circle cx="4.5" cy="18" r="1.3" /></Icon>
export const ChartIcon = p => <Icon {...p}><path d="M5 20V10m7 10V4m7 16v-7" /></Icon>
export const LockIcon = p => <Icon {...p}><rect x="4.5" y="10" width="15" height="10.5" rx="2.2" /><path d="M8 10V7.5a4 4 0 0 1 8 0V10" /></Icon>
export const LockOpenIcon = p => <Icon {...p}><rect x="4.5" y="10" width="15" height="10.5" rx="2.2" /><path d="M8 10V7.5a4 4 0 0 1 7.6-1.7" /></Icon>
export const CrosshairIcon = p => <Icon {...p}><circle cx="12" cy="12" r="7.5" /><path d="M12 2.5v3m0 13v3M2.5 12h3m13 0h3" /></Icon>
export const RefreshIcon = p => <Icon {...p}><path d="M20 11a8 8 0 1 0-.9 4.6" /><path d="M20 4.5V11h-6.3" /></Icon>
export const ChevronIcon = p => <Icon {...p}><path d="m9 6 6 6-6 6" /></Icon>
export const ExternalIcon = p => <Icon {...p}><path d="M14 4h6v6" /><path d="M20 4 11 13" /><path d="M18 14v5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 19V8a1.5 1.5 0 0 1 1.5-1.5H10" /></Icon>
export const CloudOffIcon = p => <Icon {...p}><path d="M4 4l16 16" /><path d="M7 18h9.5a3.5 3.5 0 0 0 1.4-6.7A5.5 5.5 0 0 0 9.3 8.2" /><path d="M6.6 10A3.9 3.9 0 0 0 7 18" /></Icon>
