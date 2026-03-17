export interface Location {
  name: string;
  lat: number;
  lng: number;
}

export interface NewsItem {
  title: string;
  link: string;
  pubDate: string;
  contentSnippet: string;
  source: string;
  titleFa?: string;
  contentFa?: string;
  country?: string;
}

export type AlertCategory = 
  | 'military' 
  | 'airstrike' 
  | 'artillery' 
  | 'explosion' 
  | 'troop_movement' 
  | 'government' 
  | 'protests' 
  | 'security' 
  | 'infrastructure' 
  | 'natural'
  | 'naval'
  | 'cyber'
  | 'nuclear'
  | 'evacuation'
  | 'general';

export interface Alert {
  id: string;
  title: string;
  description: string;
  text: string; // Original text for reference
  source: string;
  sourceUrl?: string;
  timestamp: any; // Firestore Timestamp
  type: AlertCategory;
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence: number; // 0 to 1
  summaryFa?: string;
  locations: Location[];
  country?: string;
  origin?: { lat: number; lng: number };
  target?: { lat: number; lng: number };
  advancement?: {
    country: string;
    path: [number, number][];
    color?: string;
  };
}
