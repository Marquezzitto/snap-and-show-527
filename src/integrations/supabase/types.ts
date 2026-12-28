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
      contact_messages: {
        Row: {
          assunto: string
          created_at: string
          email: string
          id: string
          mensagem: string
          nome: string
          telefone: string
        }
        ComputedFields: never
        Insert: {
          assunto: string
          created_at?: string
          email: string
          id?: string
          mensagem: string
          nome: string
          telefone?: string
        }
        Update: {
          assunto?: string
          created_at?: string
          email?: string
          id?: string
          mensagem?: string
          nome?: string
          telefone?: string
        }
        Relationships: []
      }
      estoque: {
        Row: {
          codigo: string
          quantidade: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          quantidade?: number
          updated_at?: string
        }
        Update: {
          codigo?: string
          quantidade?: number
          updated_at?: string
        }
        Relationships: []
      }
      homepage_carousel: {
        Row: {
          id: string
          slides: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          slides?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: string
          slides?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          cancellation_decided_at: string | null
          cancellation_decided_by: string | null
          cancellation_reason: string | null
          cancellation_requested_at: string | null
          cancellation_status: string
          cancellation_stock_restored_at: string | null
          cliente: NonNullable<Json>
          created_at: string
          cupom_codigo: string | null
          customer_document: string
          customer_hidden: boolean
          desconto: number
          email_enviado: boolean
          frete: number | null
          frete_servico: string | null
          fulfillment_note: string
          fulfillment_status: string
          id: string
          invoice_email_sent_at: string | null
          invoice_number: string | null
          itens: NonNullable<Json>
          mp_payment_id: string | null
          mp_preference_id: string | null
          numero: string
          paid_at: string | null
          payment_status: string
          subtotal: number
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancellation_decided_at?: string | null
          cancellation_decided_by?: string | null
          cancellation_reason?: string | null
          cancellation_requested_at?: string | null
          cancellation_status?: string
          cancellation_stock_restored_at?: string | null
          cliente: NonNullable<Json>
          created_at?: string
          cupom_codigo?: string | null
          desconto?: number
          customer_document?: string
          customer_hidden?: boolean
          email_enviado?: boolean
          frete?: number | null
          frete_servico?: string | null
          fulfillment_note?: string
          fulfillment_status?: string
          id?: string
          invoice_email_sent_at?: string | null
          invoice_number?: string | null
          itens: NonNullable<Json>
          mp_payment_id?: string | null
          mp_preference_id?: string | null
          numero: string
          paid_at?: string | null
          payment_status?: string
          subtotal: number
          total: number
          user_id: string
        }
        Update: {
          cancellation_decided_at?: string | null
          cancellation_decided_by?: string | null
          cancellation_reason?: string | null
          cancellation_requested_at?: string | null
          cancellation_status?: string
          cancellation_stock_restored_at?: string | null
          cliente?: NonNullable<Json>
          created_at?: string
          cupom_codigo?: string | null
          desconto?: number
          customer_document?: string
          customer_hidden?: boolean
          email_enviado?: boolean
          frete?: number | null
          frete_servico?: string | null
          fulfillment_note?: string
          fulfillment_status?: string
          id?: string
          invoice_email_sent_at?: string | null
          invoice_number?: string | null
          itens?: NonNullable<Json>
          mp_payment_id?: string | null
          mp_preference_id?: string | null
          numero?: string
          paid_at?: string | null
          payment_status?: string
          subtotal?: number
          total?: number
          user_id?: string
        }
        Relationships: []
      }
      product_overrides: {
        Row: {
          created_at: string
          descricao: string | null
          fotos_adicionais: NonNullable<Json>
          fotos_cores: NonNullable<Json>
          fotos_ocultas: NonNullable<Json>
          nome: string | null
          preco_vista: number | null
          product_id: string
          updated_at: string
          visivel: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          fotos_adicionais?: NonNullable<Json>
          fotos_cores?: NonNullable<Json>
          fotos_ocultas?: NonNullable<Json>
          nome?: string | null
          preco_vista?: number | null
          product_id: string
          updated_at?: string
          visivel?: boolean
        }
        Update: {
          created_at?: string
          descricao?: string | null
          fotos_adicionais?: NonNullable<Json>
          fotos_cores?: NonNullable<Json>
          fotos_ocultas?: NonNullable<Json>
          nome?: string | null
          preco_vista?: number | null
          product_id?: string
          updated_at?: string
          visivel?: boolean
        }
        Relationships: []
      }
      profiles: {
        Row: {
          bairro: string
          cep: string
          cidade: string
          complemento: string
          created_at: string
          email: string
          estado: string
          id: string
          nome: string
          numero: string
          rua: string
          telefone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bairro?: string
          cep?: string
          cidade?: string
          complemento?: string
          created_at?: string
          email?: string
          estado?: string
          id: string
          nome?: string
          numero?: string
          rua?: string
          telefone?: string
          updated_at?: string
        }
        Update: {
          bairro?: string
          cep?: string
          cidade?: string
          complemento?: string
          created_at?: string
          email?: string
          estado?: string
          id?: string
          nome?: string
          numero?: string
          rua?: string
          telefone?: string
          updated_at?: string
        }
        Relationships: []
      }
      promocoes_brinde: {
        Row: {
          brinde_cor: string
          brinde_extra: string
          brinde_product_id: string
          created_at: string
          ends_at: string
          id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          brinde_cor?: string
          brinde_extra?: string
          brinde_product_id: string
          created_at?: string
          ends_at: string
          id?: string
          product_id: string
        }
        Update: {
          brinde_cor?: string
          brinde_extra?: string
          brinde_product_id?: string
          created_at?: string
          ends_at?: string
          id?: string
          product_id?: string
        }
        Relationships: []
      }
      cupons: {
        Row: {
          codigo: string
          criado_em: string
          criado_por: string | null
          expira_em: string
          id: string
          instagram: string
          percentual: number
        }
        ComputedFields: never
        Insert: {
          codigo: string
          criado_em?: string
          criado_por?: string | null
          expira_em: string
          id?: string
          instagram?: string
          percentual?: number
        }
        Update: {
          codigo?: string
          criado_em?: string
          criado_por?: string | null
          expira_em?: string
          id?: string
          instagram?: string
          percentual?: number
        }
        Relationships: []
      }
      promocoes: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          preco_original: number
          preco_promocional: number
          product_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          preco_original: number
          preco_promocional: number
          product_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          preco_original?: number
          preco_promocional?: number
          product_id?: string
        }
        Relationships: []
      }
      shopping_carts: {
        Row: {
          itens: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          itens?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          itens?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_mark_order_invoice_emailed: {
        Args: { _invoice_number: string; _numero: string }
        Returns: boolean
      }
      admin_set_order_invoice: {
        Args: { _customer_document: string; _invoice_number: string; _numero: string }
        Returns: boolean
      }
      admin_cancel_order: {
        Args: { _numero: string; _reason: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hidden_product_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      hide_unpaid_order: { Args: { _numero: string }; Returns: boolean }
      order_stock_quantities: {
        Args: { _itens: Json; _keys: string[] }
        Returns: {
          codigo: string
          quantidade: number
        }[]
      }
      public_stock: {
        Args: Record<PropertyKey, never>
        Returns: {
          codigo: string
          quantidade: number
        }[]
      }
      request_order_cancellation: {
        Args: { _motivo: string; _numero: string }
        Returns: boolean
      }
      resolve_order_cancellation: {
        Args: { _decisao: string; _numero: string }
        Returns: string
      }
      update_order_fulfillment: {
        Args: { _note?: string; _numero: string; _status: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
