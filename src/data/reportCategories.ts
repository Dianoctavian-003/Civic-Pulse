import type { ReportCategory } from '../types/civic';

export interface ReportCategoryOption {
  value: ReportCategory;
  label: string;
}

export interface HomeCategoryOption extends ReportCategoryOption {
  icon:
    | 'construct-outline'
    | 'leaf-outline'
    | 'water-outline'
    | 'trail-sign-outline'
    | 'bulb-outline'
    | 'trash-outline'
    | 'business-outline'
    | 'help-circle-outline';
}

export const REPORT_CATEGORY_OPTIONS: readonly ReportCategoryOption[] = [
  { value: 'road_damage', label: 'Jalan Berlubang' },
  { value: 'fallen_tree', label: 'Pohon Tumbang' },
  { value: 'flooding', label: 'Banjir' },
  { value: 'landslide', label: 'Tanah Longsor' },
  { value: 'streetlight_out', label: 'Lampu Jalan Mati' },
  { value: 'waste_accumulation', label: 'Sampah Menumpuk' },
  { value: 'facility_damage', label: 'Kerusakan Fasilitas Umum' },
  { value: 'other', label: 'Lainnya' },
  { value: 'broken_bridge', label: 'Jembatan Rusak' },
  { value: 'drainage_clog', label: 'Drainase Tersumbat' },
];

export const HOME_CATEGORY_OPTIONS: readonly HomeCategoryOption[] = [
  { value: 'road_damage', label: 'Jalan Berlubang', icon: 'construct-outline' },
  { value: 'fallen_tree', label: 'Pohon Tumbang', icon: 'leaf-outline' },
  { value: 'flooding', label: 'Banjir', icon: 'water-outline' },
  { value: 'landslide', label: 'Tanah Longsor', icon: 'trail-sign-outline' },
  { value: 'streetlight_out', label: 'Lampu Jalan Mati', icon: 'bulb-outline' },
  {
    value: 'waste_accumulation',
    label: 'Sampah Menumpuk',
    icon: 'trash-outline',
  },
  {
    value: 'facility_damage',
    label: 'Kerusakan Fasilitas Umum',
    icon: 'business-outline',
  },
  { value: 'other', label: 'Lainnya', icon: 'help-circle-outline' },
];

export function getReportCategoryLabel(category: ReportCategory): string {
  return (
    REPORT_CATEGORY_OPTIONS.find((option) => option.value === category)?.label ??
    category
  );
}
