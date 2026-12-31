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
      companies: {
        Row: {
          id: string;
          owner_id: string;
          company_name: string;
          slug: string;
          segment: string;
          team_size: string;
          service_type: string;
          zip_code: string | null;
          city: string | null;
          state: string | null;
          address: string | null;
          logo_url: string | null;
          cover_url: string | null;
          primary_color: string | null;
          first_name: string | null;
          last_name: string | null;
          avatar_url: string | null;
          specialization: string | null;
          operating_hours: Json | null;
          about: string | null;
          contact_email: string | null;
          contact_phone: string | null;
          instagram: string | null;
          facebook: string | null;
          booking_min_notice_minutes: number;
          booking_window_days: number;
          cancel_deadline_minutes: number;
          booking_page_enabled: boolean;
          booking_show_prices: boolean;
          booking_choose_employee: boolean;
          booking_email_field: 'off' | 'optional' | 'required';
          booking_birth_field: 'off' | 'optional' | 'required';
          booking_notes_field: 'off' | 'optional' | 'required';
          booking_question_field: 'off' | 'optional' | 'required';
          booking_question: string | null;
          booking_payment_methods: ('pix' | 'credit' | 'debit' | 'cash')[];
          booking_seen_at: string | null;
          onboarding_completed: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          company_name: string;
          slug: string;
          segment: string;
          team_size: string;
          service_type: string;
          zip_code?: string | null;
          city?: string | null;
          state?: string | null;
          address?: string | null;
          logo_url?: string | null;
          cover_url?: string | null;
          primary_color?: string | null;
          first_name?: string | null;
          last_name?: string | null;
          avatar_url?: string | null;
          specialization?: string | null;
          operating_hours?: Json | null;
          about?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          instagram?: string | null;
          facebook?: string | null;
          booking_min_notice_minutes?: number;
          booking_window_days?: number;
          cancel_deadline_minutes?: number;
          booking_page_enabled?: boolean;
          booking_show_prices?: boolean;
          booking_choose_employee?: boolean;
          booking_email_field?: 'off' | 'optional' | 'required';
          booking_birth_field?: 'off' | 'optional' | 'required';
          booking_notes_field?: 'off' | 'optional' | 'required';
          booking_question_field?: 'off' | 'optional' | 'required';
          booking_question?: string | null;
          booking_payment_methods?: ('pix' | 'credit' | 'debit' | 'cash')[];
          booking_seen_at?: string | null;
          onboarding_completed?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          company_name?: string;
          slug?: string;
          segment?: string;
          team_size?: string;
          service_type?: string;
          zip_code?: string | null;
          city?: string | null;
          state?: string | null;
          address?: string | null;
          logo_url?: string | null;
          cover_url?: string | null;
          primary_color?: string | null;
          first_name?: string | null;
          last_name?: string | null;
          avatar_url?: string | null;
          specialization?: string | null;
          operating_hours?: Json | null;
          about?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          instagram?: string | null;
          facebook?: string | null;
          booking_min_notice_minutes?: number;
          booking_window_days?: number;
          cancel_deadline_minutes?: number;
          booking_page_enabled?: boolean;
          booking_show_prices?: boolean;
          booking_choose_employee?: boolean;
          booking_email_field?: 'off' | 'optional' | 'required';
          booking_birth_field?: 'off' | 'optional' | 'required';
          booking_notes_field?: 'off' | 'optional' | 'required';
          booking_question_field?: 'off' | 'optional' | 'required';
          booking_question?: string | null;
          booking_payment_methods?: ('pix' | 'credit' | 'debit' | 'cash')[];
          booking_seen_at?: string | null;
          onboarding_completed?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      schedule_blocks: {
        Row: {
          id: string;
          company_id: string;
          employee_id: string | null;
          start_date: string;
          end_date: string;
          start_time: string | null;
          end_time: string | null;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          employee_id?: string | null;
          start_date: string;
          end_date: string;
          start_time?: string | null;
          end_time?: string | null;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          employee_id?: string | null;
          start_date?: string;
          end_date?: string;
          start_time?: string | null;
          end_time?: string | null;
          reason?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      service_categories: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      services: {
        Row: {
          id: string;
          company_id: string;
          category_id: string | null;
          name: string;
          description: string | null;
          price: number;
          duration_minutes: number;
          color: string | null;
          cover_image_url: string | null;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          category_id?: string | null;
          name: string;
          description?: string | null;
          price?: number;
          duration_minutes?: number;
          color?: string | null;
          cover_image_url?: string | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          category_id?: string | null;
          name?: string;
          description?: string | null;
          price?: number;
          duration_minutes?: number;
          color?: string | null;
          cover_image_url?: string | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      employee_services: {
        Row: {
          employee_id: string;
          service_id: string;
          company_id: string;
        };
        Insert: {
          employee_id: string;
          service_id: string;
          company_id: string;
        };
        Update: {
          employee_id?: string;
          service_id?: string;
          company_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'employee_services_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'employee_services_service_id_fkey';
            columns: ['service_id'];
            isOneToOne: false;
            referencedRelation: 'services';
            referencedColumns: ['id'];
          },
        ];
      };
      employees: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          email: string | null;
          phone: string | null;
          avatar_url: string | null;
          active: boolean;
          is_owner: boolean;
          all_services: boolean;
          working_hours: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          name: string;
          email?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          active?: boolean;
          is_owner?: boolean;
          all_services?: boolean;
          working_hours?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          name?: string;
          email?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          active?: boolean;
          is_owner?: boolean;
          all_services?: boolean;
          working_hours?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      clients: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          email: string | null;
          phone: string;
          birth_date: string | null;
          avatar_url: string | null;
          notes: string | null;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          name: string;
          email?: string | null;
          phone: string;
          birth_date?: string | null;
          avatar_url?: string | null;
          notes?: string | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          name?: string;
          email?: string | null;
          phone?: string;
          birth_date?: string | null;
          avatar_url?: string | null;
          notes?: string | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      appointment_services: {
        Row: {
          id: string;
          appointment_id: string;
          company_id: string;
          service_id: string | null;
          name: string;
          price: number;
          duration_minutes: number;
        };
        Insert: {
          id?: string;
          appointment_id: string;
          company_id: string;
          service_id?: string | null;
          name: string;
          price: number;
          duration_minutes: number;
        };
        Update: {
          id?: string;
          appointment_id?: string;
          company_id?: string;
          service_id?: string | null;
          name?: string;
          price?: number;
          duration_minutes?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'appointment_services_appointment_id_fkey';
            columns: ['appointment_id'];
            isOneToOne: false;
            referencedRelation: 'appointments';
            referencedColumns: ['id'];
          },
        ];
      };
      appointments: {
        Row: {
          id: string;
          company_id: string;
          client_id: string | null;
          employee_id: string | null;
          appointment_date: string;
          start_time: string;
          end_time: string;
          total_price: number;
          original_price: number;
          allow_conflict: boolean;
          payment_method: string | null;
          series_id: string | null;
          source: 'app' | 'link';
          manage_hash: string | null;
          expected_payment_method: 'pix' | 'credit' | 'debit' | 'cash' | null;
          client_name_given: string | null;
          client_notes: string | null;
          client_question: string | null;
          client_answer: string | null;
          link_canceled_at: string | null;
          status: string;
          notes: string | null;
          reminder_option: string | null;
          repeat_option: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          client_id?: string | null;
          employee_id?: string | null;
          appointment_date: string;
          start_time: string;
          end_time: string;
          total_price?: number;
          original_price?: number;
          allow_conflict?: boolean;
          payment_method?: string | null;
          series_id?: string | null;
          source?: 'app' | 'link';
          manage_hash?: string | null;
          expected_payment_method?: 'pix' | 'credit' | 'debit' | 'cash' | null;
          client_name_given?: string | null;
          client_notes?: string | null;
          client_question?: string | null;
          client_answer?: string | null;
          link_canceled_at?: string | null;
          status?: string;
          notes?: string | null;
          reminder_option?: string | null;
          repeat_option?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          client_id?: string | null;
          employee_id?: string | null;
          appointment_date?: string;
          start_time?: string;
          end_time?: string;
          total_price?: number;
          original_price?: number;
          allow_conflict?: boolean;
          payment_method?: string | null;
          series_id?: string | null;
          source?: 'app' | 'link';
          manage_hash?: string | null;
          expected_payment_method?: 'pix' | 'credit' | 'debit' | 'cash' | null;
          client_name_given?: string | null;
          client_notes?: string | null;
          client_question?: string | null;
          client_answer?: string | null;
          link_canceled_at?: string | null;
          status?: string;
          notes?: string | null;
          reminder_option?: string | null;
          repeat_option?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'appointments_client_id_fkey';
            columns: ['client_id'];
            isOneToOne: false;
            referencedRelation: 'clients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'appointments_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      account_purge_date: { Args: Record<string, never>; Returns: string | null };
      account_future_appointments: { Args: Record<string, never>; Returns: number };
      request_account_deletion: { Args: Record<string, never>; Returns: string };
      cancel_account_deletion: { Args: Record<string, never>; Returns: undefined };
      save_appointment: {
        Args: {
          p_id: string | null;
          p_company_id: string;
          p_client_id: string;
          p_employee_id: string;
          p_date: string;
          p_start: string;
          p_service_ids: string[];
          p_total: number | null;
          p_notes: string | null;
          p_allow_conflict: boolean;
          p_updated_at?: string | null;
          p_price?: number;
          p_minutes?: number;
        };
        Returns: string;
      };
      save_appointment_series: {
        Args: {
          p_series_id: string;
          p_main_id: string | null;
          p_ids: string[];
          p_dates: string[];
          p_versions: (string | null)[];
          p_company_id: string;
          p_client_id: string;
          p_employee_id: string;
          p_start: string;
          p_service_ids: string[];
          p_total: number | null;
          p_notes: string | null;
          p_price: number;
          p_minutes: number;
        };
        Returns: undefined;
      };
      cancel_appointments: {
        Args: { p_company_id: string; p_ids: string[]; p_versions: string[] };
        Returns: undefined;
      };
      set_employee_services: {
        Args: { p_employee_id: string; p_all: boolean; p_service_ids: string[] };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
