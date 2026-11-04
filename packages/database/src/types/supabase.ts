export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      packages: BusinessTable<PackageRow>;
      customers: BusinessTable<CustomerRow>;
      orders: BusinessTable<OrderRow>;
      notifications: BusinessTable<NotificationRow>;
      tenants: {
        Row: {
          id: string;
          name: string;
          slug: string;
          logo_url: string | null;
          is_active: boolean;
          retention_days: number;
          plan_tier: string;
          business_reporting_started_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['tenants']['Row']>;
        Update: Partial<Database['public']['Tables']['tenants']['Insert']>;
        Relationships: [];
      };
      plan_catalog: {
        Row: { plan_key: 'starter' | 'professional' | 'business'; display_name: string; price_minor: number | null; currency: string; max_stations: number | null; max_events: number | null; feature_printer: boolean; feature_advanced_analytics: boolean; feature_team: boolean; feature_custom_domain: boolean; feature_custom_integrations: boolean; feature_custom_branding: boolean; feature_configurable_gallery_expiry: boolean; is_active: boolean; created_at: string; updated_at: string };
        Insert: Partial<Database['public']['Tables']['plan_catalog']['Row']>;
        Update: Partial<Database['public']['Tables']['plan_catalog']['Insert']>;
        Relationships: [];
      };
      subscriptions: {
        Row: { id: string; tenant_id: string; plan_key: 'starter' | 'professional' | 'business'; status: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED' | 'SUSPENDED'; trial_starts_at: string | null; trial_ends_at: string | null; current_period_start: string | null; current_period_end: string | null; canceled_at: string | null; expires_at: string | null; payment_verified: boolean; payment_source: string | null; provider_reference: string | null; created_at: string; updated_at: string };
        Insert: Partial<Database['public']['Tables']['subscriptions']['Row']>;
        Update: Partial<Database['public']['Tables']['subscriptions']['Insert']>;
        Relationships: [];
      };
      operator_assignments: {
        Row: { id: string; tenant_id: string; profile_id: string; event_id: string; station_id: string; active: boolean; created_at: string; updated_at: string };
        Insert: Partial<Database['public']['Tables']['operator_assignments']['Row']>;
        Update: Partial<Database['public']['Tables']['operator_assignments']['Insert']>;
        Relationships: [];
      };
      mock_payment_settings: {
        Row: { singleton: boolean; enabled: boolean; environment: string; period_days: number | null; checkout_ttl_minutes: number | null; activation_mode: 'replace_from_activation' | null; business_amount_minor: number | null };
        Insert: Partial<Database['public']['Tables']['mock_payment_settings']['Row']>;
        Update: Partial<Database['public']['Tables']['mock_payment_settings']['Row']>;
        Relationships: [];
      };
      mock_payment_transactions: {
        Row: { id: string; tenant_id: string; user_id: string; plan_key: 'starter' | 'professional' | 'business'; plan_name: string; amount_minor: number; currency: string; period_days: number; status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'EXPIRED'; activation_status: 'NOT_PAID' | 'PENDING_ACTIVATION' | 'ACTIVE' | 'LEGACY_REVIEW'; activated_by: string | null; activated_at: string | null; expires_at: string; paid_at: string | null; subscription_id: string | null; idempotency_key: string; initial_subscription_snapshot: Json | null; initial_subscription_version: string | null; activation_subscription_snapshot: Json | null; activation_subscription_version: string | null; created_at: string };
        Insert: Partial<Database['public']['Tables']['mock_payment_transactions']['Row']> & Pick<Database['public']['Tables']['mock_payment_transactions']['Row'], 'tenant_id' | 'user_id' | 'plan_key' | 'plan_name' | 'amount_minor' | 'currency' | 'period_days' | 'expires_at' | 'idempotency_key'>;
        Update: Partial<Database['public']['Tables']['mock_payment_transactions']['Row']>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          tenant_id: string;
          user_id: string;
          email: string;
          full_name: string;
           role: 'PLATFORM_OWNER' | 'TENANT_ADMIN' | 'OPERATOR' | 'USER';
           account_status: 'ACTIVE' | 'SUSPENDED' | 'DISABLED';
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
          customer_id: string | null;
          order_id: string | null;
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
          photo_id: string | null;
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
      business_customers: { Row: CustomerRow & { search_text: string }; Relationships: [] };
      business_orders: { Row: OrderRow & { customers: Json; packages: Json; search_text: string }; Relationships: [] };
      business_galleries: { Row: { id: string; tenant_id: string; event_id: string; station_id: string; session_code: string; session_status: string; created_at: string; photo_count: number; token: Json | null; status: string }; Relationships: [] };
    };
    Functions: {
      business_analytics: { Args: { p_from: string; p_to: string; p_event_id: string | null }; Returns: Json };
      business_mutation: {
        Args: { p_entity: string; p_operation: string; p_id: string | null; p_payload: Json };
        Returns: Json;
      };
      operational_mutation: {
        Args: { p_operation: string; p_entity: string; p_id: string | null; p_payload: Json };
        Returns: Json;
      };
      public_gallery_access: {
        Args: { p_token: string; p_photo_id: string | null };
        Returns: undefined;
      };
      effective_entitlement_context: { Args: { p_tenant_id?: string | null }; Returns: Json };
      effective_permission_context: { Args: { p_tenant_id?: string | null }; Returns: Json };
      mock_payments_enabled: { Args: Record<string, never>; Returns: boolean };
      mock_payment_checkout: { Args: { p_actor_id: string; p_plan_key: string; p_idempotency_key: string }; Returns: Json };
      mock_payment_settle: { Args: { p_actor_id: string; p_transaction_id: string; p_status: string }; Returns: Json };
      mock_payment_overview: { Args: { p_actor_id: string }; Returns: Json };
      mock_payment_activate: { Args: { p_actor_id: string; p_transaction_id: string }; Returns: Json };
      mock_payment_approval_queue: { Args: { p_actor_id: string }; Returns: Json };
      test_set_subscription: { Args: { p_tenant_id: string; p_plan_key: string; p_status: string; p_expires_at?: string | null }; Returns: Database['public']['Tables']['subscriptions']['Row'] };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type BusinessTable<T> = { Row: T; Insert: Partial<T>; Update: Partial<T>; Relationships: [] };
type BusinessBase = { id: string; tenant_id: string; created_at: string; updated_at: string };
export type PackageRow = BusinessBase & { name: string; description: string | null; price_minor: number; currency: string; session_limit: number; photos_per_session: number; print_copies: number; retention_days: number; is_active: boolean };
export type CustomerRow = BusinessBase & { name: string; email: string | null; phone: string | null; notes: string | null; is_active: boolean };
export type OrderRow = BusinessBase & { customer_id: string; package_id: string; event_id: string | null; quantity: number; status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'; payment_status: 'UNPAID' | 'PAID' | 'REFUNDED'; package_snapshot: Json; unit_price_minor: number; total_minor: number; currency: string; paid_at: string | null; notes: string | null; idempotency_key: string; revision: number; request_payload: Json };
export type NotificationRow = { id: string; tenant_id: string; recipient_user_id: string; title: string; body: string; entity_type: string; entity_id: string | null; read_at: string | null; created_at: string };
