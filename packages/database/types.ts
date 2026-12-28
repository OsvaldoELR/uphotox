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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      assistant_runs: {
        Row: {
          cached_tokens: number
          cost: number
          created_at: string
          id: number
          input_tokens: number
          model: string
          output_tokens: number
          studio_id: number
          succeeded: boolean
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cached_tokens?: number
          cost?: number
          created_at?: string
          id?: never
          input_tokens?: number
          model: string
          output_tokens?: number
          studio_id: number
          succeeded?: boolean
          user_id?: string | null
        }
        Update: {
          cached_tokens?: number
          cost?: number
          created_at?: string
          id?: never
          input_tokens?: number
          model?: string
          output_tokens?: number
          studio_id?: number
          succeeded?: boolean
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assistant_runs_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      board_stages: {
        Row: {
          board_id: number
          client_message: string | null
          created_at: string
          gallery_role: string | null
          id: number
          name: string
          notify_client: boolean
          position: number
          studio_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          board_id: number
          client_message?: string | null
          created_at?: string
          gallery_role?: string | null
          id?: never
          name: string
          notify_client?: boolean
          position: number
          studio_id: number
          updated_at?: string
        }
        Update: {
          board_id?: number
          client_message?: string | null
          created_at?: string
          gallery_role?: string | null
          id?: never
          name?: string
          notify_client?: boolean
          position?: number
          studio_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_stages_board_id_studio_id_fkey"
            columns: ["board_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id", "studio_id"]
          },
        ]
      }
      boards: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: number
          name: string
          studio_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: never
          name: string
          studio_id: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: never
          name?: string
          studio_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "boards_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boards_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      book_formats: {
        Row: {
          back_cover: boolean
          created_at: string
          id: number
          size_long: number
          size_short: number
          studio_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          back_cover?: boolean
          created_at?: string
          id?: never
          size_long: number
          size_short: number
          studio_id: number
          updated_at?: string
        }
        Update: {
          back_cover?: boolean
          created_at?: string
          id?: never
          size_long?: number
          size_short?: number
          studio_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_formats_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_forms: {
        Row: {
          board_id: number | null
          cover_path: string | null
          created_at: string
          deposit_enabled: boolean
          deposit_hold_hours: number
          deposit_policy: string | null
          deposit_reminder: boolean
          email_required: boolean
          enabled: boolean
          id: number
          intro: string | null
          last_received_at: string | null
          schedule_mode: string
          slug: string
          stage_id: number | null
          studio_id: number
          thanks: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          board_id?: number | null
          cover_path?: string | null
          created_at?: string
          deposit_enabled?: boolean
          deposit_hold_hours?: number
          deposit_policy?: string | null
          deposit_reminder?: boolean
          email_required?: boolean
          enabled?: boolean
          id?: never
          intro?: string | null
          last_received_at?: string | null
          schedule_mode?: string
          slug: string
          stage_id?: number | null
          studio_id: number
          thanks?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          board_id?: number | null
          cover_path?: string | null
          created_at?: string
          deposit_enabled?: boolean
          deposit_hold_hours?: number
          deposit_policy?: string | null
          deposit_reminder?: boolean
          email_required?: boolean
          enabled?: boolean
          id?: never
          intro?: string | null
          last_received_at?: string | null
          schedule_mode?: string
          slug?: string
          stage_id?: number | null
          studio_id?: number
          thanks?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_forms_board_id_studio_id_fkey"
            columns: ["board_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "booking_forms_stage_id_board_id_fkey"
            columns: ["stage_id", "board_id"]
            isOneToOne: false
            referencedRelation: "board_stages"
            referencedColumns: ["id", "board_id"]
          },
          {
            foreignKeyName: "booking_forms_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: true
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_questions: {
        Row: {
          created_at: string
          fills: string | null
          form_id: number
          help: string | null
          id: number
          kind: string
          label: string
          options: string[] | null
          package_ids: number[] | null
          position: number
          required: boolean
          role: string | null
          session_type_id: number | null
          studio_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fills?: string | null
          form_id: number
          help?: string | null
          id?: never
          kind: string
          label: string
          options?: string[] | null
          package_ids?: number[] | null
          position?: number
          required?: boolean
          role?: string | null
          session_type_id?: number | null
          studio_id: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          fills?: string | null
          form_id?: number
          help?: string | null
          id?: never
          kind?: string
          label?: string
          options?: string[] | null
          package_ids?: number[] | null
          position?: number
          required?: boolean
          role?: string | null
          session_type_id?: number | null
          studio_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_questions_form_fkey"
            columns: ["form_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "booking_forms"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "booking_questions_session_type_fkey"
            columns: ["session_type_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "session_types"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "booking_questions_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_submissions: {
        Row: {
          answers: NonNullable<Json>
          card_id: number
          created_at: string
          form_id: number | null
          id: number
          studio_id: number
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          card_id: number
          created_at?: string
          form_id?: number | null
          id?: never
          studio_id: number
        }
        Update: {
          answers?: NonNullable<Json>
          card_id?: number
          created_at?: string
          form_id?: number | null
          id?: never
          studio_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_submissions_card_fkey"
            columns: ["card_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "booking_submissions_form_fkey"
            columns: ["form_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "booking_forms"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "booking_submissions_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          all_day: boolean
          created_at: string
          created_by: string | null
          ends_at: string
          id: number
          import_uid: string | null
          kind: string
          member_id: string | null
          notes: string | null
          starts_at: string
          studio_id: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: never
          import_uid?: string | null
          kind: string
          member_id?: string | null
          notes?: string | null
          starts_at: string
          studio_id: number
          title: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          created_at?: string
          created_by?: string | null
          ends_at?: string
          id?: never
          import_uid?: string | null
          kind?: string
          member_id?: string | null
          notes?: string | null
          starts_at?: string
          studio_id?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_member_id_studio_id_fkey"
            columns: ["member_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "studio_members"
            referencedColumns: ["user_id", "studio_id"]
          },
          {
            foreignKeyName: "calendar_events_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_feeds: {
        Row: {
          created_at: string
          scope: string
          studio_id: number
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          scope?: string
          studio_id: number
          token?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          scope?: string
          studio_id?: number
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_feeds_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_feeds_user_id_studio_id_fkey"
            columns: ["user_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "studio_members"
            referencedColumns: ["user_id", "studio_id"]
          },
        ]
      }
      card_events: {
        Row: {
          actor_id: string | null
          card_id: number
          created_at: string
          detail: string | null
          from_stage_id: number | null
          id: number
          kind: string
          studio_id: number
          to_stage_id: number | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          card_id: number
          created_at?: string
          detail?: string | null
          from_stage_id?: number | null
          id?: never
          kind: string
          studio_id: number
          to_stage_id?: number | null
        }
        Update: {
          actor_id?: string | null
          card_id?: number
          created_at?: string
          detail?: string | null
          from_stage_id?: number | null
          id?: never
          kind?: string
          studio_id?: number
          to_stage_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "card_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_events_card_id_studio_id_fkey"
            columns: ["card_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "card_events_from_stage_id_fkey"
            columns: ["from_stage_id"]
            isOneToOne: false
            referencedRelation: "board_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_events_to_stage_id_fkey"
            columns: ["to_stage_id"]
            isOneToOne: false
            referencedRelation: "board_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      card_extras: {
        Row: {
          card_id: number
          created_at: string
          extra_id: number
          studio_id: number
        }
        ComputedFields: never
        Insert: {
          card_id: number
          created_at?: string
          extra_id: number
          studio_id: number
        }
        Update: {
          card_id?: number
          created_at?: string
          extra_id?: number
          studio_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "card_extras_card_fkey"
            columns: ["card_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "card_extras_extra_fkey"
            columns: ["extra_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "extras"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "card_extras_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      cards: {
        Row: {
          assigned_to: string | null
          board_id: number
          client_id: number | null
          cover_path: string | null
          created_at: string
          created_by: string | null
          external_id: string | null
          gallery_url: string | null
          hold_until: string | null
          id: number
          notes: string | null
          package_id: number | null
          position: number
          session_at: string | null
          session_pending: boolean
          session_type_id: number | null
          source: string
          stage_entered_at: string
          stage_id: number
          studio_id: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          board_id: number
          client_id?: number | null
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          external_id?: string | null
          gallery_url?: string | null
          hold_until?: string | null
          id?: never
          notes?: string | null
          package_id?: number | null
          position: number
          session_at?: string | null
          session_pending?: boolean
          session_type_id?: number | null
          source?: string
          stage_entered_at?: string
          stage_id: number
          studio_id: number
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          board_id?: number
          client_id?: number | null
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          external_id?: string | null
          gallery_url?: string | null
          hold_until?: string | null
          id?: never
          notes?: string | null
          package_id?: number | null
          position?: number
          session_at?: string | null
          session_pending?: boolean
          session_type_id?: number | null
          source?: string
          stage_entered_at?: string
          stage_id?: number
          studio_id?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cards_assigned_to_studio_id_fkey"
            columns: ["assigned_to", "studio_id"]
            isOneToOne: false
            referencedRelation: "studio_members"
            referencedColumns: ["user_id", "studio_id"]
          },
          {
            foreignKeyName: "cards_board_id_studio_id_fkey"
            columns: ["board_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "cards_client_id_studio_id_fkey"
            columns: ["client_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "cards_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_package_fkey"
            columns: ["package_id", "session_type_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id", "session_type_id", "studio_id"]
          },
          {
            foreignKeyName: "cards_session_type_fkey"
            columns: ["session_type_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "session_types"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "cards_stage_id_board_id_fkey"
            columns: ["stage_id", "board_id"]
            isOneToOne: false
            referencedRelation: "board_stages"
            referencedColumns: ["id", "board_id"]
          },
          {
            foreignKeyName: "cards_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_ai_runs: {
        Row: {
          created_at: string
          id: number
          images: number
          input_tokens: number
          model: string
          output_tokens: number
          studio_id: number
          succeeded: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          images?: number
          input_tokens?: number
          model: string
          output_tokens?: number
          studio_id: number
          succeeded: boolean
        }
        Update: {
          created_at?: string
          id?: never
          images?: number
          input_tokens?: number
          model?: string
          output_tokens?: number
          studio_id?: number
          succeeded?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "catalog_ai_runs_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      client_activities: {
        Row: {
          author_id: string | null
          body: string
          client_id: number
          created_at: string
          id: number
          kind: string
          occurred_at: string
          studio_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          client_id: number
          created_at?: string
          id?: never
          kind?: string
          occurred_at?: string
          studio_id: number
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          client_id?: number
          created_at?: string
          id?: never
          kind?: string
          occurred_at?: string
          studio_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_activities_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_activities_client_id_studio_id_fkey"
            columns: ["client_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "client_activities_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      client_people: {
        Row: {
          birth_date: string | null
          client_id: number
          created_at: string
          id: number
          name: string
          relation: string
          studio_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          birth_date?: string | null
          client_id: number
          created_at?: string
          id?: never
          name: string
          relation?: string
          studio_id: number
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          client_id?: number
          created_at?: string
          id?: never
          name?: string
          relation?: string
          studio_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_people_client_id_studio_id_fkey"
            columns: ["client_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "client_people_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      client_tags: {
        Row: {
          client_id: number
          created_at: string
          id: number
          name: string
          studio_id: number
        }
        ComputedFields: never
        Insert: {
          client_id: number
          created_at?: string
          id?: never
          name: string
          studio_id: number
        }
        Update: {
          client_id?: number
          created_at?: string
          id?: never
          name?: string
          studio_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "client_tags_client_id_studio_id_fkey"
            columns: ["client_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "client_tags_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          created_at: string
          created_by: string | null
          email: string | null
          email_token: string
          full_name: string
          id: number
          notes: string | null
          phone: string | null
          studio_id: number
          unsubscribed_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          email_token?: string
          full_name: string
          id?: never
          notes?: string | null
          phone?: string | null
          studio_id: number
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          email_token?: string
          full_name?: string
          id?: never
          notes?: string | null
          phone?: string | null
          studio_id?: number
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      deliveries: {
        Row: {
          card_id: number
          cover_photo_id: number | null
          cover_x: number | null
          cover_y: number | null
          created_at: string
          created_by: string | null
          downloaded_at: string | null
          expires_at: string | null
          first_viewed_at: string | null
          id: number
          purged_at: string | null
          reminded_at: string | null
          sent_at: string | null
          status: string
          studio_id: number
          theme: string | null
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_id: number
          cover_photo_id?: number | null
          cover_x?: number | null
          cover_y?: number | null
          created_at?: string
          created_by?: string | null
          downloaded_at?: string | null
          expires_at?: string | null
          first_viewed_at?: string | null
          id?: never
          purged_at?: string | null
          reminded_at?: string | null
          sent_at?: string | null
          status?: string
          studio_id: number
          theme?: string | null
          token: string
          updated_at?: string
        }
        Update: {
          card_id?: number
          cover_photo_id?: number | null
          cover_x?: number | null
          cover_y?: number | null
          created_at?: string
          created_by?: string | null
          downloaded_at?: string | null
          expires_at?: string | null
          first_viewed_at?: string | null
          id?: never
          purged_at?: string | null
          reminded_at?: string | null
          sent_at?: string | null
          status?: string
          studio_id?: number
          theme?: string | null
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_card_id_studio_id_fkey"
            columns: ["card_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "deliveries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_photos: {
        Row: {
          bytes: number
          crc32: number
          created_at: string
          delivery_id: number
          file_name: string
          height: number
          id: number
          preview_bytes: number
          studio_id: number
          thumbnail_bytes: number
          uploaded_at: string | null
          width: number
        }
        ComputedFields: never
        Insert: {
          bytes: number
          crc32: number
          created_at?: string
          delivery_id: number
          file_name: string
          height: number
          id?: never
          preview_bytes: number
          studio_id: number
          thumbnail_bytes: number
          uploaded_at?: string | null
          width: number
        }
        Update: {
          bytes?: number
          crc32?: number
          created_at?: string
          delivery_id?: number
          file_name?: string
          height?: number
          id?: never
          preview_bytes?: number
          studio_id?: number
          thumbnail_bytes?: number
          uploaded_at?: string | null
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "delivery_photos_delivery_id_studio_id_fkey"
            columns: ["delivery_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id", "studio_id"]
          },
        ]
      }
      edit_photos: {
        Row: {
          bytes: number
          created_at: string
          created_by: string | null
          downloaded_at: string | null
          error: string | null
          file_name: string
          finished_at: string | null
          gallery_id: number
          gallery_photo_id: number
          id: number
          level: number
          mode: string
          model: string | null
          needs_review: boolean
          note: string | null
          queued_at: string | null
          review_comment: string | null
          review_status: string
          reviewed_at: string | null
          runs: number
          score: number | null
          status: string
          studio_id: number
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          bytes: number
          created_at?: string
          created_by?: string | null
          downloaded_at?: string | null
          error?: string | null
          file_name: string
          finished_at?: string | null
          gallery_id: number
          gallery_photo_id: number
          id?: never
          level?: number
          mode?: string
          model?: string | null
          needs_review?: boolean
          note?: string | null
          queued_at?: string | null
          review_comment?: string | null
          review_status?: string
          reviewed_at?: string | null
          runs?: number
          score?: number | null
          status?: string
          studio_id: number
          winner?: string | null
        }
        Update: {
          bytes?: number
          created_at?: string
          created_by?: string | null
          downloaded_at?: string | null
          error?: string | null
          file_name?: string
          finished_at?: string | null
          gallery_id?: number
          gallery_photo_id?: number
          id?: never
          level?: number
          mode?: string
          model?: string | null
          needs_review?: boolean
          note?: string | null
          queued_at?: string | null
          review_comment?: string | null
          review_status?: string
          reviewed_at?: string | null
          runs?: number
          score?: number | null
          status?: string
          studio_id?: number
          winner?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "edit_photos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edit_photos_gallery_id_studio_id_fkey"
            columns: ["gallery_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "galleries"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "edit_photos_gallery_photo_id_gallery_id_studio_id_fkey"
            columns: ["gallery_photo_id", "gallery_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "gallery_photos"
            referencedColumns: ["id", "gallery_id", "studio_id"]
          },
          {
            foreignKeyName: "edit_photos_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      edit_usage: {
        Row: {
          cost: number
          created_at: string
          edit_photo_id: number | null
          gallery_id: number | null
          id: number
          run: number
          studio_id: number
          succeeded: boolean
        }
        ComputedFields: never
        Insert: {
          cost: number
          created_at?: string
          edit_photo_id?: number | null
          gallery_id?: number | null
          id?: never
          run: number
          studio_id: number
          succeeded: boolean
        }
        Update: {
          cost?: number
          created_at?: string
          edit_photo_id?: number | null
          gallery_id?: number | null
          id?: never
          run?: number
          studio_id?: number
          succeeded?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "edit_usage_edit_photo_id_studio_id_fkey"
            columns: ["edit_photo_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "edit_photos"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "edit_usage_gallery_id_studio_id_fkey"
            columns: ["gallery_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "galleries"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "edit_usage_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      email_campaign_sends: {
        Row: {
          campaign_id: number
          client_id: number | null
          created_at: string
          email: string
          error: string | null
          id: number
          occurrence: string
          resend_id: string | null
          sent_at: string | null
          status: string
          studio_id: number
          subject: string | null
          vars: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          campaign_id: number
          client_id?: number | null
          created_at?: string
          email: string
          error?: string | null
          id?: never
          occurrence?: string
          resend_id?: string | null
          sent_at?: string | null
          status?: string
          studio_id: number
          subject?: string | null
          vars?: NonNullable<Json>
        }
        Update: {
          campaign_id?: number
          client_id?: number | null
          created_at?: string
          email?: string
          error?: string | null
          id?: never
          occurrence?: string
          resend_id?: string | null
          sent_at?: string | null
          status?: string
          studio_id?: number
          subject?: string | null
          vars?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "email_campaign_sends_campaign_id_studio_id_fkey"
            columns: ["campaign_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "email_campaigns"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "email_campaign_sends_client_id_studio_id_fkey"
            columns: ["client_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "email_campaign_sends_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      email_campaigns: {
        Row: {
          audience: NonNullable<Json>
          body: string | null
          button_label: string | null
          button_url: string | null
          created_at: string
          created_by: string | null
          enabled: boolean
          heading: string | null
          id: number
          kind: string
          name: string
          send_email: boolean
          sent_at: string | null
          status: string
          studio_id: number
          subject: string | null
          task_assignee: string | null
          task_title: string | null
          trigger: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: NonNullable<Json>
          body?: string | null
          button_label?: string | null
          button_url?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          heading?: string | null
          id?: never
          kind: string
          name: string
          send_email?: boolean
          sent_at?: string | null
          status?: string
          studio_id: number
          subject?: string | null
          task_assignee?: string | null
          task_title?: string | null
          trigger?: Json | null
          updated_at?: string
        }
        Update: {
          audience?: NonNullable<Json>
          body?: string | null
          button_label?: string | null
          button_url?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          heading?: string | null
          id?: never
          kind?: string
          name?: string
          send_email?: boolean
          sent_at?: string | null
          status?: string
          studio_id?: number
          subject?: string | null
          task_assignee?: string | null
          task_title?: string | null
          trigger?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_campaigns_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_campaigns_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_campaigns_task_assignee_fkey"
            columns: ["task_assignee", "studio_id"]
            isOneToOne: false
            referencedRelation: "studio_members"
            referencedColumns: ["user_id", "studio_id"]
          },
        ]
      }
      extras: {
        Row: {
          archived_at: string | null
          created_at: string
          id: number
          name: string
          position: number
          price: number
          session_type_id: number | null
          studio_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: never
          name: string
          position?: number
          price: number
          session_type_id?: number | null
          studio_id: number
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: never
          name?: string
          position?: number
          price?: number
          session_type_id?: number | null
          studio_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "extras_session_type_fkey"
            columns: ["session_type_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "session_types"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "extras_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      galleries: {
        Row: {
          card_id: number
          client_note: string | null
          created_at: string
          created_by: string | null
          expires_at: string | null
          extra_price: number
          full_gallery_delivered_at: string | null
          full_gallery_requested_at: string | null
          id: number
          included_count: number | null
          purged_at: string | null
          sent_at: string | null
          status: string
          studio_id: number
          submitted_at: string | null
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_id: number
          client_note?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          extra_price: number
          full_gallery_delivered_at?: string | null
          full_gallery_requested_at?: string | null
          id?: never
          included_count?: number | null
          purged_at?: string | null
          sent_at?: string | null
          status?: string
          studio_id: number
          submitted_at?: string | null
          token: string
          updated_at?: string
        }
        Update: {
          card_id?: number
          client_note?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          extra_price?: number
          full_gallery_delivered_at?: string | null
          full_gallery_requested_at?: string | null
          id?: never
          included_count?: number | null
          purged_at?: string | null
          sent_at?: string | null
          status?: string
          studio_id?: number
          submitted_at?: string | null
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "galleries_card_id_studio_id_fkey"
            columns: ["card_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "galleries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "galleries_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_photos: {
        Row: {
          bytes: number
          created_at: string
          file_name: string
          gallery_id: number
          height: number | null
          id: number
          picked_at: string | null
          studio_id: number
          uploaded_at: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          bytes: number
          created_at?: string
          file_name: string
          gallery_id: number
          height?: number | null
          id?: never
          picked_at?: string | null
          studio_id: number
          uploaded_at?: string | null
          width?: number | null
        }
        Update: {
          bytes?: number
          created_at?: string
          file_name?: string
          gallery_id?: number
          height?: number | null
          id?: never
          picked_at?: string | null
          studio_id?: number
          uploaded_at?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "gallery_photos_gallery_id_studio_id_fkey"
            columns: ["gallery_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "galleries"
            referencedColumns: ["id", "studio_id"]
          },
        ]
      }
      gallery_products: {
        Row: {
          back_cover: boolean
          back_photo_id: number | null
          created_at: string
          gallery_id: number
          id: number
          kind: string
          photo_id: number | null
          size_long: number
          size_short: number
          studio_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          back_cover?: boolean
          back_photo_id?: number | null
          created_at?: string
          gallery_id: number
          id?: never
          kind: string
          photo_id?: number | null
          size_long: number
          size_short: number
          studio_id: number
          updated_at?: string
        }
        Update: {
          back_cover?: boolean
          back_photo_id?: number | null
          created_at?: string
          gallery_id?: number
          id?: never
          kind?: string
          photo_id?: number | null
          size_long?: number
          size_short?: number
          studio_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gallery_products_back_photo_id_gallery_id_studio_id_fkey"
            columns: ["back_photo_id", "gallery_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "gallery_photos"
            referencedColumns: ["id", "gallery_id", "studio_id"]
          },
          {
            foreignKeyName: "gallery_products_gallery_id_studio_id_fkey"
            columns: ["gallery_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "galleries"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "gallery_products_photo_id_gallery_id_studio_id_fkey"
            columns: ["photo_id", "gallery_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "gallery_photos"
            referencedColumns: ["id", "gallery_id", "studio_id"]
          },
        ]
      }
      package_products: {
        Row: {
          created_at: string
          id: number
          kind: string
          package_id: number
          size_long: number
          size_short: number
          studio_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          kind: string
          package_id: number
          size_long: number
          size_short: number
          studio_id: number
        }
        Update: {
          created_at?: string
          id?: never
          kind?: string
          package_id?: number
          size_long?: number
          size_short?: number
          studio_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "package_products_package_fkey"
            columns: ["package_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "package_products_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      packages: {
        Row: {
          archived_at: string | null
          created_at: string
          description: string | null
          id: number
          name: string
          photo_count: number | null
          position: number
          price: number
          session_type_id: number
          studio_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          id?: never
          name: string
          photo_count?: number | null
          position?: number
          price: number
          session_type_id: number
          studio_id: number
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          id?: never
          name?: string
          photo_count?: number | null
          position?: number
          price?: number
          session_type_id?: number
          studio_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "packages_session_type_fkey"
            columns: ["session_type_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "session_types"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "packages_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cents: number
          card_id: number | null
          checkout_expires_at: string | null
          checkout_session_id: string | null
          client_id: number | null
          created_at: string
          created_by: string | null
          currency: string
          description: string
          emailed_at: string | null
          id: number
          kind: string
          method: string
          method_label: string | null
          note: string | null
          paid_at: string | null
          payment_intent_id: string | null
          refunded_cents: number
          reminded_at: string | null
          status: string
          studio_id: number
          token: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          card_id?: number | null
          checkout_expires_at?: string | null
          checkout_session_id?: string | null
          client_id?: number | null
          created_at?: string
          created_by?: string | null
          currency?: string
          description: string
          emailed_at?: string | null
          id?: never
          kind?: string
          method: string
          method_label?: string | null
          note?: string | null
          paid_at?: string | null
          payment_intent_id?: string | null
          refunded_cents?: number
          reminded_at?: string | null
          status?: string
          studio_id: number
          token?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          card_id?: number | null
          checkout_expires_at?: string | null
          checkout_session_id?: string | null
          client_id?: number | null
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string
          emailed_at?: string | null
          id?: never
          kind?: string
          method?: string
          method_label?: string | null
          note?: string | null
          paid_at?: string | null
          payment_intent_id?: string | null
          refunded_cents?: number
          reminded_at?: string | null
          status?: string
          studio_id?: number
          token?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_card_id_studio_id_fkey"
            columns: ["card_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "payments_client_id_studio_id_fkey"
            columns: ["client_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_announcements: {
        Row: {
          clicks: number
          created_at: string
          created_by: string | null
          enabled: boolean
          ends_at: string | null
          id: number
          link_label: string | null
          link_url: string | null
          message: string
          placements: string[]
          starts_at: string | null
          studio_ids: number[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clicks?: number
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          ends_at?: string | null
          id?: never
          link_label?: string | null
          link_url?: string | null
          message: string
          placements?: string[]
          starts_at?: string | null
          studio_ids?: number[] | null
          updated_at?: string
        }
        Update: {
          clicks?: number
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          ends_at?: string | null
          id?: never
          link_label?: string | null
          link_url?: string | null
          message?: string
          placements?: string[]
          starts_at?: string | null
          studio_ids?: number[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_audit: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: NonNullable<Json>
          id: number
          studio_id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          studio_id: number
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          studio_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "platform_audit_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_audit_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_call_settings: {
        Row: {
          enabled: boolean
          hours: NonNullable<Json>
          id: boolean
          max_days: number
          meeting_url: string | null
          min_notice_hours: number
          minutes: number
          notify_emails: string[]
          time_zone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          hours?: NonNullable<Json>
          id?: boolean
          max_days?: number
          meeting_url?: string | null
          min_notice_hours?: number
          minutes?: number
          notify_emails?: string[]
          time_zone?: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          hours?: NonNullable<Json>
          id?: boolean
          max_days?: number
          meeting_url?: string | null
          min_notice_hours?: number
          minutes?: number
          notify_emails?: string[]
          time_zone?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_calls: {
        Row: {
          booked_by: string | null
          canceled_at: string | null
          created_at: string
          ends_at: string
          id: number
          note: string | null
          phone: string | null
          starts_at: string
          status: string
          studio_id: number
        }
        ComputedFields: never
        Insert: {
          booked_by?: string | null
          canceled_at?: string | null
          created_at?: string
          ends_at: string
          id?: never
          note?: string | null
          phone?: string | null
          starts_at: string
          status?: string
          studio_id: number
        }
        Update: {
          booked_by?: string | null
          canceled_at?: string | null
          created_at?: string
          ends_at?: string
          id?: never
          note?: string | null
          phone?: string | null
          starts_at?: string
          status?: string
          studio_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "platform_calls_booked_by_fkey"
            columns: ["booked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_calls_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_feedback: {
        Row: {
          created_at: string
          id: number
          liked: string | null
          missing: string | null
          score: number
          source: string | null
          studio_id: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          liked?: string | null
          missing?: string | null
          score: number
          source?: string | null
          studio_id: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: never
          liked?: string | null
          missing?: string | null
          score?: number
          source?: string | null
          studio_id?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_feedback_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_notice_answers: {
        Row: {
          choices: string[]
          created_at: string
          id: number
          notice_id: number
          studio_id: number
          text: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          choices?: string[]
          created_at?: string
          id?: never
          notice_id: number
          studio_id: number
          text?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          choices?: string[]
          created_at?: string
          id?: never
          notice_id?: number
          studio_id?: number
          text?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_notice_answers_notice_id_fkey"
            columns: ["notice_id"]
            isOneToOne: false
            referencedRelation: "platform_notices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_notice_answers_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_notice_answers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_notice_dismissals: {
        Row: {
          dismissed_at: string
          notice_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dismissed_at?: string
          notice_id: number
          user_id: string
        }
        Update: {
          dismissed_at?: string
          notice_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_notice_dismissals_notice_id_fkey"
            columns: ["notice_id"]
            isOneToOne: false
            referencedRelation: "platform_notices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_notice_dismissals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_notices: {
        Row: {
          allow_other: boolean
          audience: string
          body: string | null
          button_label: string | null
          button_path: string | null
          created_at: string
          created_by: string | null
          enabled: boolean
          ends_at: string | null
          id: number
          kind: string
          multiple: boolean
          options: string[]
          owners_only: boolean
          repeat_days: number
          starts_at: string | null
          studio_ids: number[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_other?: boolean
          audience?: string
          body?: string | null
          button_label?: string | null
          button_path?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          ends_at?: string | null
          id?: never
          kind: string
          multiple?: boolean
          options?: string[]
          owners_only?: boolean
          repeat_days?: number
          starts_at?: string | null
          studio_ids?: number[] | null
          title: string
          updated_at?: string
        }
        Update: {
          allow_other?: boolean
          audience?: string
          body?: string | null
          button_label?: string | null
          button_path?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          ends_at?: string | null
          id?: never
          kind?: string
          multiple?: boolean
          options?: string[]
          owners_only?: boolean
          repeat_days?: number
          starts_at?: string | null
          studio_ids?: number[] | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_notices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_tip_sends: {
        Row: {
          clicked_at: string | null
          id: number
          sent_at: string
          status: string
          studio_id: number
          tip_id: number
          token: string
        }
        ComputedFields: never
        Insert: {
          clicked_at?: string | null
          id?: never
          sent_at?: string
          status?: string
          studio_id: number
          tip_id: number
          token?: string
        }
        Update: {
          clicked_at?: string | null
          id?: never
          sent_at?: string
          status?: string
          studio_id?: number
          tip_id?: number
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_tip_sends_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_tip_sends_tip_id_fkey"
            columns: ["tip_id"]
            isOneToOne: false
            referencedRelation: "platform_tips"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_tips: {
        Row: {
          body: string
          button_label: string | null
          button_path: string | null
          condition: string
          created_at: string
          created_by: string | null
          day: number
          enabled: boolean
          heading: string | null
          id: number
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          button_label?: string | null
          button_path?: string | null
          condition?: string
          created_at?: string
          created_by?: string | null
          day: number
          enabled?: boolean
          heading?: string | null
          id?: never
          subject: string
          updated_at?: string
        }
        Update: {
          body?: string
          button_label?: string | null
          button_path?: string | null
          condition?: string
          created_at?: string
          created_by?: string | null
          day?: number
          enabled?: boolean
          heading?: string | null
          id?: never
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_tips_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      session_types: {
        Row: {
          archived_at: string | null
          booking_dates: Json | null
          created_at: string
          deposit_amount: number | null
          deposit_mode: string
          description: string | null
          duration_minutes: number | null
          id: number
          name: string
          photo_path: string | null
          position: number
          studio_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          booking_dates?: Json | null
          created_at?: string
          deposit_amount?: number | null
          deposit_mode?: string
          description?: string | null
          duration_minutes?: number | null
          id?: never
          name: string
          photo_path?: string | null
          position?: number
          studio_id: number
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          booking_dates?: Json | null
          created_at?: string
          deposit_amount?: number | null
          deposit_mode?: string
          description?: string | null
          duration_minutes?: number | null
          id?: never
          name?: string
          photo_path?: string | null
          position?: number
          studio_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_types_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_deletions: {
        Row: {
          created_at: string
          id: number
          object_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          object_key: string
        }
        Update: {
          created_at?: string
          id?: never
          object_key?: string
        }
        Relationships: []
      }
      stripe_events: {
        Row: {
          account: string | null
          id: string
          received_at: string
          type: string
        }
        ComputedFields: never
        Insert: {
          account?: string | null
          id: string
          received_at?: string
          type: string
        }
        Update: {
          account?: string | null
          id?: string
          received_at?: string
          type?: string
        }
        Relationships: []
      }
      studio_integrations: {
        Row: {
          board_id: number | null
          created_at: string
          enabled: boolean
          id: number
          last_error: string | null
          last_received_at: string | null
          provider: string
          stage_id: number | null
          studio_id: number
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          board_id?: number | null
          created_at?: string
          enabled?: boolean
          id?: never
          last_error?: string | null
          last_received_at?: string | null
          provider: string
          stage_id?: number | null
          studio_id: number
          token: string
          updated_at?: string
        }
        Update: {
          board_id?: number | null
          created_at?: string
          enabled?: boolean
          id?: never
          last_error?: string | null
          last_received_at?: string | null
          provider?: string
          stage_id?: number | null
          studio_id?: number
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_integrations_board_id_studio_id_fkey"
            columns: ["board_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "studio_integrations_stage_id_board_id_fkey"
            columns: ["stage_id", "board_id"]
            isOneToOne: false
            referencedRelation: "board_stages"
            referencedColumns: ["id", "board_id"]
          },
          {
            foreignKeyName: "studio_integrations_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_members: {
        Row: {
          created_at: string
          only_assigned: boolean
          permissions: string[]
          role: Database["public"]["Enums"]["studio_role"]
          studio_id: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          only_assigned?: boolean
          permissions?: string[]
          role: Database["public"]["Enums"]["studio_role"]
          studio_id: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          only_assigned?: boolean
          permissions?: string[]
          role?: Database["public"]["Enums"]["studio_role"]
          studio_id?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_members_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "studio_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      studios: {
        Row: {
          assistant_monthly_limit: number
          billing_interval: string | null
          billing_notice: string | null
          billing_promo: string | null
          billing_status: string
          billing_updated_at: string | null
          brand_color: string | null
          brand_logo_path: string | null
          calendar_buffer_minutes: number
          calendar_capacity: number
          calendar_hours: NonNullable<Json>
          calendar_max_days: number
          calendar_min_notice_hours: number
          calendar_session_minutes: number
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          delivery_days: number
          delivery_theme: string
          deposit_amount: number | null
          deposit_mode: string
          editor_framing: boolean
          editor_helpers: boolean
          editor_keep_days: number
          editor_level: number
          editor_mode: string
          editor_model: string
          editor_monthly_limit: number | null
          editor_platform_limit: number | null
          email_campaigns_enabled: boolean
          extra_photo_price: number
          full_gallery_note: string | null
          full_gallery_price: number | null
          id: number
          modules: string[]
          name: string
          offline_payments: boolean
          owner_id: string
          payment_methods: string[]
          payments_checked_at: string | null
          payments_status: string
          postal_address: string | null
          storage_extra_gb: number
          stripe_account_id: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          suspended_at: string | null
          suspended_reason: string | null
          timezone: string
          tips_stopped_at: string | null
          tips_token: string
          trial_ends_at: string | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          assistant_monthly_limit?: number
          billing_interval?: string | null
          billing_notice?: string | null
          billing_promo?: string | null
          billing_status?: string
          billing_updated_at?: string | null
          brand_color?: string | null
          brand_logo_path?: string | null
          calendar_buffer_minutes?: number
          calendar_capacity?: number
          calendar_hours?: NonNullable<Json>
          calendar_max_days?: number
          calendar_min_notice_hours?: number
          calendar_session_minutes?: number
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          delivery_days?: number
          delivery_theme?: string
          deposit_amount?: number | null
          deposit_mode?: string
          editor_framing?: boolean
          editor_helpers?: boolean
          editor_keep_days?: number
          editor_level?: number
          editor_mode?: string
          editor_model?: string
          editor_monthly_limit?: number | null
          editor_platform_limit?: number | null
          email_campaigns_enabled?: boolean
          extra_photo_price?: number
          full_gallery_note?: string | null
          full_gallery_price?: number | null
          id?: never
          modules?: string[]
          name: string
          offline_payments?: boolean
          owner_id: string
          payment_methods?: string[]
          payments_checked_at?: string | null
          payments_status?: string
          postal_address?: string | null
          storage_extra_gb?: number
          stripe_account_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          suspended_at?: string | null
          suspended_reason?: string | null
          timezone?: string
          tips_stopped_at?: string | null
          tips_token?: string
          trial_ends_at?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          assistant_monthly_limit?: number
          billing_interval?: string | null
          billing_notice?: string | null
          billing_promo?: string | null
          billing_status?: string
          billing_updated_at?: string | null
          brand_color?: string | null
          brand_logo_path?: string | null
          calendar_buffer_minutes?: number
          calendar_capacity?: number
          calendar_hours?: NonNullable<Json>
          calendar_max_days?: number
          calendar_min_notice_hours?: number
          calendar_session_minutes?: number
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          delivery_days?: number
          delivery_theme?: string
          deposit_amount?: number | null
          deposit_mode?: string
          editor_framing?: boolean
          editor_helpers?: boolean
          editor_keep_days?: number
          editor_level?: number
          editor_mode?: string
          editor_model?: string
          editor_monthly_limit?: number | null
          editor_platform_limit?: number | null
          email_campaigns_enabled?: boolean
          extra_photo_price?: number
          full_gallery_note?: string | null
          full_gallery_price?: number | null
          id?: never
          modules?: string[]
          name?: string
          offline_payments?: boolean
          owner_id?: string
          payment_methods?: string[]
          payments_checked_at?: string | null
          payments_status?: string
          postal_address?: string | null
          storage_extra_gb?: number
          stripe_account_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          suspended_at?: string | null
          suspended_reason?: string | null
          timezone?: string
          tips_stopped_at?: string | null
          tips_token?: string
          trial_ends_at?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "studios_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          campaign_id: number | null
          card_id: number | null
          client_id: number | null
          created_at: string
          created_by: string | null
          done_at: string | null
          done_by: string | null
          due_at: string | null
          id: number
          notes: string | null
          occurrence: string | null
          studio_id: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          campaign_id?: number | null
          card_id?: number | null
          client_id?: number | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_by?: string | null
          due_at?: string | null
          id?: never
          notes?: string | null
          occurrence?: string | null
          studio_id: number
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          campaign_id?: number | null
          card_id?: number | null
          client_id?: number | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_by?: string | null
          due_at?: string | null
          id?: never
          notes?: string | null
          occurrence?: string | null
          studio_id?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_to_studio_id_fkey"
            columns: ["assigned_to", "studio_id"]
            isOneToOne: false
            referencedRelation: "studio_members"
            referencedColumns: ["user_id", "studio_id"]
          },
          {
            foreignKeyName: "tasks_campaign_id_fkey"
            columns: ["campaign_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "email_campaigns"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "tasks_card_id_studio_id_fkey"
            columns: ["card_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "tasks_client_id_studio_id_fkey"
            columns: ["client_id", "studio_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "studio_id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_done_by_fkey"
            columns: ["done_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      tours_seen: {
        Row: {
          seen_at: string
          tour: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          seen_at?: string
          tour: string
          user_id: string
        }
        Update: {
          seen_at?: string
          tour?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      booking_slot_free: {
        Args: {
          except_card?: number
          slot_end: string
          slot_start: string
          target_studio: number
        }
        Returns: boolean
      }
      confirm_delivery_photos: {
        Args: {
          photo_ids: number[]
          target_delivery: number
          target_studio: number
        }
        Returns: number
      }
      create_studio: { Args: { studio_name: string }; Returns: number }
      delivery_storage_used: {
        Args: { target_studio: number }
        Returns: number
      }
      hold_booking: {
        Args: {
          hold_minutes: number
          new_end?: string
          new_start?: string
          target_card: number
        }
        Returns: boolean
      }
      import_cards: {
        Args: {
          entries: Json
          target_board_id: number
          target_stage_id: number
        }
        Returns: Json
      }
      platform_announcement_click: { Args: { target: number }; Returns: string }
      platform_assistant_usage: {
        Args: { since: string; target_studio: number }
        Returns: {
          cached_tokens: number
          cost: number
          failed: number
          input_tokens: number
          month: string
          output_tokens: number
          questions: number
        }[]
      }
      platform_set_assistant_limit: {
        Args: { actor: string; new_limit: number; target_studio: number }
        Returns: Json
      }
      platform_set_studio_access: {
        Args: {
          actor: string
          new_ai_limit: number
          new_modules: string[]
          reason: string
          suspend: boolean
          target_studio: number
        }
        Returns: Json
      }
      platform_set_studio_billing: {
        Args: {
          actor: string
          new_status: string
          new_trial_ends_at: string
          target_studio: number
        }
        Returns: Json
      }
      platform_stage_counts: {
        Args: { target_studio: number }
        Returns: {
          cards: number
          stage_id: number
        }[]
      }
      platform_studio_stats: {
        Args: { since: string }
        Returns: {
          ai_cost_since: number
          ai_cost_total: number
          boards: number
          cards: number
          clients: number
          edits_since: number
          galleries_sent: number
          galleries_submitted: number
          last_activity: string
          members: number
          photos: number
          storage_bytes: number
          studio_id: number
        }[]
      }
      platform_studio_usage: {
        Args: { since: string; target_studio: number }
        Returns: {
          cost: number
          month: string
          photos: number
          runs: number
        }[]
      }
      purge_delivery_photos: {
        Args: { keep_days: number; target: number }
        Returns: number
      }
      purge_gallery_photos: {
        Args: { keep_days: number; target: number }
        Returns: number
      }
      register_delivery_photos: {
        Args: {
          files: Json
          limit_bytes: number
          max_photos: number
          target_delivery: number
          target_studio: number
        }
        Returns: {
          photo_id: number
          photo_name: string
        }[]
      }
      submit_booking: {
        Args: { entry: Json; target_form_id: number }
        Returns: Json
      }
      submit_gallery_selection: {
        Args: { p_client_note?: string; p_gallery_id: number }
        Returns: Json
      }
    }
    Enums: {
      studio_role: "owner" | "photographer" | "editor" | "assistant"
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
      studio_role: ["owner", "photographer", "editor", "assistant"],
    },
  },
} as const
