export type ElementType =
  | 'BACKGROUND'
  | 'PHOTO_SLOT'
  | 'FRAME'
  | 'LOGO'
  | 'TEXT'
  | 'QR'
  | 'BARCODE'
  | 'DECORATION';

export interface TemplateElementConfig {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  z_index?: number;
  opacity?: number;
  color?: string;
  font?: string;
  font_size?: number;
  text?: string;
  asset_id?: string;
  slot_index?: number;
}

export interface TemplateDefinition {
  id: string;
  tenant_id: string;
  name: string;
  canvas_width: number;
  canvas_height: number;
  dpi: number;
  background_color: string;
  elements: TemplateElementConfig[];
}

export interface TemplateContextVariables {
  event_name: string;
  date: string;
  session_code: string;
  customer_name?: string;
  station_name: string;
  qr_code?: string;
  [key: string]: string | undefined;
}
