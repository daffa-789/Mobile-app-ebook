export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type UserRelationship<Name extends string> = [
  {
    foreignKeyName: Name;
    columns: ['user_id'];
    isOneToOne: false;
    referencedRelation: 'users';
    referencedColumns: ['id'];
  },
];

type Table<
  Row,
  Insert,
  Update = Partial<Insert>,
  Relationships extends UserRelationship<string> | [] = [],
> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relationships;
};

type UserRelatedTable<Row, Insert, ForeignKeyName extends string> = Table<
  Row,
  Insert,
  Partial<Insert>,
  UserRelationship<ForeignKeyName>
>;

export type Database = {
  public: {
    Tables: {
      users: Table<
        {
          id: string;
          name: string;
          email: string;
          password: string | null;
          role: 'user' | 'admin' | null;
          login_method: 'email' | 'google' | null;
          is_pro: boolean | null;
          subscription_expires_at: string | null;
          phone: string | null;
          auth_version: number;
          created_at: string | null;
        },
        {
          id: string;
          name: string;
          email: string;
          password?: string | null;
          role?: 'user' | 'admin' | null;
          login_method?: 'email' | 'google' | null;
          is_pro?: boolean | null;
          subscription_expires_at?: string | null;
          phone?: string | null;
          auth_version?: number;
          created_at?: string | null;
        },
        {
          id?: never;
          name?: string;
          email?: string;
          password?: string | null;
          role?: 'user' | 'admin' | null;
          login_method?: 'email' | 'google' | null;
          is_pro?: boolean | null;
          subscription_expires_at?: string | null;
          phone?: string | null;
          auth_version?: number;
          created_at?: string | null;
        }
      >;
      books: Table<
        {
          id: string;
          title: string;
          pages: number | null;
          is_locked: boolean | null;
          cover_url: string | null;
          content_url: string | null;
          content_name: string | null;
          content_extension: string | null;
          content_mime: string | null;
          content_size: number | null;
          content_type: string | null;
          created_at: string | null;
          updated_at: string | null;
        },
        {
          id: string;
          title: string;
          pages?: number | null;
          is_locked?: boolean | null;
          cover_url?: string | null;
          content_url?: string | null;
          content_name?: string | null;
          content_extension?: string | null;
          content_mime?: string | null;
          content_size?: number | null;
          content_type?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        },
        {
          id?: never;
          title?: string;
          pages?: number | null;
          is_locked?: boolean | null;
          cover_url?: string | null;
          content_url?: string | null;
          content_name?: string | null;
          content_extension?: string | null;
          content_mime?: string | null;
          content_size?: number | null;
          content_type?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        }
      >;
      book_pages: Table<
        {
          id: number;
          book_id: string;
          page_number: number;
          content_text: string;
          word_count: number | null;
          created_at: string | null;
        },
        {
          id?: never;
          book_id: string;
          page_number: number;
          content_text?: string;
          word_count?: number | null;
          created_at?: string | null;
        }
      >;
      book_index: Table<
        {
          id: number;
          book_id: string;
          token: string;
          page_number: number;
          frequency: number;
          positions: Json;
          created_at: string | null;
        },
        {
          id?: never;
          book_id: string;
          token: string;
          page_number: number;
          frequency?: number;
          positions?: Json;
          created_at?: string | null;
        }
      >;
      events: Table<
        {
          id: string;
          title: string;
          event_date: string;
          time_start: string | null;
          time_end: string | null;
          location: string | null;
          category: string | null;
          description: string | null;
          organizer: string | null;
          created_at: string | null;
          reminder_sent_at: string | null;
          reminder_hour: string | null;
        },
        {
          id: string;
          title: string;
          event_date: string;
          time_start?: string | null;
          time_end?: string | null;
          location?: string | null;
          category?: string | null;
          description?: string | null;
          organizer?: string | null;
          created_at?: string | null;
          reminder_sent_at?: string | null;
          reminder_hour?: string | null;
        }
      >;
      subscriptions: UserRelatedTable<
        {
          id: string;
          user_id: string;
          plan_name: string;
          price: number;
          status: 'Aktif' | 'Berakhir' | null;
          expires_at: string | null;
          ref_code: string | null;
          created_at: string | null;
        },
        {
          id: string;
          user_id: string;
          plan_name: string;
          price: number;
          status?: 'Aktif' | 'Berakhir' | null;
          expires_at?: string | null;
          ref_code?: string | null;
          created_at?: string | null;
        },
        'subscriptions_user_id_fkey'
      >;
      transactions: UserRelatedTable<
        {
          id: string;
          ref_no: string;
          user_id: string;
          plan_name: string;
          amount: number;
          admin_fee: number | null;
          total_paid: number;
          payment_method: string;
          status: 'pending' | 'success' | 'rejected' | null;
          verified_at: string | null;
          midtrans_transaction_id: string | null;
          midtrans_qr_url: string | null;
          midtrans_qr_string: string | null;
          expires_at: string | null;
          created_at: string | null;
        },
        {
          id: string;
          ref_no: string;
          user_id: string;
          plan_name: string;
          amount: number;
          admin_fee?: number | null;
          total_paid: number;
          payment_method: string;
          status?: 'pending' | 'success' | 'rejected' | null;
          verified_at?: string | null;
          midtrans_transaction_id?: string | null;
          midtrans_qr_url?: string | null;
          midtrans_qr_string?: string | null;
          expires_at?: string | null;
          created_at?: string | null;
        },
        'transactions_user_id_fkey'
      >;
      email_verifications: Table<
        {
          id: number;
          email: string;
          purpose: string;
          code_hash: string;
          payload: Json | null;
          attempts: number | null;
          expires_at: string;
          created_at: string | null;
        },
        {
          id?: never;
          email: string;
          purpose: string;
          code_hash: string;
          payload?: Json | null;
          attempts?: number | null;
          expires_at: string;
          created_at?: string | null;
        }
      >;
      push_subscriptions: Table<
        {
          id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent: string | null;
          is_active: boolean | null;
          failure_count: number | null;
          created_at: string | null;
          updated_at: string | null;
        },
        {
          id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent?: string | null;
          is_active?: boolean | null;
          failure_count?: number | null;
          created_at?: string | null;
          updated_at?: string | null;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      user_role: 'user' | 'admin';
      login_method_type: 'email' | 'google';
      subscription_status: 'Aktif' | 'Berakhir';
      transaction_status: 'pending' | 'success' | 'rejected';
    };
    CompositeTypes: Record<string, never>;
  };
};
