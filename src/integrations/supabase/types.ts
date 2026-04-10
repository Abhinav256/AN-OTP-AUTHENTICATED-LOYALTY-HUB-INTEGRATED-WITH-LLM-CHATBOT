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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      bill_items: {
        Row: {
          barcode_snapshot: string | null
          bill_id: string
          created_at: string
          id: string
          line_total: number
          product_id: string | null
          product_name_snapshot: string
          purchase_price: number
          quantity: number
          selling_price: number
        }
        Insert: {
          barcode_snapshot?: string | null
          bill_id: string
          created_at?: string
          id?: string
          line_total?: number
          product_id?: string | null
          product_name_snapshot: string
          purchase_price?: number
          quantity?: number
          selling_price?: number
        }
        Update: {
          barcode_snapshot?: string | null
          bill_id?: string
          created_at?: string
          id?: string
          line_total?: number
          product_id?: string | null
          product_name_snapshot?: string
          purchase_price?: number
          quantity?: number
          selling_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "bill_items_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      bills: {
        Row: {
          bill_number: string
          bill_status: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          gst_amount: number
          gst_percentage: number
          id: string
          investment_amount: number
          loyalty_points_earned: number
          loyalty_points_redeemed: number
          mobile_snapshot: string | null
          payment_mode: string
          subtotal: number
          total_amount: number
        }
        Insert: {
          bill_number?: string
          bill_status?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          gst_amount?: number
          gst_percentage?: number
          id?: string
          investment_amount?: number
          loyalty_points_earned?: number
          loyalty_points_redeemed?: number
          mobile_snapshot?: string | null
          payment_mode?: string
          subtotal?: number
          total_amount?: number
        }
        Update: {
          bill_number?: string
          bill_status?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          gst_amount?: number
          gst_percentage?: number
          id?: string
          investment_amount?: number
          loyalty_points_earned?: number
          loyalty_points_redeemed?: number
          mobile_snapshot?: string | null
          payment_mode?: string
          subtotal?: number
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "bills_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          id: string
          last_purchase_at: string | null
          loyalty_points: number
          mobile: string
          total_spend: number
          updated_at: string
          visit_count: number
        }
        Insert: {
          created_at?: string
          id?: string
          last_purchase_at?: string | null
          loyalty_points?: number
          mobile: string
          total_spend?: number
          updated_at?: string
          visit_count?: number
        }
        Update: {
          created_at?: string
          id?: string
          last_purchase_at?: string | null
          loyalty_points?: number
          mobile?: string
          total_spend?: number
          updated_at?: string
          visit_count?: number
        }
        Relationships: []
      }
      otp_codes: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          metadata: Json
          mobile: string
          otp_code: string
          purpose: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          metadata?: Json
          mobile: string
          otp_code: string
          purpose: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          metadata?: Json
          mobile?: string
          otp_code?: string
          purpose?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      point_transfers: {
        Row: {
          created_at: string
          created_by: string | null
          from_customer_id: string
          id: string
          points: number
          to_customer_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          from_customer_id: string
          id?: string
          points: number
          to_customer_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_customer_id?: string
          id?: string
          points?: number
          to_customer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "point_transfers_from_customer_id_fkey"
            columns: ["from_customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "point_transfers_to_customer_id_fkey"
            columns: ["to_customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      points_ledger: {
        Row: {
          balance_after: number
          bill_id: string | null
          created_at: string
          customer_id: string
          entry_type: string
          id: string
          notes: string | null
          points_delta: number
          transfer_id: string | null
        }
        Insert: {
          balance_after: number
          bill_id?: string | null
          created_at?: string
          customer_id: string
          entry_type: string
          id?: string
          notes?: string | null
          points_delta: number
          transfer_id?: string | null
        }
        Update: {
          balance_after?: number
          bill_id?: string | null
          created_at?: string
          customer_id?: string
          entry_type?: string
          id?: string
          notes?: string | null
          points_delta?: number
          transfer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "points_ledger_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_ledger_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_ledger_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "point_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          barcode_value: string
          created_at: string
          expiry_date: string | null
          id: string
          mrp: number
          name: string
          purchase_price: number
          quantity: number
          selling_price: number
          supplier_id: string | null
          supplier_name: string | null
          updated_at: string
        }
        Insert: {
          barcode_value?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          mrp?: number
          name: string
          purchase_price?: number
          quantity?: number
          selling_price?: number
          supplier_id?: string | null
          supplier_name?: string | null
          updated_at?: string
        }
        Update: {
          barcode_value?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          mrp?: number
          name?: string
          purchase_price?: number
          quantity?: number
          selling_price?: number
          supplier_id?: string | null
          supplier_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_requisitions: {
        Row: {
          created_at: string
          id: string
          product_id: string | null
          product_name: string
          purchase_date: string
          quantity: number
          status: string
          supplier_id: string | null
          supplier_name: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          product_id?: string | null
          product_name: string
          purchase_date?: string
          quantity?: number
          status?: string
          supplier_id?: string | null
          supplier_name?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string | null
          product_name?: string
          purchase_date?: string
          quantity?: number
          status?: string
          supplier_id?: string | null
          supplier_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_requisitions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requisitions_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          ai_assistant_name: string
          created_at: string
          gst_percentage: number
          id: string
          loyalty_percentage: number
          otp_expiry_minutes: number
          store_address: string
          store_name: string
          store_phone: string
          updated_at: string
        }
        Insert: {
          ai_assistant_name?: string
          created_at?: string
          gst_percentage?: number
          id?: string
          loyalty_percentage?: number
          otp_expiry_minutes?: number
          store_address?: string
          store_name?: string
          store_phone?: string
          updated_at?: string
        }
        Update: {
          ai_assistant_name?: string
          created_at?: string
          gst_percentage?: number
          id?: string
          loyalty_percentage?: number
          otp_expiry_minutes?: number
          store_address?: string
          store_name?: string
          store_phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      sms_logs: {
        Row: {
          created_at: string
          id: string
          message: string
          mobile: string
          service: string
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          mobile: string
          service: string
          status: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          mobile?: string
          service?: string
          status?: string
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          address: string | null
          created_at: string
          id: string
          name: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          name: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          name?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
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
      deliver_requisition: { Args: { _requisition_id: string }; Returns: Json }
      get_or_create_customer: {
        Args: { _mobile: string }
        Returns: {
          created_at: string
          id: string
          last_purchase_at: string | null
          loyalty_points: number
          mobile: string
          total_spend: number
          updated_at: string
          visit_count: number
        }
        SetofOptions: {
          from: "*"
          to: "customers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_authenticated_user: { Args: never; Returns: boolean }
      process_bill: {
        Args: {
          _created_by?: string
          _items: Json
          _mobile?: string
          _payment_mode?: string
          _redeem_points?: number
        }
        Returns: Json
      }
      transfer_loyalty_points: {
        Args: {
          _created_by?: string
          _from_mobile: string
          _points: number
          _to_mobile: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
