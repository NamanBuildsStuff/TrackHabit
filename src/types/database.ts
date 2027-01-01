export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.2'
  }
  public: {
    Tables: {
      habit_entries: {
        Row: {
          completed: boolean
          entry_date: string
          habit_id: number
          id: number
          logged_at: string
          numeric_value: number | null
          text_value: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          completed?: boolean
          entry_date: string
          habit_id: number
          id?: never
          logged_at?: string
          numeric_value?: number | null
          text_value?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          completed?: boolean
          entry_date?: string
          habit_id?: number
          id?: never
          logged_at?: string
          numeric_value?: number | null
          text_value?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'habit_entries_habit_id_fkey'
            columns: ['habit_id']
            isOneToOne: false
            referencedRelation: 'habits'
            referencedColumns: ['id']
          },
        ]
      }
      habits: {
        Row: {
          color: string
          created_at: string
          description: string | null
          emoji: string | null
          entry_type: string
          id: number
          is_archived: boolean
          name: string
          reminder_times: string[]
          schedule_days: number[]
          sort_order: number
          target_direction: string
          target_value: number | null
          unit: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          description?: string | null
          emoji?: string | null
          entry_type: string
          id?: never
          is_archived?: boolean
          name: string
          reminder_times?: string[]
          schedule_days?: number[]
          sort_order?: number
          target_direction?: string
          target_value?: number | null
          unit?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string | null
          emoji?: string | null
          entry_type?: string
          id?: never
          is_archived?: boolean
          name?: string
          reminder_times?: string[]
          schedule_days?: number[]
          sort_order?: number
          target_direction?: string
          target_value?: number | null
          unit?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          display_name: string | null
          notifications_enabled: boolean
          push_subscription: Json | null
          theme: string
          timezone: string
          ui_config: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          display_name?: string | null
          notifications_enabled?: boolean
          push_subscription?: Json | null
          theme?: string
          timezone?: string
          ui_config?: Json
          updated_at?: string
          user_id?: string
        }
        Update: {
          display_name?: string | null
          notifications_enabled?: boolean
          push_subscription?: Json | null
          theme?: string
          timezone?: string
          ui_config?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      habit_log_view: {
        Row: {
          completed: boolean | null
          entry_date: string | null
          entry_id: number | null
          entry_type: string | null
          habit_id: number | null
          habit_name: string | null
          logged_at: string | null
          numeric_value: number | null
          target_direction: string | null
          target_value: number | null
          text_value: string | null
          unit: string | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
