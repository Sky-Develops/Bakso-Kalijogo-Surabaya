export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type StaffRole = "OWNER" | "ADMIN" | "KASIR" | "DAPUR";
export type OrderType = "DINE_IN" | "TAKEAWAY" | "ONLINE";
export type PaymentMethod = "CASH" | "QRIS" | "TRANSFER_BANK";
export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PREPARING"
  | "DELIVERING"
  | "DELIVERED"
  | "CANCELLED";
export type PaymentStatus = "UNPAID" | "PAID" | "REFUNDED";

export interface Database {
  public: {
    Tables: {
      menu_categories: {
        Row: {
          id: string;
          name: string;
          icon: string | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          icon?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          icon?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      menu_items: {
        Row: {
          id: string;
          category_id: string;
          name: string;
          description: string | null;
          price: number;
          image_url: string | null;
          image_alt: string | null;
          is_available: boolean;
          sold_count: number;
          stock_quantity: number | null;
          spice_level: string | null;
          toppings: string[] | null;
          serving_time: string | null;
          recommendations: string[] | null;
          badge: string | null;
          rating: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          category_id: string;
          name: string;
          description?: string | null;
          price: number;
          image_url?: string | null;
          image_alt?: string | null;
          is_available?: boolean;
          sold_count?: number;
          stock_quantity?: number | null;
          spice_level?: string | null;
          toppings?: string[] | null;
          serving_time?: string | null;
          recommendations?: string[] | null;
          badge?: string | null;
          rating?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string;
          name?: string;
          description?: string | null;
          price?: number;
          image_url?: string | null;
          image_alt?: string | null;
          is_available?: boolean;
          sold_count?: number;
          stock_quantity?: number | null;
          spice_level?: string | null;
          toppings?: string[] | null;
          serving_time?: string | null;
          recommendations?: string[] | null;
          badge?: string | null;
          rating?: number | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      delivery_areas: {
        Row: {
          id: string;
          name: string;
          fee: number;
          estimated_time: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          fee: number;
          estimated_time?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          fee?: number;
          estimated_time?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      store_settings: {
        Row: {
          id: string;
          website_config: Json;
          payment_config: Json;
          printer_config: Json;
          service_fee: number;
          delivery_fee_default: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          website_config?: Json;
          payment_config?: Json;
          printer_config?: Json;
          service_fee?: number;
          delivery_fee_default?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          website_config?: Json;
          payment_config?: Json;
          printer_config?: Json;
          service_fee?: number;
          delivery_fee_default?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      dining_tables: {
        Row: {
          id: string;
          number: number;
          capacity: number;
          status: string;
          qr_code_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          number: number;
          capacity?: number;
          status?: string;
          qr_code_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          number?: number;
          capacity?: number;
          status?: string;
          qr_code_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      qr_sessions: {
        Row: {
          id: string;
          table_id: string;
          table_number: number;
          token: string;
          is_active: boolean;
          expires_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          table_id: string;
          table_number: number;
          token?: string;
          is_active?: boolean;
          expires_at: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          table_id?: string;
          table_number?: number;
          token?: string;
          is_active?: boolean;
          expires_at?: string;
          created_at?: string;
        };
      };
      orders: {
        Row: {
          id: string;
          order_number: string;
          tracking_token: string;
          status: OrderStatus;
          order_type: OrderType;
          payment_method: PaymentMethod;
          payment_status: PaymentStatus;
          customer_name: string;
          customer_phone: string | null;
          delivery_address: string | null;
          delivery_area: string | null;
          table_number: string | null;
          notes: string | null;
          subtotal: number;
          shipping_fee: number;
          service_fee: number;
          total_amount: number;
          driver_name: string | null;
          driver_phone: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_number: string;
          tracking_token?: string;
          status?: OrderStatus;
          order_type: OrderType;
          payment_method: PaymentMethod;
          payment_status?: PaymentStatus;
          customer_name: string;
          customer_phone?: string | null;
          delivery_address?: string | null;
          delivery_area?: string | null;
          table_number?: string | null;
          notes?: string | null;
          subtotal: number;
          shipping_fee?: number;
          service_fee?: number;
          total_amount: number;
          driver_name?: string | null;
          driver_phone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_number?: string;
          tracking_token?: string;
          status?: OrderStatus;
          order_type?: OrderType;
          payment_method?: PaymentMethod;
          payment_status?: PaymentStatus;
          customer_name?: string;
          customer_phone?: string | null;
          delivery_address?: string | null;
          delivery_area?: string | null;
          table_number?: string | null;
          notes?: string | null;
          subtotal?: number;
          shipping_fee?: number;
          service_fee?: number;
          total_amount?: number;
          driver_name?: string | null;
          driver_phone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          menu_item_id: string;
          product_name: string;
          product_image: string | null;
          quantity: number;
          price: number;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          menu_item_id: string;
          product_name: string;
          product_image?: string | null;
          quantity: number;
          price: number;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          menu_item_id?: string;
          product_name?: string;
          product_image?: string | null;
          quantity?: number;
          price?: number;
          notes?: string | null;
          created_at?: string;
        };
      };
      payments: {
        Row: {
          id: string;
          order_id: string;
          payment_method: PaymentMethod;
          status: PaymentStatus;
          amount: number;
          reference_code: string | null;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          payment_method: PaymentMethod;
          status?: PaymentStatus;
          amount: number;
          reference_code?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          payment_method?: PaymentMethod;
          status?: PaymentStatus;
          amount?: number;
          reference_code?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          phone: string | null;
          username: string | null;
          role: StaffRole;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          phone?: string | null;
          username?: string | null;
          role?: StaffRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          phone?: string | null;
          username?: string | null;
          role?: StaffRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
    Functions: {
      create_order: {
        Args: {
          p_order_type: OrderType;
          p_customer_name: string;
          p_items: Json; // [{ menu_item_id: string; quantity: number; notes?: string }]
          p_payment_method: PaymentMethod;
          p_customer_phone?: string | null;
          p_delivery_address?: string | null;
          p_delivery_area?: string | null;
          p_notes?: string | null;
          p_qr_token?: string | null;
          p_table_id?: string | null;
        };
        Returns: {
          order_id: string;
          order_number: string;
          tracking_token: string;
          status: OrderStatus;
          payment_status: PaymentStatus;
          subtotal: number;
          shipping_fee: number;
          service_fee: number;
          total_amount: number;
          payment_reference?: string | null;
        };
      };
      get_order_status: {
        Args: {
          p_tracking_token: string;
        };
        Returns: {
          order: {
            id: string;
            order_number: string;
            status: OrderStatus;
            order_type: OrderType;
            payment_method: PaymentMethod;
            payment_status: PaymentStatus;
            customer_name: string;
            delivery_address?: string | null;
            delivery_area?: string | null;
            table_number?: string | null;
            notes?: string | null;
            subtotal: number;
            shipping_fee: number;
            service_fee: number;
            total_amount: number;
            driver_name?: string | null;
            driver_phone?: string | null;
            created_at: string;
          };
          items: Array<{
            id: string;
            menu_item_id: string;
            product_name: string;
            product_image?: string | null;
            quantity: number;
            price: number;
            notes?: string | null;
          }>;
          payment: {
            id: string;
            payment_method: PaymentMethod;
            status: PaymentStatus;
            amount: number;
            reference_code?: string | null;
            paid_at?: string | null;
          } | null;
          history: Array<{
            id: string;
            status: OrderStatus;
            notes?: string | null;
            created_at: string;
          }>;
        } | null;
      };
      get_orders_by_tokens: {
        Args: {
          p_tokens: string[];
        };
        Returns: Array<{
          id: string;
          order_number: string;
          tracking_token: string;
          status: OrderStatus;
          order_type: OrderType;
          payment_method: PaymentMethod;
          payment_status: PaymentStatus;
          customer_name: string;
          subtotal: number;
          shipping_fee: number;
          service_fee: number;
          total_amount: number;
          created_at: string;
          items_count: number;
          first_item_name?: string | null;
        }>;
      };
      cancel_my_order: {
        Args: {
          p_tracking_token: string;
        };
        Returns: {
          success: boolean;
          message?: string;
        };
      };
      resolve_qr_session: {
        Args: {
          p_token: string;
        };
        Returns:
          | {
              valid: true;
              table_id: string;
              table_number: number;
              expires_at: string;
            }
          | {
              valid: false;
              table_id?: null;
              table_number?: null;
              expires_at?: null;
            };
      };
    };
  };
}
