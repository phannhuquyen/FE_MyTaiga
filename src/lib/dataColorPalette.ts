// Concrete colors mirror the semantic ramps in main.css. Work item/department
// APIs store color values as data, so selectors need hex values instead of CSS vars.
export const DATA_COLOR_PALETTE = [
  { value: '#bf4d08', label: 'Cam cháy' }, // primary-600
  { value: '#2162b8', label: 'Xanh thông tin' }, // info-600
  { value: '#6c3859', label: 'Mận' }, // tertiary-600
  { value: '#1b8553', label: 'Xanh hoàn thành' }, // success-600
  { value: '#925d07', label: 'Hổ phách' }, // warning-700
  { value: '#c22a41', label: 'Đỏ crimson' }, // danger-600
  { value: '#54463b', label: 'Espresso' }, // secondary-600
] as const

export const DEFAULT_DATA_COLOR = DATA_COLOR_PALETTE[0].value
