
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admin_audit_log": {
                  Row: {
                    "action": string,"actor_aal": string | null,"actor_id": string,"created_at": string,"id": number,"metadata": NonNullable<Json>,"reason": string,"target_user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_aal"?: string | null,"actor_id": string,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"reason": string,"target_user_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_aal"?: string | null,"actor_id"?: string,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"reason"?: string,"target_user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"app_releases": {
                  Row: {
                    "created_at": string,"force_message": string | null,"is_active": boolean,"latest_build": number,"latest_version": string,"min_supported_build": number,"min_supported_version": string,"platform": string,"store_url": string,"update_message": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"force_message"?: string | null,"is_active"?: boolean,"latest_build": number,"latest_version": string,"min_supported_build": number,"min_supported_version": string,"platform": string,"store_url": string,"update_message"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"force_message"?: string | null,"is_active"?: boolean,"latest_build"?: number,"latest_version"?: string,"min_supported_build"?: number,"min_supported_version"?: string,"platform"?: string,"store_url"?: string,"update_message"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"events": {
                  Row: {
                    "all_day": boolean,"created_at": string,"deleted_at": string | null,"description": string | null,"ends_at": string,"google_calendar_id": string | null,"google_etag": string | null,"google_event_id": string | null,"google_updated_at": string | null,"id": string,"location": string | null,"reminder_minutes": number | null,"starts_at": string,"status": string,"synced_at": string,"timezone": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "all_day"?: boolean,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"ends_at": string,"google_calendar_id"?: string | null,"google_etag"?: string | null,"google_event_id"?: string | null,"google_updated_at"?: string | null,"id"?: string,"location"?: string | null,"reminder_minutes"?: number | null,"starts_at": string,"status"?: string,"synced_at"?: string,"timezone": string,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "all_day"?: boolean,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"ends_at"?: string,"google_calendar_id"?: string | null,"google_etag"?: string | null,"google_event_id"?: string | null,"google_updated_at"?: string | null,"id"?: string,"location"?: string | null,"reminder_minutes"?: number | null,"starts_at"?: string,"status"?: string,"synced_at"?: string,"timezone"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"journal_entries": {
                  Row: {
                    "content": string,"created_at": string,"deleted_at": string | null,"id": string,"mood": string | null,"occurred_at": string,"synced_at": string,"tags": NonNullable<Json>,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"mood"?: string | null,"occurred_at": string,"synced_at"?: string,"tags"?: NonNullable<Json>,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"mood"?: string | null,"occurred_at"?: string,"synced_at"?: string,"tags"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_tokens": {
                  Row: {
                    "created_at": string,"device_id": string | null,"id": string,"last_seen_at": string,"platform": string,"token": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"device_id"?: string | null,"id"?: string,"last_seen_at"?: string,"platform": string,"token": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"device_id"?: string | null,"id"?: string,"last_seen_at"?: string,"platform"?: string,"token"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"bio": string | null,"created_at": string,"display_name": string | null,"id": string,"role": Database["public"]['Enums']["user_role"],"updated_at": string,"username": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string | null,"id": string,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username"?: string | null
                  }
                  Update: {
                    "avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string | null,"id"?: string,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"todos": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"deleted_at": string | null,"due_date": string,"id": string,"notes": string | null,"position": number,"priority": number,"synced_at": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"due_date": string,"id"?: string,"notes"?: string | null,"position"?: number,"priority"?: number,"synced_at"?: string,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"due_date"?: string,"id"?: string,"notes"?: string | null,"position"?: number,"priority"?: number,"synced_at"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_read_journal":
{ Args: { "reason": string,"target_user_id": string }; Returns: {
              "content": string,
"created_at": string,
"deleted_at": string | null,
"id": string,
"mood": string | null,
"occurred_at": string,
"synced_at": string,
"tags": NonNullable<Json>,
"updated_at": string,
"user_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "journal_entries"
        isOneToOne: false
        isSetofReturn: true
      } },
"get_my_stats":
{ Args: { "p_utc_offset_minutes"?: number }; Returns: {
              "active_days": number,"current_streak": number,"journal_entries": number,"todos_completed": number
            }[]
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           }
          }
          Enums: {
            "user_role": "user"|"admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "user_role": ["user", "admin"]
          }
        }
} as const
