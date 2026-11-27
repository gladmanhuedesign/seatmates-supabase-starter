export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      circle_members: {
        Row: {
          circle_id: string
          user_id: string
        }
        Insert: {
          circle_id: string
          user_id: string
        }
        Update: {
          circle_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "circle_members_circle_id_fkey"
            columns: ["circle_id"]
            isOneToOne: false
            referencedRelation: "circles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "circle_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      circles: {
        Row: {
          created_at: string
          group_id: string
          id: string
          kind: string
          name: string
          owner_user_id: string | null
          rank: number
        }
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          kind?: string
          name: string
          owner_user_id?: string | null
          rank?: number
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          kind?: string
          name?: string
          owner_user_id?: string | null
          rank?: number
        }
        Relationships: [
          {
            foreignKeyName: "circles_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "circles_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      claims: {
        Row: {
          created_at: string
          id: string
          offer_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          offer_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          offer_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "claims_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      drafts: {
        Row: {
          created_at: string
          current_idx: number
          finished_at: string | null
          game_ids: string[]
          group_id: string
          id: string
          pick_order: string[]
          picks: Json
          started_at: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_idx?: number
          finished_at?: string | null
          game_ids?: string[]
          group_id: string
          id?: string
          pick_order?: string[]
          picks?: Json
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_idx?: number
          finished_at?: string | null
          game_ids?: string[]
          group_id?: string
          id?: string
          pick_order?: string[]
          picks?: Json
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "drafts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: true
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      game_preferences: {
        Row: {
          created_at: string
          group_id: string
          id: string
          preference: string
          team_game_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          preference: string
          team_game_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          preference?: string
          team_game_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_preferences_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_preferences_team_game_id_fkey"
            columns: ["team_game_id"]
            isOneToOne: false
            referencedRelation: "team_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_games: {
        Row: {
          created_at: string
          group_id: string
          id: string
          team_game_id: string
        }
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          team_game_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          team_game_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_games_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_games_team_game_id_fkey"
            columns: ["team_game_id"]
            isOneToOne: false
            referencedRelation: "team_games"
            referencedColumns: ["id"]
          },
        ]
      }
      group_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          group_id: string
          id: string
          name: string
          share_weight: number
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          group_id: string
          id?: string
          name?: string
          share_weight?: number
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          group_id?: string
          id?: string
          name?: string
          share_weight?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_invites_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_invites_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          color: number
          created_at: string
          dues_cents: number
          group_id: string
          id: string
          prefs_submitted_at: string | null
          share_weight: number
          user_id: string
        }
        Insert: {
          color?: number
          created_at?: string
          dues_cents?: number
          group_id: string
          id?: string
          prefs_submitted_at?: string | null
          share_weight?: number
          user_id: string
        }
        Update: {
          color?: number
          created_at?: string
          dues_cents?: number
          group_id?: string
          id?: string
          prefs_submitted_at?: string | null
          share_weight?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_roles: {
        Row: {
          group_id: string
          id: string
          role: Database["public"]["Enums"]["group_role"]
          user_id: string
        }
        Insert: {
          group_id: string
          id?: string
          role: Database["public"]["Enums"]["group_role"]
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          role?: Database["public"]["Enums"]["group_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_roles_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          assign_method: string
          assign_started_at: string | null
          cost_cents: number
          created_at: string
          created_by: string
          friend_code: string
          id: string
          member_code: string
          name: string
          payment_hours: number
          plan_type: string
          pref_deadline: string | null
          season: string
          split_people_count: number
          team_id: string | null
          tier_hours: number
          transfers_by: string
          updated_at: string
        }
        Insert: {
          assign_method?: string
          assign_started_at?: string | null
          cost_cents?: number
          created_at?: string
          created_by: string
          friend_code: string
          id?: string
          member_code: string
          name: string
          payment_hours?: number
          plan_type?: string
          pref_deadline?: string | null
          season: string
          split_people_count?: number
          team_id?: string | null
          tier_hours?: number
          transfers_by?: string
          updated_at?: string
        }
        Update: {
          assign_method?: string
          assign_started_at?: string | null
          cost_cents?: number
          created_at?: string
          created_by?: string
          friend_code?: string
          id?: string
          member_code?: string
          name?: string
          payment_hours?: number
          plan_type?: string
          pref_deadline?: string | null
          season?: string
          split_people_count?: number
          team_id?: string | null
          tier_hours?: number
          transfers_by?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      handoffs: {
        Row: {
          accepted_at: string | null
          amount_cents: number
          app_used: string | null
          buyer_id: string
          confirmed_at: string | null
          created_at: string
          group_id: string
          id: string
          offer_id: string
          paid_marked_at: string | null
          pay_deadline: string | null
          payment_disputed: boolean
          seller_id: string
          sender_id: string
          status: string
          transferred_at: string | null
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          amount_cents?: number
          app_used?: string | null
          buyer_id: string
          confirmed_at?: string | null
          created_at?: string
          group_id: string
          id?: string
          offer_id: string
          paid_marked_at?: string | null
          pay_deadline?: string | null
          payment_disputed?: boolean
          seller_id: string
          sender_id: string
          status: string
          transferred_at?: string | null
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          amount_cents?: number
          app_used?: string | null
          buyer_id?: string
          confirmed_at?: string | null
          created_at?: string
          group_id?: string
          id?: string
          offer_id?: string
          paid_marked_at?: string | null
          pay_deadline?: string | null
          payment_disputed?: boolean
          seller_id?: string
          sender_id?: string
          status?: string
          transferred_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "handoffs_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoffs_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoffs_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoffs_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoffs_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_entries: {
        Row: {
          amount_cents: number
          app_used: string | null
          created_at: string
          from_user: string | null
          group_id: string
          handoff_id: string | null
          id: string
          note: string
          reason: string
          to_user: string | null
        }
        Insert: {
          amount_cents: number
          app_used?: string | null
          created_at?: string
          from_user?: string | null
          group_id: string
          handoff_id?: string | null
          id?: string
          note?: string
          reason: string
          to_user?: string | null
        }
        Update: {
          amount_cents?: number
          app_used?: string | null
          created_at?: string
          from_user?: string | null
          group_id?: string
          handoff_id?: string | null
          id?: string
          note?: string
          reason?: string
          to_user?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_handoff_id_fkey"
            columns: ["handoff_id"]
            isOneToOne: false
            referencedRelation: "handoffs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_tiers: {
        Row: {
          id: string
          idx: number
          label: string
          offer_id: string
          opened_at: string | null
          user_ids: string[]
        }
        Insert: {
          id?: string
          idx: number
          label: string
          offer_id: string
          opened_at?: string | null
          user_ids?: string[]
        }
        Update: {
          id?: string
          idx?: number
          label?: string
          offer_id?: string
          opened_at?: string | null
          user_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "offer_tiers_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      offers: {
        Row: {
          claim_rule: string
          created_at: string
          current_tier: number
          group_id: string
          holder_id: string
          id: string
          note: string
          price_cents: number
          seats: string[]
          status: string
          team_game_id: string
          tier_deadline: string | null
          updated_at: string
        }
        Insert: {
          claim_rule?: string
          created_at?: string
          current_tier?: number
          group_id: string
          holder_id: string
          id?: string
          note?: string
          price_cents?: number
          seats: string[]
          status?: string
          team_game_id: string
          tier_deadline?: string | null
          updated_at?: string
        }
        Update: {
          claim_rule?: string
          created_at?: string
          current_tier?: number
          group_id?: string
          holder_id?: string
          id?: string
          note?: string
          price_cents?: number
          seats?: string[]
          status?: string
          team_game_id?: string
          tier_deadline?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "offers_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_holder_id_fkey"
            columns: ["holder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_team_game_id_fkey"
            columns: ["team_game_id"]
            isOneToOne: false
            referencedRelation: "team_games"
            referencedColumns: ["id"]
          },
        ]
      }
      packages: {
        Row: {
          extras: string
          group_id: string
          id: string
          row_label: string
          seats: string[]
          section: string
          updated_at: string
        }
        Insert: {
          extras?: string
          group_id: string
          id?: string
          row_label?: string
          seats?: string[]
          section?: string
          updated_at?: string
        }
        Update: {
          extras?: string
          group_id?: string
          id?: string
          row_label?: string
          seats?: string[]
          section?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "packages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: true
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          cashapp: string | null
          created_at: string
          display_name: string
          first_name: string
          id: string
          last_name: string
          paypal: string | null
          transfer_email: string | null
          updated_at: string
          venmo: string | null
          zelle: string | null
        }
        Insert: {
          avatar_url?: string | null
          cashapp?: string | null
          created_at?: string
          display_name?: string
          first_name?: string
          id: string
          last_name?: string
          paypal?: string | null
          transfer_email?: string | null
          updated_at?: string
          venmo?: string | null
          zelle?: string | null
        }
        Update: {
          avatar_url?: string | null
          cashapp?: string | null
          created_at?: string
          display_name?: string
          first_name?: string
          id?: string
          last_name?: string
          paypal?: string | null
          transfer_email?: string | null
          updated_at?: string
          venmo?: string | null
          zelle?: string | null
        }
        Relationships: []
      }
      seat_holdings: {
        Row: {
          group_id: string
          holder_id: string | null
          id: string
          seat: string
          team_game_id: string
          updated_at: string
        }
        Insert: {
          group_id: string
          holder_id?: string | null
          id?: string
          seat: string
          team_game_id: string
          updated_at?: string
        }
        Update: {
          group_id?: string
          holder_id?: string | null
          id?: string
          seat?: string
          team_game_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "seat_holdings_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seat_holdings_holder_id_fkey"
            columns: ["holder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seat_holdings_team_game_id_fkey"
            columns: ["team_game_id"]
            isOneToOne: false
            referencedRelation: "team_games"
            referencedColumns: ["id"]
          },
        ]
      }
      team_games: {
        Row: {
          created_at: string
          external_id: number
          game_type: string
          id: string
          moved_at: string | null
          opponent_logo: string | null
          opponent_name: string
          previous_starts_at: string | null
          starts_at: string
          status: string
          team_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          external_id: number
          game_type?: string
          id?: string
          moved_at?: string | null
          opponent_logo?: string | null
          opponent_name: string
          previous_starts_at?: string | null
          starts_at: string
          status?: string
          team_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          external_id?: number
          game_type?: string
          id?: string
          moved_at?: string | null
          opponent_logo?: string | null
          opponent_name?: string
          previous_starts_at?: string | null
          starts_at?: string
          status?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_games_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          code: string | null
          created_at: string
          external_id: number
          games_synced_at: string | null
          id: string
          league_id: number
          logo: string | null
          name: string
          season: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          external_id: number
          games_synced_at?: string | null
          id?: string
          league_id: number
          logo?: string | null
          name: string
          season: string
        }
        Update: {
          code?: string | null
          created_at?: string
          external_id?: number
          games_synced_at?: string | null
          id?: string
          league_id?: number
          logo?: string | null
          name?: string
          season?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      group_role: "owner" | "admin" | "member" | "friend"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      group_role: ["owner", "admin", "member", "friend"],
    },
  },
} as const
