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
      business_leads: {
        Row: {
          audience: string
          company: string
          created_at: string
          email: string
          id: string
          name: string
          notes: string
          people_count: string
          role: string
          teams_seats: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          company: string
          created_at?: string
          email: string
          id?: string
          name: string
          notes?: string
          people_count: string
          role?: string
          teams_seats: string
          updated_at?: string
        }
        Update: {
          audience?: string
          company?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          notes?: string
          people_count?: string
          role?: string
          teams_seats?: string
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          kind: string
          metadata: NonNullable<Json>
          sender_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          sender_id?: string | null
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          sender_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_settings: {
        Row: {
          conversation_id: string
          created_at: string
          last_read_at: string
          muted: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          last_read_at?: string
          muted?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          last_read_at?: string
          muted?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_settings_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      circle_contacts: {
        Row: {
          created_at: string
          email: string | null
          first_name: string
          group_id: string
          id: string
          last_name: string
          owner_user_id: string
          phone: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          first_name: string
          group_id: string
          id?: string
          last_name: string
          owner_user_id: string
          phone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          first_name?: string
          group_id?: string
          id?: string
          last_name?: string
          owner_user_id?: string
          phone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "circle_contacts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "circle_contacts_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "circle_contacts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      circle_members: {
        Row: {
          circle_id: string
          user_id: string
        }
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      conversation_participants: {
        Row: {
          conversation_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          direct_key: string | null
          friend_user_id: string | null
          group_id: string
          handoff_id: string | null
          id: string
          kind: string
          offer_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          direct_key?: string | null
          friend_user_id?: string | null
          group_id: string
          handoff_id?: string | null
          id?: string
          kind: string
          offer_id?: string | null
        }
        Update: {
          created_at?: string
          direct_key?: string | null
          friend_user_id?: string | null
          group_id?: string
          handoff_id?: string | null
          id?: string
          kind?: string
          offer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_friend_user_id_fkey"
            columns: ["friend_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_handoff_id_fkey"
            columns: ["handoff_id"]
            isOneToOne: false
            referencedRelation: "handoffs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_users: {
        Row: {
          created_at: string
          group_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_users_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_users_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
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
          pick_deadline_at: string | null
          pick_order: string[]
          pick_seconds: number
          picks: NonNullable<Json>
          started_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_idx?: number
          finished_at?: string | null
          game_ids?: string[]
          group_id: string
          id?: string
          pick_deadline_at?: string | null
          pick_order?: string[]
          pick_seconds?: number
          picks?: NonNullable<Json>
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
          pick_deadline_at?: string | null
          pick_order?: string[]
          pick_seconds?: number
          picks?: NonNullable<Json>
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
      game_favorites: {
        Row: {
          created_at: string
          group_id: string
          team_game_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          team_game_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          team_game_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_favorites_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_favorites_team_game_id_fkey"
            columns: ["team_game_id"]
            isOneToOne: false
            referencedRelation: "team_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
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
        ComputedFields: never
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
        ComputedFields: never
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
          dues_cents: number | null
          email: string
          group_id: string
          id: string
          name: string
          share_weight: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          dues_cents?: number | null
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
          dues_cents?: number | null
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
        ComputedFields: never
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
        ComputedFields: never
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
          draft_scheduled_at: string | null
          draft_start_error: string | null
          equal_rebalance: boolean
          friend_code: string | null
          id: string
          is_demo: boolean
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
          view_lat: number | null
          view_lng: number | null
        }
        ComputedFields: never
        Insert: {
          assign_method?: string
          assign_started_at?: string | null
          cost_cents?: number
          created_at?: string
          created_by: string
          draft_scheduled_at?: string | null
          draft_start_error?: string | null
          equal_rebalance?: boolean
          friend_code?: string | null
          id?: string
          is_demo?: boolean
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
          view_lat?: number | null
          view_lng?: number | null
        }
        Update: {
          assign_method?: string
          assign_started_at?: string | null
          cost_cents?: number
          created_at?: string
          created_by?: string
          draft_scheduled_at?: string | null
          draft_start_error?: string | null
          equal_rebalance?: boolean
          friend_code?: string | null
          id?: string
          is_demo?: boolean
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
          view_lat?: number | null
          view_lng?: number | null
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
      guide_template_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          source: string
          team: string | null
          wants_updates: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          source?: string
          team?: string | null
          wants_updates?: boolean
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          source?: string
          team?: string | null
          wants_updates?: boolean
        }
        Relationships: []
      }
      handoffs: {
        Row: {
          accepted_at: string | null
          amount_cents: number
          app_used: string | null
          buyer_id: string | null
          confirmed_at: string | null
          created_at: string
          friend_contact_id: string | null
          friend_name: string | null
          friend_user_id: string | null
          given_to_friend: boolean
          group_id: string
          id: string
          offer_id: string
          paid_marked_at: string | null
          pay_deadline: string | null
          payment_disputed: boolean
          payment_reminded_at: string | null
          seller_id: string
          sender_id: string
          status: string
          transferred_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          amount_cents?: number
          app_used?: string | null
          buyer_id?: string | null
          confirmed_at?: string | null
          created_at?: string
          friend_contact_id?: string | null
          friend_name?: string | null
          friend_user_id?: string | null
          given_to_friend?: boolean
          group_id: string
          id?: string
          offer_id: string
          paid_marked_at?: string | null
          pay_deadline?: string | null
          payment_disputed?: boolean
          payment_reminded_at?: string | null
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
          buyer_id?: string | null
          confirmed_at?: string | null
          created_at?: string
          friend_contact_id?: string | null
          friend_name?: string | null
          friend_user_id?: string | null
          given_to_friend?: boolean
          group_id?: string
          id?: string
          offer_id?: string
          paid_marked_at?: string | null
          pay_deadline?: string | null
          payment_disputed?: boolean
          payment_reminded_at?: string | null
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
            foreignKeyName: "handoffs_friend_contact_id_fkey"
            columns: ["friend_contact_id"]
            isOneToOne: false
            referencedRelation: "circle_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoffs_friend_user_id_fkey"
            columns: ["friend_user_id"]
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
        ComputedFields: never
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
      message_reports: {
        Row: {
          created_at: string
          details: string
          id: string
          message_id: string
          reason: string
          reporter_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          id?: string
          message_id: string
          reason: string
          reporter_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          message_id?: string
          reason?: string
          reporter_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reports_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          event_key: string | null
          group_id: string | null
          id: string
          kind: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          event_key?: string | null
          group_id?: string | null
          id?: string
          kind: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          event_key?: string | null
          group_id?: string | null
          id?: string
          kind?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_contact_invites: {
        Row: {
          claimed_at: string | null
          contact_id: string | null
          created_at: string
          friend_user_id: string | null
          id: string
          offer_id: string
          passed_at: string | null
          sent_via: string[]
          token: string
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          contact_id?: string | null
          created_at?: string
          friend_user_id?: string | null
          id?: string
          offer_id: string
          passed_at?: string | null
          sent_via?: string[]
          token: string
          viewed_at?: string | null
        }
        Update: {
          claimed_at?: string | null
          contact_id?: string | null
          created_at?: string
          friend_user_id?: string | null
          id?: string
          offer_id?: string
          passed_at?: string | null
          sent_via?: string[]
          token?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "offer_contact_invites_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "circle_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_contact_invites_friend_user_id_fkey"
            columns: ["friend_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_contact_invites_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
          avatar_path: string | null
          avatar_url: string | null
          cashapp: string | null
          created_at: string
          display_name: string
          first_name: string
          id: string
          last_group_id: string | null
          last_name: string
          notify_group: boolean
          notify_offers: boolean
          notify_trades: boolean
          paypal: string | null
          transfer_email: string | null
          updated_at: string
          venmo: string | null
          zelle: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          avatar_url?: string | null
          cashapp?: string | null
          created_at?: string
          display_name?: string
          first_name?: string
          id: string
          last_group_id?: string | null
          last_name?: string
          notify_group?: boolean
          notify_offers?: boolean
          notify_trades?: boolean
          paypal?: string | null
          transfer_email?: string | null
          updated_at?: string
          venmo?: string | null
          zelle?: string | null
        }
        Update: {
          avatar_path?: string | null
          avatar_url?: string | null
          cashapp?: string | null
          created_at?: string
          display_name?: string
          first_name?: string
          id?: string
          last_group_id?: string | null
          last_name?: string
          notify_group?: boolean
          notify_offers?: boolean
          notify_trades?: boolean
          paypal?: string | null
          transfer_email?: string | null
          updated_at?: string
          venmo?: string | null
          zelle?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_last_group_id_fkey"
            columns: ["last_group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
      stadium_photos: {
        Row: {
          candidate: Json | null
          created_at: string
          credit: string
          history: NonNullable<Json>
          last_checked_at: string | null
          last_error: string | null
          license: string
          license_url: string
          original_url: string
          pinned: boolean
          quality_score: number
          source: string
          storage_path: string | null
          team_name: string
          updated_at: string
          venue: string
          view_type: string
        }
        ComputedFields: never
        Insert: {
          candidate?: Json | null
          created_at?: string
          credit?: string
          history?: NonNullable<Json>
          last_checked_at?: string | null
          last_error?: string | null
          license?: string
          license_url?: string
          original_url?: string
          pinned?: boolean
          quality_score?: number
          source?: string
          storage_path?: string | null
          team_name: string
          updated_at?: string
          venue?: string
          view_type: string
        }
        Update: {
          candidate?: Json | null
          created_at?: string
          credit?: string
          history?: NonNullable<Json>
          last_checked_at?: string | null
          last_error?: string | null
          license?: string
          license_url?: string
          original_url?: string
          pinned?: boolean
          quality_score?: number
          source?: string
          storage_path?: string | null
          team_name?: string
          updated_at?: string
          venue?: string
          view_type?: string
        }
        Relationships: []
      }
      team_color_settings: {
        Row: {
          code: string
          created_at: string
          customized: boolean
          league_id: number
          pill_background_color: string | null
          pill_border_color: string | null
          pill_text_color: string | null
          primary_color: string
          secondary_color: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          customized?: boolean
          league_id: number
          pill_background_color?: string | null
          pill_border_color?: string | null
          pill_text_color?: string | null
          primary_color: string
          secondary_color: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          customized?: boolean
          league_id?: number
          pill_background_color?: string | null
          pill_border_color?: string | null
          pill_text_color?: string | null
          primary_color?: string
          secondary_color?: string
          updated_at?: string
        }
        Relationships: []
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
        ComputedFields: never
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
          pill_background_color: string | null
          pill_border_color: string | null
          pill_text_color: string | null
          primary_color: string | null
          season: string
          secondary_color: string | null
          venue_lat: number | null
          venue_lng: number | null
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          external_id: number
          games_synced_at?: string | null
          id?: string
          league_id: number
          logo?: string | null
          name: string
          pill_background_color?: string | null
          pill_border_color?: string | null
          pill_text_color?: string | null
          primary_color?: string | null
          season: string
          secondary_color?: string | null
          venue_lat?: number | null
          venue_lng?: number | null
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
          pill_background_color?: string | null
          pill_border_color?: string | null
          pill_text_color?: string | null
          primary_color?: string | null
          season?: string
          secondary_color?: string | null
          venue_lat?: number | null
          venue_lng?: number | null
        }
        Relationships: []
      }
      trade_items: {
        Row: {
          created_at: string
          holder_id: string
          id: string
          seats: string[]
          team_game_id: string
          trade_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          holder_id: string
          id?: string
          seats: string[]
          team_game_id: string
          trade_id: string
        }
        Update: {
          created_at?: string
          holder_id?: string
          id?: string
          seats?: string[]
          team_game_id?: string
          trade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_items_holder_id_fkey"
            columns: ["holder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_items_team_game_id_fkey"
            columns: ["team_game_id"]
            isOneToOne: false
            referencedRelation: "team_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_items_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_posts: {
        Row: {
          created_at: string
          group_id: string
          id: string
          looking_for: Json | null
          note: string
          nudged_at: string | null
          status: string
          team_game_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          looking_for?: Json | null
          note?: string
          nudged_at?: string | null
          status?: string
          team_game_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          looking_for?: Json | null
          note?: string
          nudged_at?: string | null
          status?: string
          team_game_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_posts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_posts_team_game_id_fkey"
            columns: ["team_game_id"]
            isOneToOne: false
            referencedRelation: "team_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_reservations: {
        Row: {
          created_at: string
          group_id: string
          holder_id: string
          id: string
          seat: string
          team_game_id: string
          trade_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          holder_id: string
          id?: string
          seat: string
          team_game_id: string
          trade_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          group_id?: string
          holder_id?: string
          id?: string
          seat?: string
          team_game_id?: string
          trade_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_reservations_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_reservations_holder_id_fkey"
            columns: ["holder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_reservations_team_game_id_fkey"
            columns: ["team_game_id"]
            isOneToOne: false
            referencedRelation: "team_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_reservations_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["id"]
          },
        ]
      }
      trades: {
        Row: {
          accepted_at: string | null
          cash_cents: number
          cash_from: string | null
          cash_received_at: string | null
          cash_sent_at: string | null
          completed_at: string | null
          counter_of: string | null
          created_at: string
          group_id: string
          id: string
          note: string
          proposer_id: string
          proposer_received_at: string | null
          recipient_id: string
          recipient_received_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          cash_cents?: number
          cash_from?: string | null
          cash_received_at?: string | null
          cash_sent_at?: string | null
          completed_at?: string | null
          counter_of?: string | null
          created_at?: string
          group_id: string
          id?: string
          note?: string
          proposer_id: string
          proposer_received_at?: string | null
          recipient_id: string
          recipient_received_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          cash_cents?: number
          cash_from?: string | null
          cash_received_at?: string | null
          cash_sent_at?: string | null
          completed_at?: string | null
          counter_of?: string | null
          created_at?: string
          group_id?: string
          id?: string
          note?: string
          proposer_id?: string
          proposer_received_at?: string | null
          recipient_id?: string
          recipient_received_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trades_cash_from_fkey"
            columns: ["cash_from"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trades_counter_of_fkey"
            columns: ["counter_of"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trades_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trades_proposer_id_fkey"
            columns: ["proposer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trades_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      waitlist: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          custom_league: string | null
          custom_team: string | null
          email: string
          first_name: string
          group_size: number
          id: string
          last_name: string
          source: string | null
          status: string
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          custom_league?: string | null
          custom_team?: string | null
          email: string
          first_name: string
          group_size: number
          id?: string
          last_name: string
          source?: string | null
          status?: string
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          custom_league?: string | null
          custom_team?: string | null
          email?: string
          first_name?: string
          group_size?: number
          id?: string
          last_name?: string
          source?: string | null
          status?: string
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_trade: {
        Args: { p_trade_id: string; p_user_id: string }
        Returns: undefined
      }
      circle_event: {
        Args: {
          p_body: string
          p_group: string
          p_key: string
          p_kind: string
          p_link: string
          p_title: string
          p_user: string
        }
        Returns: undefined
      }
      circle_handoff_step_for: {
        Args: {
          p_action: string
          p_app?: string
          p_handoff_id: string
          p_user: string
        }
        Returns: Json
      }
      circle_send_message_for: {
        Args: {
          p_body: string
          p_friend: string
          p_offer_id: string
          p_user: string
        }
        Returns: Json
      }
      confirm_trade: {
        Args: { p_action: string; p_trade_id: string; p_user_id: string }
        Returns: string
      }
      contact_invite_respond: {
        Args: { p_answer: string; p_invite_id: string }
        Returns: Json
      }
      demo_member_allowed: {
        Args: { p_group: string; p_user: string }
        Returns: boolean
      }
      draft_manual_pick: {
        Args: { p_draft: string; p_game: string; p_idx: number }
        Returns: boolean
      }
      draft_reminder_stage: {
        Args: { p_now: string; p_start: string }
        Returns: string
      }
      ensure_friend_conversation: {
        Args: { p_friend: string; p_offer: string }
        Returns: string
      }
      friend_claim: { Args: { p_offer_id: string }; Returns: Json }
      friend_confirm_received: { Args: { p_handoff_id: string }; Returns: Json }
      friend_confirm_received_for: {
        Args: { p_handoff_id: string; p_user: string }
        Returns: Json
      }
      friend_home: { Args: Record<PropertyKey, never>; Returns: Json }
      friend_home_for: { Args: { p_user: string }; Returns: Json }
      friend_is_linked: { Args: Record<PropertyKey, never>; Returns: boolean }
      friend_is_linked_for: { Args: { p_user: string }; Returns: boolean }
      friend_link_contacts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      friend_link_contacts_for: { Args: { p_user: string }; Returns: number }
      friend_mark_paid: {
        Args: { p_app: string; p_handoff_id: string }
        Returns: Json
      }
      friend_mark_paid_for: {
        Args: { p_app: string; p_handoff_id: string; p_user: string }
        Returns: Json
      }
      friend_mark_read: { Args: { p_ids: string[] }; Returns: number }
      friend_mark_read_for: {
        Args: { p_ids: string[]; p_user: string }
        Returns: number
      }
      friend_notifications: { Args: { p_before?: string }; Returns: Json }
      friend_notifications_for: {
        Args: { p_before?: string; p_user: string }
        Returns: Json
      }
      friend_offer: { Args: { p_offer_id: string }; Returns: Json }
      friend_offer_for: {
        Args: { p_offer_id: string; p_user: string }
        Returns: Json
      }
      friend_offer_items: {
        Args: { p_user: string }
        Returns: {
          item: Json
          list: string
          offer_id: string
          starts_at: string
        }[]
      }
      friend_pass: { Args: { p_offer_id: string }; Returns: Json }
      friend_respond: {
        Args: { p_answer: string; p_offer_id: string }
        Returns: Json
      }
      friend_respond_for: {
        Args: { p_answer: string; p_offer_id: string; p_user: string }
        Returns: Json
      }
      friend_send_message: {
        Args: { p_body: string; p_offer_id: string }
        Returns: Json
      }
      friend_send_message_for: {
        Args: { p_body: string; p_offer_id: string; p_user: string }
        Returns: Json
      }
      friend_set_thread_muted: {
        Args: { p_muted: boolean; p_offer_id: string }
        Returns: Json
      }
      friend_thread: {
        Args: { p_before?: string; p_offer_id: string }
        Returns: Json
      }
      friend_thread_for: {
        Args: { p_before?: string; p_offer_id: string; p_user: string }
        Returns: Json
      }
      friend_threads: { Args: Record<PropertyKey, never>; Returns: Json }
      friend_threads_for: { Args: { p_user: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      holder_award_friend: {
        Args: { p_contact_id: string; p_offer_id: string }
        Returns: Json
      }
      holder_award_friend_for: {
        Args: { p_contact_id: string; p_offer_id: string; p_user: string }
        Returns: Json
      }
      holder_friend_claimants: { Args: { p_offer_id: string }; Returns: Json }
      holder_friend_claimants_for: {
        Args: { p_offer_id: string; p_user: string }
        Returns: Json
      }
      holder_friend_history: { Args: Record<PropertyKey, never>; Returns: Json }
      holder_friend_history_for: { Args: { p_user: string }; Returns: Json }
      holder_friend_step: {
        Args: { p_action: string; p_app?: string; p_handoff_id: string }
        Returns: Json
      }
      holder_friend_step_for: {
        Args: {
          p_action: string
          p_app?: string
          p_handoff_id: string
          p_user: string
        }
        Returns: Json
      }
      holder_friend_thread: {
        Args: {
          p_before?: string
          p_friend_user_id: string
          p_offer_id: string
        }
        Returns: Json
      }
      holder_friend_thread_for: {
        Args: {
          p_before?: string
          p_friend_user_id: string
          p_offer_id: string
          p_user: string
        }
        Returns: Json
      }
      holder_send_friend_message: {
        Args: { p_body: string; p_friend_user_id: string; p_offer_id: string }
        Returns: Json
      }
      holder_send_friend_message_for: {
        Args: {
          p_body: string
          p_friend_user_id: string
          p_offer_id: string
          p_user: string
        }
        Returns: Json
      }
      normalize_contact_phone: { Args: { p: string }; Returns: string }
      request_guide_template: {
        Args: {
          p_email: string
          p_source: string
          p_team: string
          p_wants_updates: boolean
        }
        Returns: string
      }
      resize_group: {
        Args: { p_group_id: string; p_people: number; p_rebalance: boolean }
        Returns: undefined
      }
      retire_friend_roles: { Args: Record<PropertyKey, never>; Returns: number }
      send_due_draft_reminders: { Args: { p_now?: string }; Returns: undefined }
      send_trade_post_nudges: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      signup_allowed: { Args: { _email: string }; Returns: boolean }
      signup_gate: {
        Args: { p_claim_token: string; p_email: string; p_phone: string }
        Returns: boolean
      }
      tick_circle_friend_events: {
        Args: { p_now?: string }
        Returns: undefined
      }
      tick_draft_clocks: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      tick_scheduled_drafts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin"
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
      app_role: ["admin"],
      group_role: ["owner", "admin", "member", "friend"],
    },
  },
} as const
