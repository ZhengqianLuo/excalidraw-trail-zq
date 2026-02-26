import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://mklxfuxxfuukfvsirtrz.supabase.co";
const supabaseAnonKey = "sb_publishable_Dz4Jy_HJFnDGNvfFs4z0nw_1CYzG7Ob";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
