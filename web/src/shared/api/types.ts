export interface UserDto {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: 'CLIENT' | 'ADMIN';
  preferredLocale: 'ru' | 'en';
  active: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: UserDto;
}

export interface CategoryDto {
  id: string;
  slug: string;
  name: string;
  description?: string;
  iconKey: string;
  droneCount?: number;
}

export interface DroneDto {
  id: string;
  sku: string;
  slug: string;
  categorySlug: string;
  categoryName: string;
  name: string;
  shortDesc: string;
  description?: string;
  basePrice: number;
  baseWeightG: number;
  maxFlightTimeMin: number;
  maxSpeedKmh: number;
  maxRangeKm: number;
  maxPayloadG: number;
  thumbnailUrl?: string;
  modelGlbUrl?: string;
  customizable: boolean;
  featured: boolean;
  stockQty: number;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface CartItemDto {
  id: string;
  droneId?: string;
  configurationId?: string;
  title: string;
  thumbnailUrl?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface CartDto {
  id: string;
  items: CartItemDto[];
  totalAmount: number;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  currency: string;
  paymentStatus: string;
  createdAt: string;
}

export interface ConfigurationDto {
  id: string;
  baseDroneId: string;
  sourceType: 'USER_CUSTOM' | 'AI_GENERATED' | 'SYSTEM_PRESET';
  title: string;
  calculatedPrice: number;
  calculatedSpecs: Record<string, unknown>;
  updatedAt: string;
}
