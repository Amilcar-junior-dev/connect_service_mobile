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
      employees: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          email: string | null;
          phone: string | null;
          avatar_url: string | null;
          active: boolean;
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
          status?: string;
          notes?: string | null;
          reminder_option?: string | null;
          repeat_option?: string | null;
          created_at?: string;
          updated_at?: string;
        };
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
