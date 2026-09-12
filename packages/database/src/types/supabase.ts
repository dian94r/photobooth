export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      tenants: {
        Row: {
          id: string;
          name: string;
          slug: string;
          logo_url: string | null;
          is_active: boolean;
          retention_days: number;
          plan_tier: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['tenants']['Row']>;
        Update: Partial<Database['public']['Tables']['tenants']['Insert']>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          tenant_id: string;
          user_id: string;
          email: string;
          full_name: string;
          role: 'PLATFORM_OWNER' | 'TENANT_ADMIN' | 'OPERATOR';
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['profiles']['Row']>;
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>;
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          tenant_id: string;
          name: string;
          code: string;
          description: string | null;
          start_date: string;
          end_date: string;
          is_active: boolean;
          retention_days: number;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['events']['Row']>;
        Update: Partial<Database['public']['Tables']['events']['Insert']>;
        Relationships: [];
      };
      stations: {
        Row: {
          id: string;
          tenant_id: string;
          event_id: string;
          name: string;
          status: string;
          agent_id: string | null;
          camera_id: string | null;
          printer_id: string | null;
          agent_version: string | null;
          last_seen_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['stations']['Row']>;
        Update: Partial<Database['public']['Tables']['stations']['Insert']>;
        Relationships: [];
      };
      devices: {
        Row: {
          id: string;
          tenant_id: string;
          device_type: 'CAMERA' | 'PRINTER';
          name: string;
          model: string | null;
          serial_number: string | null;
          status: string;
          capabilities: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['devices']['Row']>;
        Update: Partial<Database['public']['Tables']['devices']['Insert']>;
        Relationships: [];
      };
      templates: {
        Row: {
          id: string;
          tenant_id: string;
          name: string;
          canvas_width: number;
          canvas_height: number;
          dpi: number;
          background_color: string;
          preview_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['templates']['Row']>;
        Update: Partial<Database['public']['Tables']['templates']['Insert']>;
        Relationships: [];
      };
      template_elements: {
        Row: {
          id: string;
          tenant_id: string;
          template_id: string;
          type: string;
          x: number;
          y: number;
          width: number;
          height: number;
          rotation: number;
          z_index: number;
          opacity: number;
          color: string | null;
          font: string | null;
          font_size: number | null;
          text: string | null;
          asset_id: string | null;
          slot_index: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['template_elements']['Row']>;
        Update: Partial<Database['public']['Tables']['template_elements']['Insert']>;
        Relationships: [];
      };
      sessions: {
        Row: {
          id: string;
          tenant_id: string;
          event_id: string;
          station_id: string;
          session_code: string;
          status: string;
          customer_name: string | null;
          customer_email: string | null;
          template_id: string | null;
          total_photos: number;
          completed_photos: number;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['sessions']['Row']>;
        Update: Partial<Database['public']['Tables']['sessions']['Insert']>;
        Relationships: [];
      };
      photos: {
        Row: {
          id: string;
          tenant_id: string;
          session_id: string;
          slot_index: number;
          asset_type: 'ORIGINAL' | 'PROCESSED' | 'FINAL' | 'THUMBNAIL';
          storage_path: string;
          file_name: string;
          file_size_bytes: number;
          mime_type: string;
          width: number;
          height: number;
          is_confirmed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['photos']['Row']>;
        Update: Partial<Database['public']['Tables']['photos']['Insert']>;
        Relationships: [];
      };
      public_tokens: {
        Row: {
          id: string;
          tenant_id: string;
          session_id: string;
          token: string;
          expires_at: string;
          is_revoked: boolean;
          access_count: number;
          last_accessed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['public_tokens']['Row']>;
        Update: Partial<Database['public']['Tables']['public_tokens']['Insert']>;
        Relationships: [];
      };
      print_jobs: {
        Row: {
          id: string;
          tenant_id: string;
          session_id: string;
          station_id: string;
          printer_id: string;
          idempotency_key: string;
          status: string;
          copies: number;
          image_url: string;
          retries: number;
          error_message: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['print_jobs']['Row']>;
        Update: Partial<Database['public']['Tables']['print_jobs']['Insert']>;
        Relationships: [];
      };
      sync_jobs: {
        Row: {
          id: string;
          tenant_id: string;
          station_id: string;
          job_type: string;
          payload: Json;
          status: string;
          retries: number;
          error_message: string | null;
          synced_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['sync_jobs']['Row']>;
        Update: Partial<Database['public']['Tables']['sync_jobs']['Insert']>;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          tenant_id: string;
          actor_id: string | null;
          actor_email: string | null;
          action: string;
          entity_type: string;
          entity_id: string;
          payload: Json;
          ip_address: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['audit_logs']['Row']>;
        Update: Partial<Database['public']['Tables']['audit_logs']['Insert']>;
        Relationships: [];
      };
      storage_assets: {
        Row: {
          id: string;
          tenant_id: string;
          bucket_name: string;
          storage_path: string;
          file_name: string;
          file_size_bytes: number;
          mime_type: string;
          metadata: Json;
          is_deleted: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['storage_assets']['Row']>;
        Update: Partial<Database['public']['Tables']['storage_assets']['Insert']>;
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
